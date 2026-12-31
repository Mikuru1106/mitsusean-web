// Run explicitly with npm run ameto:music. No download or install on a visitor request.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// MusicForUrl v2.4.2 (MIT). Only Worker source, license, schema and npm lockfile.
const revision = '81936bceed93ff6280d7830e1c0a4ab34bddb6d2'
const expected = '7c9019d40e0bf59fdaa4f02aeb248c2b1db276a02a995c9f568516bb0b3a5345'
const files = [
  'LICENSE', 'cloudflare/package-lock.json', 'cloudflare/package.json', 'cloudflare/schema.sql',
  ...['audio-quality', 'degrade', 'index', 'media-transfer', 'netease', 'packed-audio', 'platforms',
    'playback-history', 'player', 'playlists', 'request-policy', 'security', 'stats', 'telemetry',
    'upstream/kugou-login', 'upstream/kugou', 'upstream/kuwo-login', 'upstream/kuwo',
    'upstream/md5', 'upstream/request'].map(name => 'cloudflare/src/' + name + '.js'),
  'lib/player-api.js', 'lib/player-cache.js', 'lib/player-policy.js', 'lib/qqmusic.js',
]
const project = fileURLToPath(new URL('../', import.meta.url))
const dir = join(project, 'node_modules/.ameto-musicforurl')
const source = join(dir, revision)
const cf = join(source, 'cloudflare')
const pathOf = file => join(source, file)

async function download(path) {
  const url = 'https://raw.githubusercontent.com/znc15/MusicForUrl/' + revision + '/' + path
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
      if (!r.ok) throw new Error(path + ' HTTP ' + r.status)
      return Buffer.from(await r.arrayBuffer())
    } catch (e) {
      if (attempt >= 3) throw e
    }
  }
}
function verify(buffers) {
  const digest = createHash('sha256')
  for (const [index, file] of files.entries()) digest.update(file + '\0').update(buffers[index]).update('\0')
  return digest.digest('hex') === expected
}
async function prepare() {
  const cached = await Promise.all(files.map(path => readFile(pathOf(path)))).catch(() => null)
  if (cached && verify(cached)) return
  const buffers = []
  const jobs = files.entries()
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (const [index, file] of jobs) buffers[index] = await download(file)
  }))
  if (!verify(buffers)) throw new Error('MusicForUrl source digest mismatch')
  for (const [index, file] of files.entries()) {
    await mkdir(dirname(pathOf(file)), { recursive: true })
    await writeFile(pathOf(file), buffers[index])
  }
}

// The QQ adapter already supplies both songId (web widget) and mid (internal).
// Preserve the former through the two metadata projections. Do not infer an ID
// by searching for a similar song or by converting the mid to a number.
const webIds = {
  name: 'qq-web-song-id',
  setup(bundler) {
    bundler.onLoad({ filter: /[/\\](playlists|player-policy)\.js$/ }, async ({ path }) => {
      const original = await readFile(path, 'utf8')
      const field = path.endsWith('playlists.js')
        ? "id: String(idOf(track) || ''),"
        : "id: String(platform === 'qq' ? track.mid || track.id : track.id),"
      if (original.split(field).length !== 2) throw new Error('Unexpected MusicForUrl track fields')
      return { contents: original.replace(field, field + " songId: platform === 'qq' ? track?.songId : undefined,") }
    })
  },
}

// Patch a private source copy, leaving the pinned upstream files pristine.
// Substitute only the QQ adapter and its playlist route. Never patch the site's git index.
const patched = join(dir, 'patched')
const adapterPath = join(patched, 'lib/qqmusic.js')
const routePath = join(patched, 'cloudflare/src/index.js')
async function prepareQQ() {
  const vendor = join(project, 'vendor/musicforurl')
  await mkdir(dirname(adapterPath), { recursive: true })
  await mkdir(dirname(routePath), { recursive: true })
  await copyFile(pathOf('lib/qqmusic.js'), adapterPath)
  await copyFile(pathOf('cloudflare/src/index.js'), routePath)
  for (const module of ['qq-web-authorization.cjs', 'qq-library.cjs', 'qq-qplay.cjs']) {
    await copyFile(join(vendor, module), join(patched, 'lib', module))
  }
  await writeFile(join(patched, 'package.json'), JSON.stringify({ type: 'commonjs' }))
  const diff = await readFile(join(vendor, 'qqmusic.patch'), 'utf8')
  execFileSync('git', ['-c', 'core.autocrlf=false', 'apply', '--no-index', '--whitespace=error',
    '--include=lib/qqmusic.js', '--include=cloudflare/src/index.js', '-'], {
    cwd: patched, input: diff.replaceAll('\r\n', '\n'),
    env: { ...process.env, GIT_CEILING_DIRECTORIES: dir },
  })
  if (!(await readFile(adapterPath, 'utf8')).includes("require('./qq-web-authorization.cjs')") ||
      !(await readFile(routePath, 'utf8')).includes('qqmusic.getUserPlaylists(user.platform_user_id, cookie, offset, limit)')) {
    throw new Error('MusicForUrl QQ adapter patch was not applied')
  }
}

const qqSource = {
  name: 'musicforurl-qq-source',
  setup(bundler) {
    bundler.onLoad({ filter: /[/\\]cloudflare[/\\]src[/\\]index\.js$/ }, async ({ path }) => {
      if (path !== pathOf('cloudflare/src/index.js')) return
      return { contents: await readFile(routePath, 'utf8'), resolveDir: dirname(path) }
    })
    bundler.onResolve({ filter: /^\.\.\/\.\.\/lib\/qqmusic\.js$/ }, () => ({ path: adapterPath }))
    bundler.onResolve({ filter: /^\.\.\/\.\.\/lib\/qq-qplay\.cjs$/ }, () => ({ path: join(patched, 'lib/qq-qplay.cjs') }))
  },
}

if (!process.env.npm_execpath) throw new Error('Run npm run ameto:music')
await prepare()
await prepareQQ()
// Upstream's shared lib/ is CommonJS, while the Worker and this site are ESM.
await writeFile(pathOf('lib/package.json'), JSON.stringify({ type: 'commonjs' }))
execFileSync(process.execPath, [
  process.env.npm_execpath, 'ci', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund',
], { cwd: cf, stdio: 'inherit' })
const license = await readFile(pathOf('LICENSE'), 'utf8')
await build({
  entryPoints: [join(project, 'server/ameto/musicforurl-worker.mjs')],
  alias: { 'music-for-url': join(cf, 'src/index.js') },
  plugins: [webIds, qqSource], target: 'es2022', platform: 'browser', conditions: ['worker', 'workerd'],
  format: 'esm', bundle: true, minify: true, drop: ['console', 'debugger'],
  banner: { js: '/* MusicForUrl v2.4.2\n' + license + '\n*/' },
  outfile: join(dir, 'worker.mjs'),
})
await writeFile(join(dir, 'schema.sql'), await readFile(pathOf('cloudflare/schema.sql')))
console.log('MusicForUrl v2.4.2 ready for the private Ameto music service.')
