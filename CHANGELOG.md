# Changelog

## 0.2.0 — release candidate

- 全3ゲームを共通のライトテーマ・軸別カード色・得点表示に統一。勝敗マトリクスはDual Chainの緑・赤・グレーの配色を共通化。詳しい説明と履歴を折りたたみ、PCでは分析欄を横、モバイルでは直下に配置。
- Dual Chainを完全な日英切り替えに対応。共通の言語設定を保存・引き継ぎ、切り替え中も対戦状態とCPU確定済みカードを維持。
- Deckを選択→確定の2段階に変更。RPSの即時対戦、Dual Chainの端末受け渡しを維持。
- トップページのChainを「Quaternion Chain — Dual Chain」に変更し、`./chain/`へ接続。ゲーム間の移動を共通タブに統一し、Dual Chainの見出し横の重複した戻るリンクを削除。
- Phase 7AのDual Chain v0.2を統合。5ラウンド同時選択、6 CPU、同一端末での2人対戦、動的マトリクス・戦略ガイド・履歴を維持。
- 事前計算済み`chain/policies.js`・`chain/engine.js`の提供内容を保持。方策データのSHA-256: `eda1108f933c804a8abde0c92a15c7bc922c4d22cf957fe00216703f2cc82053`。
- 旧Chainは通常選択から除外。後手必勝の研究・比較用ロジックと全既存テストを保持。RPS・Deckのルール・CPU・戦績保存は継続。
- Phase 6A〜6Cの既存研究成果物を同梱。数学的性質、実験結果、制約、Guardianの安全性検証の範囲をREADMEで分離。
- Dual Chainの全合法対局履歴、戦略ガイド、方策整合性、6 CPU、Guardianの数値的安全性の回帰テストを追加。
- Pagesサブディレクトリ用の相対パスとルート`.nojekyll`を保持。外部依存・ビルド工程は追加なし。

制約：Dual Chainの戦績保存、オンライン対人戦、人間のプレイテストは未対応。mainへのマージと公開後の実環境確認は別途必要。

## 0.1.0

- Q8数学エンジン、RPS、Deck、交互選択型Chainを実装。
- 日本語 / English、レスポンシブ表示、LocalStorage戦績、短い操作フィードバックに対応。
- GitHub Pages向け静的構成、数学・ルール・CPUテストと解析スクリプトを追加。
