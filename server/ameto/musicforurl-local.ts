import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
import { base64, type MusicEnv } from './music-provider.ts'

const secret = () => base64(crypto.getRandomValues(new Uint8Array(32)))

// Vite only. Keep the Worker private and its D1 data in memory, with no extra
// TCP port, disk credentials, remote database or shared demo account.
function localDb(db: DatabaseSync) {
  function prepare(sql: string, parameters: SQLInputValue[] = [], query = db.prepare(sql)) {
    return {
      bind: (...args: SQLInputValue[]) => prepare(sql, args, query),
      first: async () => query.get(...parameters) ?? null,
      all: async () => ({ results: query.all(...parameters) }),
      run: async () => ({ meta: query.run(...parameters) }),
    }
  }
  return {
    prepare,
    async batch(statements: ReturnType<typeof prepare>[]) {
      return Promise.all(statements.map(s => s.run()))
    },
  }
}

async function openWorker(dir: string, qqConfig?: string) {
  const { DatabaseSync } = await import('node:sqlite')
  // A fresh in-memory database must not inherit another instance's playlist cache.
  const file = join(dir, 'worker.mjs')
  const entry = pathToFileURL(file)
  entry.searchParams.set('instance', crypto.randomUUID())
  // Vite does not watch our bundle under node_modules. Pick up subsequent
  // adapter builds on the next request without resetting the in-memory DB.
  async function loadWorker() {
    const build = statSync(file, { bigint: true }).mtimeNs.toString()
    if (entry.searchParams.get('build') !== build) {
      entry.searchParams.set('build', build)
      current = import(entry.href)
    }
    return current
  }
  let current: Promise<{ default: {
    fetch(req: Request, bindings: typeof env, context: typeof ctx): Promise<Response>
    scheduled(event: null, bindings: typeof env, context: typeof ctx): Promise<void>
  } }>
  await loadWorker()
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(join(dir, 'schema.sql'), 'utf8'))
  const env = { DB: localDb(db), ENCRYPTION_KEY: secret(), AMETO_QQ_QPLAY: qqConfig }
  const ctx = { waitUntil: (task: Promise<unknown>) => { void task.catch(() => {}) } }
  const cleanup = setInterval(() => ctx.waitUntil(
    loadWorker().then(worker => worker.default.scheduled(null, env, ctx))
  ), 15 * 60 * 1000)
  cleanup.unref()
  return {
    fetch: async (req: Request): Promise<Response> => (await loadWorker()).default.fetch(req, env, ctx),
    close() {
      clearInterval(cleanup)
      db.close()
    },
  }
}

export function localMusicForUrl(root: string, qqConfig = process.env.AMETO_QQ_QPLAY) {
  const dir = join(root, 'node_modules/.ameto-musicforurl')
  let instance: ReturnType<typeof openWorker> | undefined
  const key = secret()
  const service: MusicEnv['AMETO_MUSICFORURL'] = {
    async fetch(url, init) {
      instance ??= openWorker(dir, qqConfig).catch(error => { instance = undefined; throw error })
      const worker = await instance
      return worker.fetch(new Request(url, init))
    },
  }
  return {
    settings(): MusicEnv {
      if (!existsSync(join(dir, 'worker.mjs')) || !existsSync(join(dir, 'schema.sql'))) return {}
      return { AMETO_MUSIC_SESSION_KEY: key, AMETO_MUSICFORURL: service }
    },
    close() { void instance?.then(worker => worker.close()).catch(() => {}) },
  }
}
