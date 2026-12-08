# Strength Log

BIG3（スクワット・ベンチプレス・デッドリフト）の履歴、現在値、推移を表示する静的サイトです。実績は `data.csv`、目標点（マイルストーン）は `milestones.csv` に保存され、GitHubへpushするとGitHub Pagesの表示も更新されます。

https://avocadoisi.github.io/big3-tracker/


## Training Plan

`plan.html` は現在のトレーニング計画(kgの表)と、時代ごとの歩みのページです。現在の方式は `plan.js` の `CURRENT` で決め、組み方の解説は `programs/` の方式ページ(現在は `programs/dup.html`)にあります。

- サイクル(4週)ごとの開始日と max は `cycles.js` に記録します。最後の要素が今回のサイクルで、その max に `CYCLE_INCREASE`(現在は S+2.5kg / B+2.5kg / D+5kg)を足したものが次回の計画です。次回の開始日は今回の開始日 + 4週で、休みの週をはさむときは今回のサイクルに `nextStart`(例: `nextStart: "2027-01-04"`、今は 12/28 の週が休み)を書きます。
- `data.csv` は実際の記録、`cycles.js` はサイクル開始時に決めた max。終了したサイクルは `plan.html` の「終了したサイクル」に折りたたんで残ります。終了したサイクルは計画(template の強度%と rep x set)も `cycles.js` に固定するので、方式の template や `SCHEME` を変えても当時の計画のまま残ります。
- 重量は 2.5kg 単位に丸め、丸め後の重量でもルールを検証します。
- `plan.html` の「クリップボードへエクスポート」（既定は閉じた折りたたみ）は、選んだサイクルと種目(チェックボックス、既定はBig3全部)のセルを [open-workout-memo](https://github.com/avocadoisi/open-workout-memo) のインポート形式(1セット=1レコード)にしてコピーします。相手のデータ画面で「クリップボードからインポート」を押すと取り込めます。
- 計画表（今回・次回・終了したサイクル）の「画像で保存」は、その表をPNGにして保存します。`simulator.html` の結果表も同じボタンで保存できます。テーマ（dark / light）に合わせた色で描きます。

方式の追加方法や拡張指針は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) を参照してください。

## License

MIT — [LICENSE](LICENSE)
