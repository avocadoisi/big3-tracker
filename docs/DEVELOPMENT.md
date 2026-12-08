# 開発資料

## ページ構成

| page | 役割 |
|---|---|
| `index.html` / `app.js` | 記録とグラフ |
| `plan.html` / `plan.js` | 今回・次回の計画(kgの表)、終了したサイクル(折りたたみ)、時代ごとの歩み |
| `cycles.js` | サイクル履歴(番号、開始日、max、終了したサイクルの template)。最後が今回、それより前がアーカイブ |
| `export.js` | 計画のセルを open-workout-memo のインポート形式へ変換する(DOM 非依存) |
| `image.js` | 表をPNGにする(配置の計算はDOM非依存、描画と保存が端) |
| `simulator.html` / `simulator.js` / `optimizer.js` | DUPシミュレータ(UIと、DOM非依存の最適化ロジック) |
| `programs/<id>.html` | 方式ごとの解説(template、設計ルール、ルールの検証) |
| `common.js` | 共通ヘルパと `PROGRAMS` レジストリ |
| `theme.js` | テーマ(dark / light)の切り替えと保存 |
| `programs/555.html` | 過去の方式の例。計算を持たない静的な解説のみ(js不要) |
| `programs/<id>.js` | 方式の定義(template、検証)。`PROGRAMS.<id>` に登録 |

`plan.html` は「今回・次回の計画」「終了したサイクル」「時代の履歴」を持つ。組み方の解説は方式ページに置き、plan からリンクする。

## シミュレータ

`simulator.html` は max を入れて計画を試す。計算方法は2つ。

- **最適化して生成**: `optimizer.js` が seed 付きで template(強度ごとの rep x set)と配置を探す。生成数を変えると配置の日数が変わる。
- **自分のtemplate(maxだけ変更)**: 今回のサイクルの template(`cycles.js` の末尾。固定が無ければ `PROGRAMS[program].template`)をそのまま使い、入力した max で kg を出し直す。`optimizer.js` の `templatePlan` が持ち、配置と rep x set は変えない。生成数と seed は使わない。

どちらも丸め後(2.5kg)の種目ごとのチェックを `checkScheme` で出す。ロジックは `optimizer.test.mjs` で検証する。

## 画像で保存

計画表とシミュレータの結果表は、`image.js` がPNGにする。HTMLを canvas に描き直すので、外部のライブラリは使わない。

- `tableData(table)` が画面の表を格子にする。1行目を見出しとして扱い、`<br>` は改行、`<small>` は2行目以降の小さい行にする。`rowspan`(週のセルなど)は保つ。
- `layout(table, measure)` がセルの位置と大きさを決める。DOMに触れないので `image.test.mjs` で検証する。
- `render(table)` が canvas を作り、`draw` が描く。色は `style.css` の CSS 変数から取るので、dark / light の見た目に追従する。解像度は2倍で描く。
- ボタンは `<button data-save-image="#table-id" data-title="画像の見出し" data-file="名前.png">` を置き、ページで `PlanImage.install()` を1回呼ぶ。クリックを1か所で受けるので、折りたたみの中に後から足した表にも効く。

## テーマ(dark / light)

色は `style.css` の `:root`(dark)と `:root[data-theme="light"]` の CSS 変数だけで決める。`theme.js` が `html` の `data-theme` を切り替え、選択を `localStorage` の `big3-theme` に保存する。未選択のときは OS の `prefers-color-scheme` に従い、OS 側の変更にも追従する。

- 新しい色を足すときは、色を直接書かず `:root` と `:root[data-theme="light"]` の両方に変数を定義する。
- `theme.js` は `head` で同期的に読み込む(描画前にテーマを決めてちらつきを防ぐ)。
- 切り替えボタンは topbar の `.topbar-actions` に `<button class="theme-toggle" type="button" data-theme-toggle>` を置く。ラベルは `theme.js` が埋める。
- 新しいページを作るときも、`<head>` の `style.css` の直後に `theme.js` を読み込む。

## 方式(program)のインターフェース

`programs/<id>.js` で `PROGRAMS.<id>` に次を登録する。

```js
PROGRAMS.dup = {
  id, name, page,                 // page は plan.html から見たパス (programs/dup.html)
  template,                       // [week][day][liftIndex(S,B,D)] = { p: 強度%, r: rep, s: set }
  schemeRows(),                   // 強度ごとの { p, r, s } 一覧(方式ページの表用)
  validate(),                     // 丸め前のルール検証 -> [[説明, ok], ...]
  validateRounded(max),           // 丸め後(2.5kg単位)のルール検証
};
```

重量は `kgOf(cell, max)`(max x % を 2.5kg に丸める)、丸め後の総負荷は `kgLoad`、template上の総負荷は `load` を使う。

計画表の描画は `rows(program, weekLabel, cellLabel, template)` に template を渡せる。省略すると `program.template`(現在の方式)。`plan.js` は終了したサイクルだけ `cycles.js` の `template` を渡すので、方式の template や `SCHEME` を変えても過去サイクルの計画は当時のまま残る。

## 方式を切り替える・追加する手順

1. `programs/<id>.js` を作り、`PROGRAMS.<id>` を登録する。
2. `programs/<id>.html` を作る(`programs/dup.html` を雛形にし、末尾で `renderProgramPage(PROGRAMS.<id>)` を呼ぶ)。
3. `plan.html` に `<script src="programs/<id>.js">` を足す。
4. `plan.js` の `CURRENT` を変え、`cycles.js` に新しいサイクル(開始日と max)を足す。
5. `plan.html` の「時代ごとの歩み」に新しい時代(採用理由と方式ページへのリンク)を足す。過去の方式のページと js は残す。

## サイクルを進める手順

1. 終わったサイクルの記録を `data.csv` に足す。
2. `cycles.js` の末尾に新しいサイクルを足す。開始日は前サイクルの開始日 + 4週、max は前サイクルの max + `CYCLE_INCREASE`(種目ごとの増加量)。
   - 休みの週をはさむときは、前のサイクルに `nextStart`(次回の開始日)を書く。`plan.js` は `nextStart` があればそちらを開始日に使い、今回の終了から次回開始までの休みを `plan.html` に出す。新しいサイクルを足したら `nextStart` は役目を終えるので消す。
3. 終わったサイクルには、その時点の `program.template` のセル(`{ p, r, s }`)を `template` としてコピーして固定する(`cycles.js`)。固定しないと、方式の template や `SCHEME` を変えたときに過去サイクルの計画まで書き換わる。
4. 終わったサイクルは自動で `plan.html` の「終了したサイクル」に折りたたまれる。`cycles.js` からは消さない(アーカイブはここが保存先)。
5. 増加量を変えるときは `cycles.js` の `CYCLE_INCREASE` を変える。サイクルごとに変えたい場合は増加量をサイクルの要素に持たせる。

## 計画のエクスポート

`plan.html` の「クリップボードへエクスポート」は、計画のセルを [open-workout-memo](https://github.com/avocadoisi/open-workout-memo) のインポートJSONにしてクリップボードへコピーする。普段使わないので、終了したサイクルと同じ `details` で折りたたみ、既定は閉じておく。変換は `export.js` の `PlanExport` が持ち、DOM に触れないので `node --test`(`export.test.mjs`)で検証する。

- `planRows(cycle, template, lifts)` が表の行を作る。`lifts` は種目名の配列で、`null` ならすべて、空配列なら 0 行。日付は `cycle.start` + `week * 7 + day` 日で、計画上の日付を入れる。重量は `round(cycle.max[lift] * p / 100)` で 2.5kg に丸める。
- `toImport(rows)` が `rep x set` を 1セット=1レコードに展開する。セットの `id` は `plan-<日付>-<種目>-<セット番号>` なので、同じ計画を何度取り込んでも増えない。種目名は open-workout-memo の初期種目(スクワット / ベンチプレス / デッドリフト)に合わせ、同名の種目へ寄せる。
- 種目は列に対応し、画面のチェックボックス(S / B / D、既定は全部オン)で選ぶ。選んだ種目の全日を出す。ベンチだけ一緒にやる相手にはベンチだけをオンにする。

## 今後の拡張指針: 線形ピリオダイゼーション

現在は未採用。採用する場合は上の手順に沿って足す。

- `programs/linear.js` / `programs/linear.html` を追加する。周期は長い(例: 8〜12週)ので、`template` の週数を増やすだけで済む。`rows` は週数・日数に依存しない。
- 線形は「週が進むほど強度が上がり、rep が減る」ので、DUP の `validate`(総負荷が強度で単調に減る、など)はそのまま使えない。方式ごとにルールと検証を持つ構成にしている理由はここにある。
- 共通で守るルール(2.5kg単位、丸め後に検証する)は `common.js` のヘルパを使う。
- 開始日と max は `cycles.js` で決める。サイクルごとに max を見直す場合も `cycles.js` の変更で足りる。

過去の方式で計算が不要なもの(例: `programs/555.html`)は、静的なhtmlだけでよい。`PROGRAMS` への登録は、plan.html で計画表を出す方式だけ行う。
