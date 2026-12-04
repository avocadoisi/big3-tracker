// DUPシミュレータのUI。計算は optimizer.js に分離。
const DEFAULT_MAX = { squat: 150, bench: 100, deadlift: 180 };

// 今回のサイクルのtemplate(自分の計画)。固定が無ければ方式のtemplate。
function myPlan() {
  const cycle = CYCLES.at(-1), program = PROGRAMS[cycle.program];
  return { cycle, template: cycle.template || (program && program.template) };
}
function readInput() {
  const lifts = LIFTS.filter((l) => document.querySelector(`input[name=lift][value=${l}]`).checked);
  const max = {}; lifts.forEach((l) => { max[l] = Number($(`max-${l}`).value); });
  const mode = document.querySelector("input[name=mode]:checked").value;
  return { lifts, max, sessions: Number($("sessions").value), mode };
}
function run(newSeed) {
  const { lifts, max, sessions, mode } = readInput();
  if (!lifts.length) return void ($("sim-message").textContent = "種目を1つ以上選んでください。");
  if (lifts.some((l) => !(max[l] > 0 && max[l] <= 400))) return void ($("sim-message").textContent = "maxは0より大きく400以下で入力してください。");
  if (mode === "generate" && !(Number.isInteger(sessions) && sessions >= 1 && sessions <= 32)) return void ($("sim-message").textContent = "生成数は1〜32の整数にしてください。");
  const names = Object.fromEntries(lifts.map((l) => [l, $(`name-${l}`).value.trim() || SHORT[l]]));
  $("sim-message").textContent = "";
  if (mode === "template") {
    const { cycle, template } = myPlan();
    if (!template) return void ($("sim-message").textContent = "自分のtemplateが見つかりません。");
    renderResult(templatePlan(template, lifts, max, names), lifts, max);
    $("sim-message").textContent = `cycle${cycle.cycle} (${cycle.start}〜) のtemplateをそのまま使い、maxだけ変えて計算しました。`;
    return;
  }
  if (newSeed && !$("seed-fixed").checked) $("seed").value = Math.floor(Math.random() * 1e9);
  if ($("seed").value === "") $("seed").value = 1;
  renderResult(generatePlan(lifts, max, sessions, names, Number($("seed").value)), lifts, max);
}
function renderResult(plan, lifts, max) {
  const name = (l) => $(`name-${l}`).value.trim() || SHORT[l];
  const save = $("save-image");
  const passed = plan.checks.filter(([, ok]) => ok).length;
  save.dataset.title = `DUPシミュレータ / ${lifts.map((l) => `${name(l)} ${max[l]}kg`).join(" · ")} / チェック OK ${passed}/${plan.checks.length}`;
  save.dataset.file = "dup-simulator.png";
  $("sim-table").innerHTML = `<tr><th>${plan.labels ? "week / day" : "session"}</th>${lifts.map((l) => `<th>${name(l)}</th>`).join("")}</tr>` +
    plan.sessions.map((cells, s) => `<tr><th>${plan.labels ? plan.labels[s] : `day${s + 1}`}</th>${cells.map((c, i) => `<td>${kgOf(c, max[lifts[i]])}kg x ${c.r}r x ${c.s}s <small>(${c.p}%)</small></td>`).join("")}</tr>`).join("");
  $("sim-checks").innerHTML = li(plan.checks);
}
// 計算方法で入力の要否が変わるので、使わない入力を無効にして注記する。
function syncMode() {
  const template = document.querySelector("input[name=mode]:checked").value === "template";
  ["sessions", "seed", "seed-fixed"].forEach((id) => { $(id).disabled = template; });
  $("mode-note").textContent = template
    ? `cycle${myPlan().cycle.cycle} のtemplate(week / day と rep x set)をそのまま使い、maxだけ変えて重量を出します。生成数とseedは使いません。`
    : "";
}
loadMax().then((m) => Object.assign(DEFAULT_MAX, m)).catch(() => {}).then(() => {
  LIFTS.forEach((l) => { $(`max-${l}`).value = DEFAULT_MAX[l]; });
  PlanImage.install();
  syncMode();
  run(false);
});
$("sim-form").addEventListener("submit", (e) => { e.preventDefault(); run(true); });
document.querySelectorAll("input[name=mode]").forEach((el) => el.addEventListener("change", () => { syncMode(); run(false); }));
