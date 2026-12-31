// node --test scripts/fan-history-test.mjs (Node 24)
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chinaTime, dailyDeltas, followerGrowth, lastWeekAverage, loadHistory, mergeLive, recentSnapshots, shiftDay,
} from '../src/lib/fanHistory.ts';

const today = '2026-12-31';
const day = offset => shiftDay(today, offset);
const row = (offset, followers) => ({ date: day(offset), followers, videos: 100 });
const live = { ts: Date.parse('2026-12-30T16:02:00Z'), follower: 205 };

test('北京时间跨日后追加新记录，不能用实时值改写旧快照或填补断档', () => {
  assert.equal(chinaTime(live.ts).slice(0, 10), today);
  const old = { updatedAt: '2026-11-19T11:00:00Z', snapshots: [row(-43, 100), row(-42, 103)] };
  const { snapshots } = mergeLive(old, live, today);
  assert.equal(snapshots.length, 3);
  assert.equal(old.snapshots.length, 2);
  assert.equal(snapshots[1].followers, 103);
  assert.ok(Number.isNaN(snapshots[2].videos));
  assert.equal(followerGrowth(snapshots, today, 1), null);
  assert.equal(followerGrowth(snapshots, today, 7), null);
  assert.equal(followerGrowth(old.snapshots, today, 1), null);
  assert.deepEqual(dailyDeltas(snapshots), [{ date: day(-42), delta: 3 }]);
});

test('同日只更新粉丝，较旧的缓存不能覆盖新采集值', () => {
  const file = { updatedAt: '2026-12-30T16:01:00Z', snapshots: [row(-7, 130), row(-1, 200), row(0, 201)] };
  const updated = mergeLive(file, live, today);
  assert.equal(updated.snapshots.length, 3);
  assert.deepEqual(updated.snapshots.at(-1), row(0, 205));
  assert.equal(file.snapshots.at(-1).followers, 201);
  assert.equal(followerGrowth(updated.snapshots, today, 1), 5);
  assert.equal(followerGrowth(updated.snapshots, today, 7), 75);
  assert.equal(mergeLive(updated, { ...live, ts: live.ts - 1000 }, today), updated);
  assert.equal(mergeLive(file, live, day(1)), file);
});

test('七日增长只比较七天前，日增量允许真实的零和负值', () => {
  const snaps = [row(-8, 21), row(-2, 20), row(-1, 20), row(0, 18)];
  assert.equal(followerGrowth(snaps, today, 7), null);
  assert.equal(followerGrowth(snaps, today, 1), -2);
  assert.deepEqual(dailyDeltas(snaps).map(d => d.delta), [0, -2]);
});

test('日均不受当天峰值干扰，断档不报零', () => {
  const snaps = Array.from({ length: 8 }, (_, i) => row(i - 8, 30 + 2 * i));
  snaps.push(row(0, 3000));
  assert.equal(lastWeekAverage(dailyDeltas(snaps), today), 2);
  assert.equal(lastWeekAverage(dailyDeltas(snaps.filter((_, i) => i !== 3)), today), null);
  assert.equal(lastWeekAverage(dailyDeltas(snaps.map(s => ({ ...s, followers: 3 }))), today), 0);
});

test('全部不截断；30 日按日历截取，不用更早的记录补缺', () => {
  const snaps = Array.from({ length: 115 }, (_, i) => row(i - 114, i)).filter(s => s.date !== day(-12));
  assert.equal(recentSnapshots(snaps, 'all', today).length, 114);
  const recent = recentSnapshots(snaps, 30, today);
  assert.equal(recent.length, 29);
  assert.equal(recent[0].date, '2026-12-02');
});

test('远端正常只读取一次，异常、空数据、错误日期和网络失败均回退本地', async t => {
  const file = { updatedAt: '2026-12-31T01:11:00Z', snapshots: [row(0, 205)] };
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json(file));
  assert.equal((await loadHistory(['remote', 'local'])).snapshots[0].followers, 205);
  assert.equal(fetchMock.mock.callCount(), 1);
  for (const bad of [
    () => new Response('', { status: 503 }),
    () => Response.json({ ...file, snapshots: [] }),
    () => Response.json({ ...file, snapshots: [{ date: '2026-11-31', followers: 200 }] }),
    () => { throw new Error('offline'); },
  ]) {
    fetchMock.mock.mockImplementation(url => url === 'remote' ? bad() : Response.json(file));
    assert.equal((await loadHistory(['remote', 'local'])).updatedAt, file.updatedAt);
  }
  assert.equal(await loadHistory(['remote']), null);
});
