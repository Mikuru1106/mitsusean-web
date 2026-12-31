/**
 * zeroroku 式每日快照采集器
 *
 * 功能:
 *   1. 请求 B站公开接口获取当前粉丝数(免登录,稳定来源)
 *   2. 用登录态读取 upstat 的总播放和总获赞，获赞缺失时单独读取公开名片。
 *      稿件数仍由 navnum 采集。
 *   3. 读取 public/data/fans-history.json 历史快照
 *   4. 计算 rate1(较昨日涨粉) / rate7(较7日前涨粉)
 *   5. 当天已有快照则更新,否则追加
 *
 * 用法:
 *   npm run snapshot
 *   播放量需要在 Actions 中设置 BILI_COOKIE。加 --check 仅验证，不写历史文件。
 *
 * 定时(GitHub Actions 或 cron):
 *   每天固定时间执行一次,例如每天 09:00(北京时间)。
 */
import { writeFile, readFile, mkdir, appendFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MID = 431115683; // 水聖安
const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_FILE = resolve(__dirname, '../public/data/fans-history.json');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const COOKIE = (process.env.BILI_COOKIE || '').trim().replace(/^Cookie:\s*/i, '');
const HEADERS = { 'User-Agent': UA, Referer: `https://space.bilibili.com/${MID}/` };
const CHECK_ONLY = process.argv.includes('--check');

async function fetchFollower() {
  const url = `https://api.bilibili.com/x/relation/stat?vmid=${MID}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://space.bilibili.com/' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json?.code !== 0 || typeof json?.data?.follower !== 'number') {
    throw new Error(`粉丝接口异常 code=${Number(json?.code)}`);
  }
  return json.data.follower;
}

const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43,
  5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16,
  24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59,
  6, 63, 57, 62, 11, 36, 20, 34, 44, 52,
];

function getMixinKey(original) {
  return MIXIN_KEY_ENC_TAB.map((index) => original[index]).join('').slice(0, 32);
}

// 只重试一次网络超时或服务端错误。日志只包含固定描述和状态码。
async function fetchJson(path, authenticated = false) {
  const headers = authenticated ? { ...HEADERS, Cookie: COOKIE } : HEADERS;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await fetch('https://api.bilibili.com' + path, {
        headers, redirect: 'error', signal: AbortSignal.timeout(10000),
      });
    } catch {
      if (attempt === 0) continue;
      throw new Error('请求超时或网络异常');
    }
    if (res.status >= 500 && attempt === 0) continue;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    try {
      return await res.json();
    } catch {
      throw new Error('响应不是有效 JSON');
    }
  }
}

function signWbi(params, imgKey, subKey) {
  const queryParams = { ...params, wts: Math.round(Date.now() / 1000) };
  const query = Object.keys(queryParams)
    .sort()
    .map((key) => `${key}=${encodeURIComponent(queryParams[key])}`)
    .join('&');
  const wRid = createHash('md5').update(query + getMixinKey(imgKey + subKey)).digest('hex');
  return `${query}&w_rid=${wRid}`;
}

function count(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function requireSuccess(json) {
  if (json?.code === -101) throw new Error('B站未识别登录态，请更新 Actions 的 BILI_COOKIE');
  if (json?.code !== 0) throw new Error(`接口 code=${Number(json?.code)}`);
  return json.data;
}

// 普通 upstat 只需 mid 和有效登录态。保留原有 WBI 请求兼容需要签名的响应。
async function fetchUpstat() {
  if (!COOKIE) throw new Error('未配置 Actions 的 BILI_COOKIE');
  const path = '/x/space/upstat?';
  const plain = await fetchJson(path + 'mid=' + MID, true);
  const data = plain?.code === -400 ? null : requireSuccess(plain);
  const result = { views: count(data?.archive?.view), likes: count(data?.likes) };
  if (result.views !== null) return result;

  // code=0、data=null 也可能是未登录。检查登录状态，不把空响应当成零。
  try {
    const nav = requireSuccess(await fetchJson('/x/web-interface/nav', true));
    if (nav?.isLogin === false) throw new Error('登录态失效，请更新 Actions 的 BILI_COOKIE');
    const images = nav?.wbi_img;
    if (!images?.img_url || !images?.sub_url) throw new Error('未取得 WBI 参数');
    const key = url => url.split('/').pop().split('.')[0];
    const query = signWbi({ mid: MID }, key(images.img_url), key(images.sub_url));
    const signed = requireSuccess(await fetchJson(path + query, true));
    result.views = count(signed?.archive?.view);
    result.likes ??= count(signed?.likes);
    if (result.views === null) throw new Error('upstat 未返回有效的 archive.view');
  } catch (error) {
    result.issue = error.message;
  }
  return result;
}

async function fetchCardLikes() {
  const card = requireSuccess(await fetchJson(`/x/web-interface/card?mid=${MID}`));
  const likes = count(card?.like_num);
  if (likes === null) throw new Error('公开名片未返回有效的 like_num');
  return likes;
}

async function fetchNavnum() {
  if (!COOKIE) return null;
  const data = requireSuccess(await fetchJson(`/x/space/navnum?mid=${MID}`, true));
  return count(data?.video);
}

async function fetchSpaceStats() {
  const [upstat, videos] = await Promise.all([
    fetchUpstat().catch(error => ({ views: null, likes: null, issue: error.message })),
    fetchNavnum().catch(error => {
      console.warn('稿件数采集失败:', error.message);
      return null;
    }),
  ]);
  const issues = [];
  if (upstat.views === null) issues.push(`总播放缺失：${upstat.issue}`);
  let likes = upstat.likes;
  if (likes === null) {
    try {
      likes = await fetchCardLikes();
      console.log('总获赞来源：B站公开名片');
    } catch (error) {
      issues.push(`总获赞缺失：${error.message}`);
    }
  }
  return { views: upstat.views, likes, videos, issues };
}

function todayCN() {
  // Asia/Shanghai 日期
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

/** 按日历日回退 n 天(不经时区转换) */
function dateOffsetCN(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - n));
  return t.toISOString().slice(0, 10);
}

async function main() {
  const follower = await fetchFollower();
  const space = await fetchSpaceStats();
  for (const issue of space.issues) {
    console.warn(process.env.GITHUB_ACTIONS === 'true' ? `::warning title=空间统计采集异常::${issue}` : issue);
  }
  console.log(`本次采集：粉丝 ${follower} | 播放 ${space.views ?? '-'} | 获赞 ${space.likes ?? '-'} | 稿件 ${space.videos ?? '-'}`);
  if (CHECK_ONLY) {
    if (space.issues.length) process.exitCode = 1;
    return;
  }
  const date = todayCN();

  let data = { updatedAt: '', snapshots: [] };
  try {
    data = JSON.parse(await readFile(DATA_FILE, 'utf-8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('历史快照读取失败，已停止写入');
  }
  if (!Array.isArray(data?.snapshots)) throw new Error('历史快照格式异常，已停止写入');
  const snaps = data.snapshots;

  // rate1: 相比昨天; rate7: 相比7天前(日历日,不经时区换算)
  const byDate = new Map(snaps.map((s) => [s.date, s.followers]));
  const yest = dateOffsetCN(date, 1);
  const d7ago = dateOffsetCN(date, 7);
  const rate1 = byDate.has(yest) ? follower - byDate.get(yest) : null;
  const rate7 = byDate.has(d7ago) ? follower - byDate.get(d7ago) : null;

  const existingIndex = snaps.findIndex((snapshot) => snapshot.date === date);
  const existing = existingIndex >= 0 ? snaps[existingIndex] : null;
  const entry = {
    date,
    followers: follower,
    views: space.views ?? existing?.views ?? null,
    likes: space.likes ?? existing?.likes ?? null,
    videos: space.videos ?? existing?.videos ?? null,
    rate1,
    rate7,
  };

  // 新投稿自动检测:对比历史最近一次稿件数,若增加则提示补充 BV 号。
  // (B 站对投稿列表/动态接口风控极严,无法自动拿到新视频 BV,故只做数量检测+人工补号)
  const prevVideos = snaps.length ? (snaps[snaps.length - 1].videos ?? null) : null;
  const curVideos = entry.videos;
  if (curVideos != null && prevVideos != null && curVideos > prevVideos) {
    const inc = curVideos - prevVideos;
    console.warn(`📢 检测到新投稿: 稿件数 ${prevVideos} → ${curVideos} (+${inc})`);
    console.warn('   请把新视频 BV 号补充到 src/data/videos.ts 的 featuredVideos,前端会自动实时按播放量排序展示。');
  }

  if (existingIndex >= 0) {
    snaps[existingIndex] = entry; // 当天已有则更新
  } else {
    snaps.push(entry); // 追加当天
  }

  snaps.sort((a, b) => a.date.localeCompare(b.date));
  data.updatedAt = new Date().toISOString();
  data.snapshots = snaps;

  await mkdir(dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');

  // 当天早些时候已成功采集的值应保留。每日任务在提交有效数据后才报告缺项。
  const missing = ['views', 'likes'].filter(key => count(entry[key]) === null);
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `missing=${missing.join(',')}\n`);
  }
  console.log(
    `✓ ${date} 粉丝 ${entry.followers} | rate1=${rate1 ?? '-'} rate7=${rate7 ?? '-'} | ` +
      `播放 ${entry.views ?? '-'} 获赞 ${entry.likes ?? '-'} 稿件 ${entry.videos ?? '-'} | ` +
      `快照总数 ${snaps.length}`,
  );
}

main().catch((e) => {
  console.error('✗ 采集失败:', e.message);
  process.exit(1);
});
