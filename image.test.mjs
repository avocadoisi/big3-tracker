// 画像の配置のテスト。`node --test` で実行する
import assert from 'node:assert/strict';
import test from 'node:test';
import './image.js'; // 副作用で globalThis.PlanImage を置く

const { layout, expand } = globalThis.PlanImage;

// 文字の幅は「文字数 x 文字サイズ / 2」とみなす
const measure = (text, line) => (text.length * line.size) / 2;
const table = (rows, head = [{ text: 'a' }]) => ({ title: 'T', head, rows });

test('layout: 列の幅は最も広いセル、行の高さは最も高いセルで決まる', () => {
  const l = layout(table([[{ text: 'a' }, { text: 'long text' }]], [{ text: 'ab' }, { text: 'x' }]), measure);

  assert.deepEqual(l.cells.map((cell) => cell.w), [64, 134, 64, 134]); // 20 + 44 / 90 + 44
  assert.deepEqual(l.cells.map((cell) => cell.head), [true, true, false, false]);
  assert.deepEqual({ w: l.table.w, h: l.table.h }, { w: 198, h: 110 });
  assert.deepEqual({ w: l.width, h: l.height }, { w: 242, h: 176 }); // 幅 + 左右の余白、見出し行 + 表 + 下の余白
});

test('layout: 2行目の文字は小さく、その行の高さが伸びる', () => {
  const l = layout(table([[{ text: 'b\nc' }]]), measure);

  assert.deepEqual(l.cells[1].lines.map((line) => line.size), [20, 14]);
  assert.ok(l.cells[1].h > l.cells[0].h);
});

test('layout: rowspan のセルは、覆う行の高さをまとめて持つ', () => {
  const l = layout(table([[{ text: 'w', rowspan: 2 }, { text: 'a' }], [null, { text: 'b' }]]), measure);

  assert.deepEqual(l.cells.map((cell) => cell.h), [55, 110, 55, 55]);
  assert.equal(l.cells[2].y, l.table.y + 55); // 2行目のセルは1行目の下から
});

test('expand: rowspan のセルは1行目に置き、次の行は空く', () => {
  const data = expand([[{ text: 'week1', rowspan: 2 }, { text: 'day1' }], [{ text: 'day2' }]]);

  assert.deepEqual(data.head, [{ text: 'week1', rowspan: 2 }, { text: 'day1' }]);
  assert.deepEqual(data.rows, [[null, { text: 'day2' }]]);
});
