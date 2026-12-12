# Quaternion Playground — v0.2.0

四元数群 Q8 の掛け算で遊ぶブラウザ対戦ゲーム。HTML / CSS / Vanilla JavaScriptのみ。バックエンド、外部API、CDN、ビルド処理は不要です。

| 🎮 Quaternion Playground |
| :--- |
| じゃんけん感覚の **RPS** · 6ラウンド勝負の **Deck** · 5ラウンド同時選択の **Dual Chain** |
| インストール・登録不要。PC / スマートフォン対応。 |
| **[▶ トップページで遊ぶ](https://t-yamsaki.github.io/quaternion-playground/)** · **[▶ Quaternion Chain — Dual Chain](https://t-yamsaki.github.io/quaternion-playground/chain/)** |

**RPS・Deck・Dual Chainの全ゲームが日本語 / English切り替えに対応**しています。このブランチはv0.2.0のリリース候補で、公開URLへの反映はmainへのマージとPagesのデプロイ完了後です。

## ローカル起動

リポジトリのルートで実行します。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

`http://127.0.0.1:8000/` または `http://127.0.0.1:8000/chain/` を開いてください。トップページはES Modulesを使うので、`file://`ではなくHTTPで配信します。ブラウザで遊ぶためのnpm installやPython研究用パッケージの導入は不要です。

## ゲーム

### Quaternion RPS

±i・±j・±kから1枚を選び、ランダムCPUと対戦。「あなたのカード × CPUのカード」の順に計算し、正の虚数単位なら勝ち、負なら負け、±1なら引き分けです。カードは毎回使えます。勝敗マトリクスと直近100ラウンドの履歴を表示します。

### Quaternion Deck

双方が6種類を1枚ずつ持ち、カードを選択して「カードを確定」を押すと同時に公開し、RPSと同じ判定をします。確定前は選び直せます。一度出したカードは使えません。全6ラウンドの勝利数で決着し、同数なら引き分けです。

ランダムCPUと2ラウンド先読みCPUを選択可能。先読みは得点差の純粋maximin探索で、混合戦略のナッシュ均衡解ではありません。RPS・DeckともCPUはあなたの選択前に手を確定します。設定変更はリセット・再戦から適用します。

### Quaternion Chain — Dual Chain

1. 双方が±i・±j・±kの6枚を1枚ずつ持ち、共有状態 `q = 1` から開始します。
2. 同時に1枚選択。Aのカードを `a`、Bのカードを `b` として、`q′ = b⁻¹ q a` に更新します。
3. 新状態が+i・+j・+kならAに1点、−i・−j・−kならBに1点、±1なら双方無得点です。
4. 使用済みカードは再使用不可。**全5ラウンド**の合計点で勝敗を決め、同点は引き分け。各自1枚を残して終了します。±1への到達では終了しません。

CPU戦ではあなたがAです。CPUは各ラウンド開始時、あなたがカードを選ぶ前に手を確定し、現在の未公開カードを参照しません。適応はその試合の公開済み履歴だけに基づき、新しい対戦でリセットします。

同じ端末での2人対戦では、Aが選んで確定→手札と分析欄を非表示にして端末を渡す→Bが選んで確定→同時公開、の順で進みます。Bの選択画面の表とガイドはB視点です。端末を渡す際は相手の操作を見ないでください。これは同一画面での目隠し機能で、開発者ツールに対する秘匿やネットワーク対戦ではありません。

| CPU表示 | 方策 | 特徴 |
|---|---|---|
| Beginner · ランダム | Random | 残り手札から一様に選択 |
| Tactician · 読み防御 | Read-safe | 相手の目先の攻撃候補に対する失点を抑える |
| Tactician · 読み攻撃 | Read-strike | 相手の目先の攻撃候補に対する得点を狙う |
| Adaptive · 適応型 | Bayes-Plan | 公開履歴から7モデルを推定し、6種類の戦略を選ぶ |
| Mastermind · 先読み型 | Switch-DP-Action | 戦略変更のモデルと将来の学習を考慮してカードを選ぶ |
| Guardian · 均衡型 | Safe-Select | ミニマックス継続安全性の条件を満たす戦略から選ぶ |

名前は特徴を表し、全相手に対する強さの順位ではありません。後半3種は提供済みの事前計算表 `chain/policies.js` を使用します。リリース統合では変更・再生成していません。

勝敗マトリクスは現在の共有状態と残り手札に応じて更新します。○は自分の得点、×は相手の得点、—は無得点。「遷移先も表示」で次の状態を確認できます。黄色で＊付きの列は相手が目先の得点差を最大化する場合の候補です。

戦略ガイドは攻撃・防御・温存・状態操作・読み防御・読み攻撃の候補を示します。同評価の候補は複数表示され、クリックして選択できます。温存と状態操作も最終ラウンドでは目先の得点差を優先します。ガイドは判断の補助で、勝利を保証しません。公開された両者のカード、状態遷移、得点は対戦履歴に残ります。

## 共通UI・言語設定

全ゲームを明るい配色に統一し、i＝青・j＝紫・k＝緑を共通化しています。選択中は枠とチェック、使用済みは文字と打ち消し線でも区別します。RPSは1クリックで対戦し、DeckとDual Chainは選択→確定の2段階です。

PCでは対戦盤の横、狭い画面では直下に分析欄を配置。詳しいルール・数学の説明・対戦履歴は折りたたみで開けます。結果の短い演出はOSの「動きを減らす」に従います。ダークモードは未実装です。

言語は全ページ共通のLocalStorageキー `quaternion-playground.language` に保存します。保存が拒否されても、相対リンクの `lang=ja/en` パラメータで往復・再読み込み時に引き継ぎます。URLに明示された有効な言語を優先します。切り替えでは進行中の得点・手札・選択・CPUの確定済みカード・2人対戦の非表示状態を維持します。CPU説明、ガイド、履歴、確認ダイアログ、エラー、読み上げラベルも翻訳対象です。

## 旧Chainから変更した理由

v0.1.0の交互選択型Chainは、先手の初手 `a` に対し後手が `a⁻¹` を出すだけで `aa⁻¹ = +1` に到達するため、後手必勝でした。Dual Chainでは同時選択と5ラウンドの得点制に変更し、この手番による必勝構造を除いています。

旧Chainは通常のゲーム選択から除外しました。研究・比較用の `js/rules.js`・`js/strategies.js` の旧ロジック、既存テスト、`scripts/analyze.js` は保持しています。`npm run analyze` は**旧ChainとDeck**の解析で、Dual Chainの研究結果ではありません。

## Mathematical Properties — 数学的性質

- **Q8の構造**：中心は `{±1}`。6つの虚数要素は `x² = −1`、`x⁻¹ = −x` を満たします。異なる虚数軸では `ij = k`、`ji = −k` のように順序で符号が変わります。
- **プレイヤー交換の対称性**：両者の手札・得点を交換し `q → q⁻¹` とすると、`(b⁻¹qa)⁻¹ = a⁻¹q⁻¹b`。得点の向きも反転し、初期状態と両者の選択肢は対応します。
- **ミニマックス価値**：終局効用を `sign(Aの合計点 − Bの合計点)` とした有限2人ゼロ和ゲームで、混合戦略を許すと、上の対称性とミニマックス定理から初期価値は0です。各対戦の引き分けや、人間同士の勝率50%を保証する意味ではありません。
- **持続する順序依存性**：相手のカード列を固定して自分の最初の2枚の異なる軸を入れ替えると、2枚を出し終えた後の状態は符号が反転します。以後の両者のカード列も同一なら、その符号差が残ります。±1はともに無得点なので、全ラウンドの得点や最終勝敗が必ず逆転するわけではありません。

導出・比較条件は[Phase 6C](research/dual_chain/phase6c/README.md)を参照してください。

## Experimental Findings — 既存の検証結果

以下は提供されたPhase 6A〜6Cの成果物に基づきます。**期待勝敗値 `U = P(勝利) − P(敗北)` は−1〜1の比率で、勝率ではありません。** CSVの `score_diff` は別指標の期待累積得点差です。全て5ラウンド、有限状態・履歴の確率伝播またはDPによる浮動小数点計算であり、人間の測定値ではありません。

| 検証 | 主要な結果と条件 | 詳細・元データ |
|---|---|---|
| Phase 6A：固定戦略 | 33戦略の探索で、Net → Second-best → Read-safe → Netの循環を観測。各辺のUは **0.448785 / 0.416667 / 0.597222**（同評価の手を一様選択）。候補集合・同点処理・ノイズに依存する探索的結果。 | [README](research/dual_chain/phase6a/README.md)、[CSV](research/dual_chain/phase6a/explore_matchups_5.csv)、[追加検証](research/dual_chain/phase6a/selected_validation.json) |
| Phase 6B：適応戦略 | Bayes-Planの既知7モデル平均Uは **0.436582**、学習しないPrior-Planは **0.330969**。ラウンド3で戦略を変える4相手では **0.164497 / 0.376736**となり適応が不利になる例もある。27候補×43相手を評価し、ベンチマーク23相手は既知7・モデル外8・切替4・ノイズ4。 | [README](research/dual_chain/phase6b/README.md)、[結果JSON](research/dual_chain/phase6b/results.json)、[学習指標](research/dual_chain/phase6b/mode_metrics.json) |
| Phase 6C：群の比較 | 位数8の5群、33固定戦略、native / matched得点関数を比較。read層の強い3循環（各辺U ≥ 0.1）はmatchedで **Q8: 162、C4×C2: 204、D4: 66、C2³: 114**。非可換群が一律に上位になるわけではない。全518,400通りの一様カード列で最初の2枚を交換する介入では、最終状態の変化率はQ8・D4で **0.8**、可換群で **0**。 | [README](research/dual_chain/phase6c/README.md)、[群集計](research/dual_chain/phase6c/group_summary.csv)、[向き別集計](research/dual_chain/phase6c/orientation_summary.csv) |

Phase 6Cのmatchedは正3・負3・中立2に加えて中心要素による符号反転条件を課した得点関数族です。集計は自己同型の軌道サイズで重み付けし、必要に応じて両役割を平均します。全ての得点関数を試した結果ではありません。対戦や循環の件数も独立した人間サンプル数ではありません。

### Guardianの安全性：3つの範囲

1. **理論条件**：各公開履歴で、相手の全ての手に対しミニマックス継続価値を下回らない分布を選び続ければ、初期の期待終局効用0を保てます。個々の試合で負けないという条件ではありません。
2. **Phase 6Bの数値検証**：研究コードのSafe-Selectを全履歴の最適応答で評価したexploitabilityは約 **1.1463×10⁻¹³**（数値誤差の範囲）。安全なモードを選び、該当しなければ均衡方策を使う方式で、全ての安全な分布の中での最適化ではありません。
3. **今回の配布方策の検証**：提供された `chain/policies.js` のバイト列をSHA-256で固定し、全行の確率・インデックス、6 CPUの合法手と終局、配布Safe-Selectに対する全履歴の最適応答を検査します。安全性テストの許容誤差は **1×10⁻¹⁰**。画面検証ではブラウザがこの表を読み込み、選択前にCPU手を確定することを確認します。理論の記号的証明や、全ブラウザの乱数実装の保証ではありません。

研究成果物の入口は[research/dual_chain/README.md](research/dual_chain/README.md)。研究用Pythonコードはゲームから読み込みません。今回のリリースでは新しい研究実験や方策再生成は行いません。

## Open Questions & Limitations — 未解決点と制約

- 人間によるプレイテストは未実施。学習しやすさ、戦略の使いやすさ、体感上の面白さは未検証です。
- 戦略集合・相手モデル・得点関数・探索後の候補選定に依存する結果であり、独立した確認実験ではありません。
- Q8が他の群より普遍的に優れているとは言えません。**非可換性は戦略間の循環の必要条件ではありません。** 持続する順序依存性と循環の多さは別の性質です。
- 適応CPUは未知の人間に対する最適性を保証しません。対局をまたぐ学習、オンライン対人戦はありません。
- Dual Chainの戦績の永続保存は未対応。RPS・DeckのLocalStorage戦績は維持し、旧Chainの保存値を新ルールの戦績に流用しません。Dual Chainの履歴は再戦・ページ移動でリセットされます。
- Safari / Firefox・実機での操作、公開後のPages配信はリリース後にも確認が必要です。

## 構成・テスト

```text
index.html / .nojekyll     トップページ・静的配信
js/                       RPS・Deck、保持した旧Chainのルール/CPU/UI/保存
chain/index.html          Dual Chainの画面とチュートリアル
chain/style.css           Dual Chainのレスポンシブ表示
chain/engine.js            Dual Chainの群演算・ルール・戦略
chain/app.js               対戦UI・CPUの事前確定・端末受け渡し
chain/i18n.js              Dual Chainの日英文言
js/locale.js / shared.css  共通言語設定・ライトテーマ
chain/policies.js          提供済みの事前計算方策（変更禁止）
tests/                    既存テストとDual Chainの回帰検証
research/dual_chain/       Phase 6A〜6Cの既存コード・結果・検証ログ
```

Node.js 20以降で、依存パッケージを追加せず実行できます。

```sh
npm test
npm run analyze
```

`npm test`はQ8の群公理、RPS全36組、Deck全720順列、旧Chainの後手必勝・全探索・保存を検証します。追加のDual Chainテストは全288遷移、全518,400対局履歴、到達可能な盤面でのガイドと勝敗表、事前計算表の全行・インデックス、6×6 CPU組合せの720対戦、Guardianの最適応答に対する安全性、順序交換の符号反転を検証します。共通言語設定の保存拒否・URL引継ぎと、日英文言・変数・チュートリアル翻訳の整合性も検証します。

`npm run analyze`は従来の固定seedによる8,000対戦・旧Chainの全探索です。Dual Chainの研究を再実行する必要はありません。研究の再現環境・コマンドは各フェーズREADMEにあります。

## 公開とプライバシー

外部API・CDN・外部フォント・解析トラッキングは使用しません。RPS・Deckの戦績をLocalStorage（`quaternion-playground.v1`）に、共通の言語設定を別キーに保存し、外部送信しません。保存拒否時もプレイ可能です。

公開前にGit対象ファイル・過去の履歴・作成者情報を確認し、GitHubのnoreplyメールでコミットしてください。`.env`、キャッシュ、一時ファイルは除外します。研究の元データと検証ログは根拠として同梱し、研究再実行時のキャッシュはGitに含めません。

1. `release/dual-chain-v0.2` 上でテスト・差分・方策ハッシュを確認します。
2. レビュー後、別途承認された手順でmainへマージします。この統合作業ではmainへの直接push・マージはしません。
3. GitHubの **Settings → Pages → Deploy from a branch → main / (root)** を使用します。公開元ルートの `.nojekyll` を保持。ビルドやActions設定の追加は不要です。
4. デプロイ完了後、[トップページ](https://t-yamsaki.github.io/quaternion-playground/)からChainへの遷移、[chain/の直接アクセス](https://t-yamsaki.github.io/quaternion-playground/chain/)、RPS・Deckタブでの復帰を確認します。
5. 公開先で6 CPUの5ラウンド完走・2人対戦の非表示・モバイル幅・コンソールと404の有無を確認します。バージョン表記はv0.2.0です。

CSS・スクリプト・favicon・モジュールは相対パスで参照しています。サブディレクトリ配信に対応し、`chain/.nojekyll` も提供時のまま保持します。[GitHub公式の公開元設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## English quick start

Run `python -m http.server 8000 --bind 127.0.0.1` at the repository root. Open `/` for RPS and Deck (Japanese / English), or `/chain/` for **Quaternion Chain — Dual Chain**. All three games support Japanese / English, with a shared language preference.

Dual Chain uses five simultaneous rounds, six signed imaginary cards per player, no reuse, and `q′ = b⁻¹ q a`. Positive imaginary states score for A, negative ones for B, and ±1 score neither. Most points wins; equal scores draw. Choose one of six CPUs or pass-and-play on the same device. Deck and Dual Chain use select-then-confirm; RPS plays immediately. Language changes preserve the current match and hidden selections. The CPU commits before your current selection. The former alternating Chain remains in research logic/tests, but is no longer offered in the game picker.

Research findings are conditional numerical results, not human-playtest evidence or universal superiority of Q8. See the [Phase 6A–6C research notes](research/dual_chain/README.md) and [changelog](CHANGELOG.md).
