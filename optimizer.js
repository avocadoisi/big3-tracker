// 最適化ロジック。DOM非依存(common.js の load/kgLoad/ratio/round を使用)。
const OPT = { P: [85, 80, 70, 65, 60], R: [3, 10], S: [3, 6], MIN_RATIO: 0.8, BASE: { 85: [3, 6], 80: [4, 5], 70: [8, 3], 65: [9, 3], 60: [10, 3] } };
// seed付き乱数 (mulberry32)
function makeRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mono = (a) => a.every((v, i) => i === 0 || v > a[i - 1]);

// スキーム(強度ごとの rep x set)を単調鎖の枝刈りDFSで厳密に探索する。
// 満たすチェック数(丸め後を含む)最大、同点は基準表との差が小さいものを返す。
function checkScheme(scheme, lifts, max, names = SHORT) {
  const loads = scheme.map(load), checks = [
    [`rep ${OPT.R[0]}〜${OPT.R[1]}、set ${OPT.S[0]}〜${OPT.S[1]}の範囲内`, scheme.every((c) => c.r >= OPT.R[0] && c.r <= OPT.R[1] && c.s >= OPT.S[0] && c.s <= OPT.S[1])],
    [`セルの総負荷 最小/最大 = ${(ratio(loads) * 100).toFixed(0)}%`, ratio(loads) >= OPT.MIN_RATIO],
    ["強度が高いほど総負荷が少ない(単調)", mono(loads)],
    ["強度が下がるほど rep 非減少・set 非増加", scheme.every((c, i) => i === 0 || (c.r >= scheme[i - 1].r && c.s <= scheme[i - 1].s))],
  ];
  lifts.forEach((l) => {
    const tl = scheme.map((c) => kgLoad(c, max[l]));
    checks.push([`(丸め後) ${names[l]}: 総負荷 最小/最大 = ${(ratio(tl) * 100).toFixed(0)}%`, ratio(tl) >= OPT.MIN_RATIO]);
    checks.push([`(丸め後) ${names[l]}: 強度が高いほど総負荷が少ない`, mono(tl)]);
  });
  return checks;
}
function bestScheme(lifts, max, names, rng) {
  const cands = [];
  for (let r = OPT.R[0]; r <= OPT.R[1]; r++) for (let s = OPT.S[0]; s <= OPT.S[1]; s++) cands.push([r, s]);
  const baseDist = (scheme) => scheme.reduce((d, c) => d + Math.abs(c.r - OPT.BASE[c.p][0]) + Math.abs(c.s - OPT.BASE[c.p][1]), 0);
  let best = null, ties = 1;
  const eps = [];
  // 85%から60%へ。rep非減少・set非増加・総負荷増加で枝刈り。
  (function dfs(i, acc) {
    if (i === OPT.P.length) { eps.push(acc.slice()); return; }
    for (const [r, s] of cands) {
      const c = { p: OPT.P[i], r, s }, prev = acc[i - 1];
      if (prev && !(r >= prev.r && s <= prev.s && load(c) > load(prev))) continue;
      acc.push(c); dfs(i + 1, acc); acc.pop();
    }
  })(0, []);
  // 単調鎖が見つかる場合のみ。無ければ基準表を採用。
  const pool = eps.length ? eps : [OPT.P.map((p) => ({ p, r: OPT.BASE[p][0], s: OPT.BASE[p][1] }))];
  for (const sch of pool) {
    const checks = checkScheme(sch, lifts, max, names), n = checks.filter((x) => x[1]).length, d = baseDist(sch);
    if (!best || n > best.n || (n === best.n && d < best.d)) { best = { sch, checks, n, d }; ties = 1; }
    else if (n === best.n && d === best.d && rng() < 1 / ++ties) best = { sch, checks, n, d };
  }
  return best;
}

// 配置: 山登り法(近似)。day内80%以上は最大1種目、day合計の比≥0.8、終端→開始のループを含めて同強度の連続を避ける、強度の偏りを小さく、基準表に近づける。
function placementScore(grid, scheme, k) {
  const byP = Object.fromEntries(scheme.map((c) => [c.p, c])), n = grid.length;
  let pen = 0;
  const days = grid.map((d) => d.reduce((s, p) => s + load(byP[p]), 0));
  grid.forEach((d) => { pen += Math.max(0, d.filter((p) => p >= 80).length - 1) * 1000; });
  if (ratio(days) < OPT.MIN_RATIO) pen += 500 + (OPT.MIN_RATIO - ratio(days)) * 1000;
  if (n > 1) grid.forEach((d, s) => { const prev = grid[(s - 1 + n) % n]; d.forEach((p, l) => { if (p === prev[l]) pen += 1000; }); });
  for (let l = 0; l < k; l++) { const cnt = OPT.P.map((p) => grid.filter((d) => d[l] === p).length); pen += (Math.max(...cnt) - Math.min(...cnt)) * 5; }
  return pen;
}
function placeCells(scheme, k, n, rng) {
  let bestGrid = null, bestScore = Infinity;
  for (let run = 0; run < 30; run++) {
    const grid = Array.from({ length: n }, () => Array.from({ length: k }, () => OPT.P[Math.floor(rng() * OPT.P.length)]));
    let cur = placementScore(grid, scheme, k), improved = true;
    const cellsIdx = []; for (let s = 0; s < n; s++) for (let l = 0; l < k; l++) cellsIdx.push([s, l]);
    while (improved) {
      improved = false;
      for (const [s, l] of shuffle(cellsIdx, rng)) for (const p of shuffle(OPT.P.slice(), rng)) {
        if (grid[s][l] === p) continue;
        const old = grid[s][l]; grid[s][l] = p;
        const sc = placementScore(grid, scheme, k);
        if (sc < cur) { cur = sc; improved = true; } else grid[s][l] = old;
      }
    }
    if (cur < bestScore) { bestScore = cur; bestGrid = grid.map((d) => d.slice()); }
    if (cur === 0) break;
  }
  return bestGrid;
}

// 自分のtemplate(配置と rep x set)を固定したまま、max だけ変えて重量を出し直す。
// sessions は選んだ種目の列だけで、行の並びは template の week / day のまま。
function templatePlan(template, lifts, max, names = SHORT) {
  const idx = lifts.map((l) => LIFTS.indexOf(l));
  const sessions = template.flat().map((day) => idx.map((i) => day[i]));
  const scheme = [...new Map(template.flat(2).map((c) => [c.p, c])).values()].sort((a, b) => b.p - a.p);
  const labels = template.flatMap((days, w) => days.map((_, d) => `week${w + 1} day${d + 1}`));
  return { sessions, scheme, labels, checks: checkScheme(scheme, lifts, max, names) };
}

function generatePlan(lifts, max, sessions, names = SHORT, seed = 1) {
  const rng = makeRng(seed);
  const { sch, checks } = bestScheme(lifts, max, names, rng), byP = Object.fromEntries(sch.map((c) => [c.p, c]));
  const grid = placeCells(sch, lifts.length, sessions, rng), cells = grid.map((d) => d.map((p) => byP[p]));
  const days = cells.map((d) => d.reduce((s, c) => s + load(c), 0));
  const extra = [
    [`${sessions}day`, cells.length === sessions],
    ["同じ種目で2回連続して同じ強度にしない(終端→開始のループを含む)", cells.length < 2 || cells.every((d, s) => d.every((c, l) => c.p !== cells[(s + 1) % cells.length][l].p))],
    ["各dayに80%以上は最大1種目", cells.every((d) => d.filter((c) => c.p >= 80).length <= 1)],
    [`dayの合計 最小/最大 = ${(ratio(days) * 100).toFixed(0)}%`, ratio(days) >= OPT.MIN_RATIO],
  ];
  return { seed, sessions: cells, scheme: sch, checks: checks.concat(extra) };
}
