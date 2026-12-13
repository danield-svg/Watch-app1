import assert from 'node:assert/strict';
import { compute } from '../src/scoring.ts';
const now = new Date('2026-12-13T12:00:00');
const iso = (ms) => new Date(ms).toISOString();
function night(daysAgo, hrv, asleepH = 7.7) {
  const end = new Date(now); end.setHours(7, 0, 0, 0); end.setDate(end.getDate() - daysAgo);
  const start = end.getTime() - (asleepH + 0.4) * 3600e3, mid = start + asleepH * 3600e3;
  return {
    sleep: { startTime: iso(start), endTime: iso(end.getTime()), stages: [
      { startTime: iso(start), endTime: iso(start + 90 * 60e3), stage: 5 },
      { startTime: iso(start + 90 * 60e3), endTime: iso(mid), stage: 4 },
      { startTime: iso(mid), endTime: iso(end.getTime()), stage: 1 }] },
    hrv: { time: iso(start + 3 * 3600e3), heartRateVariabilityMillis: hrv },
    rhr: { time: iso(end.getTime() - 3600e3), beatsPerMinute: 52 },
  };
}
function raw(lastHrv) {
  const ns = []; for (let d = 30; d >= 1; d--) ns.push(night(d, 60 + (d % 2 ? 3 : -3)));
  ns.push(night(0, lastHrv));
  const samples = []; const t0 = new Date(now); t0.setHours(10, 0, 0, 0);
  for (let m = 0; m < 60; m++) samples.push({ time: iso(t0.getTime() + m * 60e3), beatsPerMinute: 150 });
  return { sleep: ns.map((n) => n.sleep), hrv: ns.map((n) => n.hrv), rhr: ns.map((n) => n.rhr),
    hr: [{ samples }], ex: [{ startTime: iso(t0.getTime()), endTime: iso(t0.getTime() + 3600e3), exerciseType: 56 }] };
}
const hi = compute(raw(72), now), lo = compute(raw(42), now), base = compute(raw(60), now);
console.log('recovery high/base/low:', hi.recovery.score, base.recovery.score, lo.recovery.score);
assert.ok(hi.recovery.score >= 67, 'high HRV should be green');
assert.ok(lo.recovery.score < 34, 'low HRV should be red');
assert.ok(hi.recovery.score > base.recovery.score && base.recovery.score > lo.recovery.score);
console.log('strain (1h at 150 bpm):', hi.strain.value, 'trimp', hi.strain.trimp);
assert.ok(hi.strain.value > 9 && hi.strain.value < 15);
console.log('sleep:', JSON.stringify(hi.sleep));
assert.ok(hi.sleep.perf > 80 && hi.sleep.eff > 90 && hi.sleep.stages.deep === 90);
assert.equal(compute({ sleep: [], hrv: [], rhr: [], hr: [], ex: [] }, now).sleep, null);
console.log('All scoring tests passed');
