// シミュレータのロジックのテスト。`node --test` で実行する。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// common.js と optimizer.js はブラウザの classic script。DOM に触れないので、そのまま評価して使う。
const source = ['common.js', 'optimizer.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
const { templatePlan, kgOf } = new Function(`${source}\nreturn { templatePlan, kgOf };`)();

const template = [
  [
    [{ p: 80, r: 4, s: 5 }, { p: 70, r: 8, s: 3 }, { p: 60, r: 10, s: 3 }],
    [{ p: 60, r: 10, s: 3 }, { p: 80, r: 4, s: 5 }, { p: 70, r: 8, s: 3 }],
  ],
  [
    [{ p: 70, r: 8, s: 3 }, { p: 65, r: 9, s: 3 }, { p: 80, r: 4, s: 5 }],
    [{ p: 65, r: 9, s: 3 }, { p: 85, r: 3, s: 6 }, { p: 70, r: 8, s: 3 }],
  ],
];
const max = { squat: 155, bench: 107.5, deadlift: 190 };

test('templatePlan: 配置と rep x set はそのまま、選んだ種目だけを返す', () => {
  const plan = templatePlan(template, ['bench'], max);
  assert.equal(plan.sessions.length, 4);
  assert.ok(plan.sessions.every((day) => day.length === 1));
  assert.deepEqual(plan.sessions[0][0], { p: 70, r: 8, s: 3 });
  assert.deepEqual(plan.labels, ['week1 day1', 'week1 day2', 'week2 day1', 'week2 day2']);
});

test('templatePlan: max だけ変えた kg を返す', () => {
  const cell = templatePlan(template, ['bench'], max).sessions[3][0]; // week2 day2: 85% x 3r x 6s
  assert.equal(kgOf(cell, 107.5), 92.5);
  assert.equal(kgOf(cell, 120), 102.5);
});

test('templatePlan: チェックは選んだ種目だけを見る', () => {
  const text = templatePlan(template, ['squat'], max).checks.map(([label]) => label).join('\n');
  assert.ok(text.includes('(丸め後) S:'));
  assert.ok(!text.includes('(丸め後) B:'));
  assert.ok(!text.includes('(丸め後) D:'));
});
