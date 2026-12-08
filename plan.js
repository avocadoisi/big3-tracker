// 現在採用している方式。切り替えるときは programs/<id>.js を追加して、この定数と plan.html のscriptを変える。
const CURRENT = "dup";
const CYCLE_WEEKS = 4;

// cycles.js の最後が今回のサイクル。その max に CYCLE_INCREASE を足したものが次回。
// 開始日は今回の開始日 + 4週。休みの週をはさむときは cycles.js の nextStart で決める。
const currentCycle = CYCLES.at(-1);
const pastCycles = CYCLES.slice(0, -1);
const nextCycle = {
  cycle: currentCycle.cycle + 1,
  program: currentCycle.program,
  start: currentCycle.nextStart || shiftDays(currentCycle.start, CYCLE_WEEKS * 7),
  max: Object.fromEntries(LIFTS.map((l) => [l, currentCycle.max[l] + CYCLE_INCREASE[l]])),
};

function shiftDays(date, days) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const slash = (date) => date.replaceAll("-", "/");
// 今回の終了後、次回の開始まであく週(休み)。nextStart が無い(または前詰め)なら休みなし。
function restSpan(c) {
  if (!c.nextStart) return null;
  const from = shiftDays(c.start, CYCLE_WEEKS * 7);
  const to = shiftDays(c.nextStart, -1);
  if (to < from) return null;
  const days = Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 864e5) + 1;
  return { from, to, weeks: days / 7 };
}
function weekLabel(w, start) {
  const d = new Date(`${start}T12:00:00`);
  d.setDate(d.getDate() + w * 7);
  return `week${w + 1}<br><small>${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}〜</small>`;
}
// 方式がテンプレートを持つ場合だけ計画表を返す(555 のような静的ページのみの方式は空)
// 終了したサイクルは cycles.js に固定した template(当時のセル)で描く。無ければ現在の方式の template。
// 当時のセル(cycles.js の template)か、方式の現在の template。方式が見つからなければ空
function templateOf(c) {
  const program = PROGRAMS[c.program];
  return c.template || (program && program.template);
}
function planTable(c) {
  const template = templateOf(c);
  return template ? head + rows({ template }, (w) => weekLabel(w, c.start), (cell, i) => `${kgOf(cell, c.max[LIFTS[i]])}kg x ${cell.r}r x ${cell.s}s`) : "";
}
function cycleInfo(c) {
  const program = PROGRAMS[c.program];
  const page = program ? program.page : `programs/${c.program}.html`;
  const name = program ? program.name : c.program.toUpperCase();
  return `cycle${c.cycle} / ${slash(c.start)} (Mon) 開始 ・ 方式: <a href="${page}">${name}</a><br>max: S ${c.max.squat}kg / B ${c.max.bench}kg / D ${c.max.deadlift}kg`;
}
function maxLabel(c) { return `S ${c.max.squat} / B ${c.max.bench} / D ${c.max.deadlift}`; }
function increaseLabel(prev, c) { return prev ? LIFTS.map((l) => `${SHORT[l]}${c.max[l] - prev.max[l] >= 0 ? "+" : ""}${c.max[l] - prev.max[l]}`).join(" / ") : "—"; }

const program = PROGRAMS[CURRENT];
$("program-info").innerHTML = `現在の方式: <a href="${program.page}">${program.name}</a>(組み方・template・ルールはリンク先)`;
$("base-info").innerHTML = `${cycleInfo(currentCycle)}<br>セルは「kg x rep x set」`;
$("plan-table").innerHTML = planTable(currentCycle);

const rest = restSpan(currentCycle);
const restInfo = rest ? `<br>休み: ${slash(rest.from)}〜${slash(rest.to)}(${rest.weeks}週)` : "";
$("next-base-info").innerHTML = `${cycleInfo(nextCycle)}${restInfo}<br>今回のmaxからの増加: ${LIFTS.map((l) => `${SHORT[l]}+${CYCLE_INCREASE[l]}kg`).join(" / ")}<br>セルは「kg x rep x set」`;
$("next-plan-table").innerHTML = planTable(nextCycle);

// 計画表をPNGで保存するボタン。画像の見出しとファイル名はサイクルから決める
function saveMeta(button, c) {
  button.dataset.saveImage = `#${button.dataset.table}`;
  button.dataset.title = `トレーニング計画 cycle${c.cycle} (${slash(c.start)}〜) / max ${maxLabel(c)}`;
  button.dataset.file = `plan-cycle${c.cycle}.png`;
}
saveMeta($("save-current"), currentCycle);
saveMeta($("save-next"), nextCycle);
PlanImage.install();

// 終了したサイクルは折りたたんで残す(新しい順)
const archived = pastCycles.slice().reverse();
$("archive").innerHTML = archived.map((c) => {
  const table = planTable(c);
  return `<details class="archive"><summary>cycle${c.cycle} ${slash(c.start)}〜 / max ${maxLabel(c)}</summary><p class="note">${cycleInfo(c)}</p>${table ? `<div class="table-wrap"><table id="archive-table-${c.cycle}" class="big">${table}</table></div><p class="save-row"><button type="button" class="image-save" data-table="archive-table-${c.cycle}">画像で保存</button></p>` : `<p class="note">このサイクルの計画表は方式ページを参照。</p>`}</details>`;
}).join("") || `<p class="note">終了したサイクルはまだありません。</p>`;
archived.forEach((c) => {
  const button = document.querySelector(`[data-table="archive-table-${c.cycle}"]`);
  if (button) saveMeta(button, c);
});
$("archive-info").textContent = pastCycles.length ? "終了したサイクル(クリックで開く)。maxと計画は当時のまま。" : "";

// --- クリップボードへエクスポート ---
// 種目(列)を選んで、その種目の全日を open-workout-memo のインポートJSONにしてコピーする。
const exportTargets = [
  { key: "current", cycle: currentCycle, tag: "今回" },
  { key: "next", cycle: nextCycle, tag: "次回" },
  ...pastCycles.slice().reverse().map((c) => ({ key: `past-${c.cycle}`, cycle: c, tag: "終了" })),
].filter((item) => templateOf(item.cycle));

const exportCycle = $("export-cycle");
const exportLifts = $("export-lifts");
const exportStatus = $("export-status");
const exportPreview = $("export-preview");

exportCycle.innerHTML = exportTargets.map((item) => `<option value="${item.key}">cycle${item.cycle.cycle} ${item.tag} / ${slash(item.cycle.start)}〜</option>`).join("");
exportLifts.innerHTML = LIFTS.map((l) => `<label><input type="checkbox" value="${l}" checked> ${SHORT[l]} ${PlanExport.LIFT_INFO[l].name}</label>`).join("");

function exportTarget() {
  return exportTargets.find((item) => item.key === exportCycle.value) || exportTargets[0];
}

function exportRows() {
  const { cycle } = exportTarget();
  const lifts = [...exportLifts.querySelectorAll("input:checked")].map((input) => input.value);
  return PlanExport.planRows(cycle, templateOf(cycle), lifts);
}

function renderExport() {
  const { tag } = exportTarget();
  const rows = exportRows();
  const sets = rows.reduce((sum, row) => sum + row.sets, 0);
  const message = rows.length ? `${tag}の計画: ${rows.length}セル / ${sets}セット` : "種目を1つ以上選んでください";

  exportPreview.innerHTML = rows.length
    ? "<tr><th>日付</th><th>week</th><th>day</th><th>種目</th><th>重量</th><th>rep</th><th>set</th></tr>" + rows.map((row) =>
      `<tr><td>${slash(row.date)}</td><td>${row.week}</td><td>${row.day}</td><td>${PlanExport.LIFT_INFO[row.lift].name}</td><td>${row.kg}kg</td><td>${row.reps}</td><td>${row.sets}</td></tr>`).join("")
    : `<tr><td>${message}</td></tr>`;
  exportStatus.textContent = message;
  $("export-copy").disabled = rows.length === 0;
}

$("export-copy").addEventListener("click", async () => {
  const rows = exportRows();
  if (!rows.length) return;
  const data = PlanExport.toImport(rows);
  try {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    exportStatus.textContent = `コピーしました（${rows.length}セル / ${data.workoutSets.length}セット）`;
  } catch {
    exportStatus.textContent = "コピーできませんでした。ブラウザがクリップボードを許可しているか確認してください。";
  }
});
exportCycle.addEventListener("change", renderExport);
exportLifts.addEventListener("change", renderExport);
renderExport();

// サイクルの一覧(時代ごとの歩みの表)
$("cycle-table").innerHTML = "<tr><th>cycle</th><th>期間</th><th>max (S / B / D)</th><th>maxの増加</th></tr>" + [...CYCLES, nextCycle].map((c, i, all) => {
  const prev = i ? all[i - 1] : null;
  const end = shiftDays(shiftDays(c.start, CYCLE_WEEKS * 7), -1);
  const tag = c === currentCycle ? " (今回)" : c === nextCycle ? " (次回)" : "";
  return `<tr><td>cycle${c.cycle}</td><td>${slash(c.start)}〜${slash(end)}${tag}</td><td>${maxLabel(c)}</td><td>${increaseLabel(prev, c)}</td></tr>`;
}).join("");
