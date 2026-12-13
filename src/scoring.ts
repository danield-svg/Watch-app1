// Scoring engine. Approximations of published methods; WHOOP's exact weights are proprietary.
export interface Raw { hr: any[]; rhr: any[]; hrv: any[]; sleep: any[]; ex: any[] }
export interface Dash {
  recovery: { score: number | null; calibrating: boolean; baselineNights: number; hrv: number | null; hrvPct: number | null; rhr: number | null; rhrDelta: number | null };
  strain: { value: number; trimp: number; zones: number[]; workouts: { name: string; min: number; avgHr: number }[] };
  sleep: null | { asleep: number; need: number; perf: number; eff: number; cons: number | null; debt: number; stages: null | { deep: number; rem: number; light: number; awake: number } };
}
const MIN = 60000;
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const logistic = (x: number) => 1 / (1 + Math.exp(-x));
const ts = (s: string) => new Date(s).getTime();
const dayKey = (ms: number) => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

const BASE_NEED = 465; // minutes (7h45) before strain and debt adjustments

function nightOf(s: any) {
  const start = ts(s.startTime), end = ts(s.endTime);
  const st = { deep: 0, rem: 0, light: 0, awake: 0, sleeping: 0 };
  for (const g of s.stages ?? []) {
    const m = (ts(g.endTime) - ts(g.startTime)) / MIN;
    if (g.stage === 5) st.deep += m; else if (g.stage === 6) st.rem += m; else if (g.stage === 4) st.light += m;
    else if (g.stage === 2) st.sleeping += m; else if (g.stage === 1 || g.stage === 7) st.awake += m;
  }
  const inBed = (end - start) / MIN;
  const hasStages = (s.stages?.length ?? 0) > 0;
  const asleep = hasStages ? st.deep + st.rem + st.light + st.sleeping : inBed;
  return { start, end, inBed, asleep, ...st, hasStages, date: dayKey(end) };
}

function strainBetween(hr: { t: number; b: number }[], a: number, b: number, rest: number, max: number) {
  let trimp = 0;
  const zones = [0, 0, 0, 0, 0];
  const s = hr.filter((x) => x.t >= a && x.t <= b);
  for (let i = 1; i < s.length; i++) {
    const dt = Math.min((s[i].t - s[i - 1].t) / MIN, 5);
    const hrr = clamp((s[i].b - rest) / (max - rest), 0, 1);
    if (hrr >= 0.5) zones[Math.min(4, Math.floor((hrr - 0.5) / 0.1))] += dt;
    if (hrr >= 0.3) trimp += dt * hrr * 0.64 * Math.exp(1.92 * hrr); // Banister TRIMP
  }
  return { trimp, value: 21 * (1 - Math.exp(-trimp / 128)), zones };
}

export function compute(raw: Raw, now: Date = new Date()): Dash {
  const hr = raw.hr.flatMap((r: any) => (r.samples ?? []).map((x: any) => ({ t: ts(x.time), b: x.beatsPerMinute }))).sort((a, b) => a.t - b.t);
  const hrv = raw.hrv.map((r: any) => ({ t: ts(r.time), v: r.heartRateVariabilityMillis })).filter((x) => x.v > 0);

  const best = new Map<number, ReturnType<typeof nightOf>>();
  for (const n of raw.sleep.map(nightOf).filter((n) => n.inBed >= 180)) {
    const cur = best.get(n.date);
    if (!cur || n.inBed > cur.inBed) best.set(n.date, n);
  }
  const nights = [...best.values()].sort((a, b) => a.end - b.end);

  const metrics = nights.map((n) => {
    const hv = hrv.filter((x) => x.t >= n.start && x.t <= n.end).map((x) => x.v);
    let rhr: number | null = null;
    const rec = raw.rhr.filter((r: any) => dayKey(ts(r.time)) === n.date).map((r: any) => r.beatsPerMinute);
    if (rec.length) rhr = mean(rec);
    else {
      const sl = hr.filter((x) => x.t >= n.start && x.t <= n.end).map((x) => x.b).sort((a, b) => a - b);
      if (sl.length >= 10) rhr = pct(sl, 0.05);
    }
    return { hrv: hv.length ? mean(hv) : null, rhr };
  });

  const allRhr = metrics.map((m) => m.rhr).filter((x): x is number => x != null);
  const rest = allRhr.length ? mean(allRhr.slice(-14)) : 55;
  const sorted = hr.map((x) => x.b).sort((a, b) => a - b);
  const max = sorted.length ? Math.max(170, pct(sorted, 0.999)) : 190;

  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0);
  const today = strainBetween(hr, midnight.getTime(), now.getTime(), rest, max);
  const workouts = raw.ex.map((e: any) => {
    const a = ts(e.startTime), b = ts(e.endTime);
    const hs = hr.filter((x) => x.t >= a && x.t <= b).map((x) => x.b);
    return { name: e.title || (e.exerciseType === 56 ? 'Run' : 'Workout'), min: Math.round((b - a) / MIN), avgHr: hs.length ? Math.round(mean(hs)) : 0 };
  });
  const strain = { value: Math.round(today.value * 10) / 10, trimp: Math.round(today.trimp), zones: today.zones.map(Math.round), workouts };

  if (!nights.length) return { recovery: { score: null, calibrating: true, baselineNights: 0, hrv: null, hrvPct: null, rhr: null, rhrDelta: null }, strain, sleep: null };

  const i = nights.length - 1, n = nights[i], m = metrics[i];
  const prev = metrics.slice(Math.max(0, i - 30), i);
  const hrvBase = prev.map((x) => x.hrv).filter((x): x is number => x != null).map(Math.log);
  const rhrBase = prev.map((x) => x.rhr).filter((x): x is number => x != null);

  // Sleep
  const shortfalls = nights.slice(Math.max(0, i - 5), i).map((x) => Math.max(0, BASE_NEED - x.asleep));
  const debt = Math.min(240, shortfalls.reduce((s, x) => s + x, 0));
  const prevMid = new Date(n.end); prevMid.setHours(0, 0, 0, 0);
  const prevStrain = strainBetween(hr, prevMid.getTime() - 86400000, prevMid.getTime(), rest, max).value;
  const need = BASE_NEED + (36 * prevStrain) / 21 + Math.min(60, 0.25 * debt);
  const perf = Math.min(100, (n.asleep / need) * 100);
  const eff = Math.min(100, (n.asleep / n.inBed) * 100);
  const bt = nights.slice(-7).map((x) => { const d = new Date(x.start); return (d.getHours() * 60 + d.getMinutes() - 1080 + 1440) % 1440; });
  const cons = bt.length >= 3 ? clamp(100 - 0.5 * sd(bt), 0, 100) : null;
  const hasBreakdown = n.deep + n.rem + n.light > 0;
  const sleep = { asleep: Math.round(n.asleep), need: Math.round(need), perf: Math.round(perf), eff: Math.round(eff), cons: cons == null ? null : Math.round(cons), debt: Math.round(debt),
    stages: hasBreakdown ? { deep: Math.round(n.deep), rem: Math.round(n.rem), light: Math.round(n.light + n.sleeping), awake: Math.round(n.awake) } : null };

  // Recovery
  const parts: { w: number; z: number }[] = [];
  if (m.hrv != null && hrvBase.length) parts.push({ w: 0.6, z: clamp((Math.log(m.hrv) - mean(hrvBase)) / Math.max(sd(hrvBase), 0.07), -3, 3) });
  if (m.rhr != null && rhrBase.length) parts.push({ w: 0.25, z: clamp(-(m.rhr - mean(rhrBase)) / Math.max(sd(rhrBase), 2), -3, 3) });
  parts.push({ w: 0.15, z: clamp((perf / 100 - 0.85) / 0.15, -3, 3) });
  const hasCore = parts.length > 1;
  const c = parts.reduce((s, p) => s + p.w * p.z, 0) / parts.reduce((s, p) => s + p.w, 0);
  const baselineNights = Math.max(hrvBase.length, rhrBase.length);
  const recovery = {
    score: hasCore ? Math.round(100 * logistic(1.1 * c + 0.3)) : null,
    calibrating: baselineNights < 5,
    baselineNights,
    hrv: m.hrv == null ? null : Math.round(m.hrv),
    hrvPct: m.hrv != null && hrvBase.length ? Math.round((m.hrv / Math.exp(mean(hrvBase)) - 1) * 100) : null,
    rhr: m.rhr == null ? null : Math.round(m.rhr),
    rhrDelta: m.rhr != null && rhrBase.length ? Math.round(m.rhr - mean(rhrBase)) : null,
  };
  return { recovery, strain, sleep };
}
