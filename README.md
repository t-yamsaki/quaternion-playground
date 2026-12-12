# Quaternion Playground — v0.1.0

四元数群 Q8 の掛け算で遊ぶ3つのブラウザ対戦ゲーム。日本語 / English、PC / スマートフォン対応。

HTML / CSS / Vanilla JavaScript のみ。バックエンド、外部API、CDN、外部フォント、ランタイム依存パッケージ、ビルド処理はありません。

## ブラウザで遊ぶ / Play now

| 🎮 Quaternion Playground |
| :--- |
| **6枚のカードで、四元数の掛け算を体験。** |
| じゃんけん感覚の **RPS** · 6ラウンド勝負の **Deck** · 積をつなぐ **Chain** |
| インストール・登録不要。PC / スマートフォン、日本語 / Englishに対応。 |
| **[▶ ゲームを開く / Play now](https://t-yamsaki.github.io/quaternion-playground/)** |

公開URL：[https://t-yamsaki.github.io/quaternion-playground/](https://t-yamsaki.github.io/quaternion-playground/)

## 起動

リポジトリのルートで、Python 3を使って静的サーバーを起動します。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

ブラウザで <http://127.0.0.1:8000/> を開いてください。任意の静的HTTPサーバーでも動作します。ES Modulesを使うため、`index.html` を `file://` で直接開かず、HTTPで配信してください。

画面上の3つのゲームから選択します。「English / 日本語」で切り替えます。設定変更は「リセット・再戦」またはゲーム選択で次の対戦に適用されます。途中の対戦をリセットしても未完了の勝敗は戦績に入りません。

## ルール

### 共通の掛け算

Q8 = {+1, −1, +i, −i, +j, −j, +k, −k}。

- `i² = j² = k² = −1`
- `ij = k`, `jk = i`, `ki = j`
- 逆順では符号が変わります：`ji = −k`, `kj = −i`, `ik = −j`
- 符号の積は通常の掛け算と同じです。
- 結合律は成り立ちますが、可換ではありません。

青はi、紫はj、緑はk。符号はカード上に必ず表示し、色だけで判断する必要はありません。

### A: Quaternion RPS

6種類（±i、±j、±k）から1枚選び、ランダムCPUと対戦します。`あなたのカード × CPUのカード` の順で計算します。

| 積 | あなたの結果 |
|---|---|
| +i / +j / +k | 勝ち |
| −i / −j / −k | 負け |
| +1 / −1 | 引き分け |

カードは毎回再使用可能。勝敗マトリクスに積・勝敗記号・直近の組み合わせを表示します。履歴は直近100ラウンドまでです。CPUはプレイヤーの選択前に次の手を確定します。

### B: Quaternion Deck

各プレイヤーは6種類を1枚ずつ持ちます。同時に1枚ずつ出し、RPSと同じ判定を行います。使用済みカードは再使用不可。全6ラウンドの勝利数が多い方が勝ち、同数なら引き分けです。双方の残り手札を表示します。

- ランダムCPU：残り手札から一様に選択。
- 先読みCPU：現在と次の計2ラウンドの得点差について、最悪の相手応答を想定するmaximin探索。同評価の手は一様に選択。
- CPUにはあなたの今回の選択を渡しません。今回のCPU手はあなたの選択前に確定します。
- 同時出しゲームの混合戦略によるナッシュ均衡解ではありません。勝率向上の保証はありません。全残りラウンドの純粋maximinでは手順が違っても最悪の組み合わせが同じになりやすいため、2ラウンドの有限先読みにしています。

### C: Quaternion Chain（実験ルール）

共有状態 `q = +1` から開始。最初の状態では勝敗は判定しません。両者は6種類を1枚ずつ持ち、交互に1枚選び、`q ← q × カード` と更新します。

- +1にしたプレイヤーが勝ち。
- −1にしたプレイヤーが負け。
- 使用済みカードは再使用不可。
- 終局せず全カードを消費した場合は引き分け扱い（下記の通り標準初期状態では到達しません）。
- 先手 / 後手を選択可能。
- ランダムCPU、またはメモ化付きnegamaxによる終局までの完全探索CPU。同評価の手は一様に選択。

#### 公平性と必勝戦略

**現行ルールは後手必勝です。** 先手の初手を `a` とすると、後手は自分の手札に必ず含まれる `a⁻¹` を出せます。従って `a × a⁻¹ = +1` で2手目に勝利できます。虚数単位の逆元は符号を反転したカードです。例：`+i × −i = +1`。

先手の完全探索評価は −1（敗北）。後手の先読みCPUに対して、先手の必勝戦略はありません。学習・実験用としてそのまま実装し、画面でも明示しています。

先手をplayer 0とした到達可能状態の重複除去全探索では **2,476状態**、一意な終局状態は先手勝ち363 / 後手勝ち360 / 引き分け0。これは対局経路数でも勝率でもありません。

全12枚を消費すると、中心部分群 {±1} による商群 Q8/{±1} ではi・j・kがそれぞれ4回現れるため積は単位元です。よってQ8での最終積は必ず±1になり、その手で勝敗が決まります。引き分けの防御的な分岐は実装・テストしていますが、標準初期状態から到達しません。

## テストとバランス検証

Node.js 20以降（依存パッケージのインストール不要）で実行できます。ブラウザで遊ぶだけならNode.jsは不要です。

```sh
npm test
npm run analyze
```

`npm test` は次を検証します。

- Q8の閉性64通り、結合律512通り、左右単位元、左右逆元、定義関係、非可換性、符号、不正入力。
- 独立した勝敗表に対する全36組の照合、両者の勝敗整合性。
- Deck：相手の全720順列でカード消費・6ラウンド終局・勝敗・再使用禁止・状態の不変性。
- Chain：全初手・両座席での後手必勝、−1による敗北、再使用禁止、終了後操作拒否、引き分け分岐。
- Chainの全到達状態に対し、ルール関数だけから求めた独立minimaxとCPU評価・選択を照合。
- CPUの合法手、乱数注入、戦績保存・破損データ・保存拒否時の動作。

`npm run analyze` は到達状態を列挙し、固定seed `20261211` で各CPU組み合わせ1,000対戦、計8,000対戦を実行します。ランダム対戦の結果は参考値であり、公平性の証明ではありません。

| Chain 先手 / 後手 | 先手勝ち | 後手勝ち | 引き分け |
|---|---:|---:|---:|
| ランダム / ランダム | 482 | 518 | 0 |
| 先読み / ランダム | 847 | 153 | 0 |
| ランダム / 先読み | 0 | 1,000 | 0 |
| 先読み / 先読み | 0 | 1,000 | 0 |

## 構成

```text
index.html / .nojekyll      静的配信の入口
styles.css                 レスポンシブ表示・色・フォーカス
js/q8.js                   群の要素、積、逆元、表記
js/rules.js                純粋なゲーム状態遷移・合法手・終局
js/strategies.js           乱数注入可能なCPU戦略
js/ui.js                   DOM・操作・CPU手番のタイマー
js/i18n.js                 日本語 / 英語の文言
js/storage.js              戦績保存・データ検証
tests/engine.test.js       Node標準テストランナー
scripts/analyze.js         DOM不要の大量対戦・全探索
```

Q8を±1〜±4の整数で表します。群演算・ゲーム状態・CPUはDOMとLocalStorageに依存しません。他の有限群へ拡張する際は要素表現・積・カード集合・勝敗ルールを差し替える必要があります。汎用群フレームワークにはしていません。

## 戦績とプライバシー

戦績はこのブラウザのLocalStorage（キー `quaternion-playground.v1`）だけに保存します。RPSはラウンド、DeckとChainは完了した対戦を集計。対戦途中の状態・履歴・言語設定は保存しません。戦績はCPU強度や先後を区別しません。「戦績を消去」で全3ゲームの記録を消せます。保存が拒否されてもメモリ上でプレイを継続できます。

アプリはAPIキー、アカウント、解析・広告トラッキング、外部ネットワーク呼び出しを使用しません。秘密情報をソースに埋め込まないでください。`.env` 等はGit対象外にしています。

公開前には、作業ファイルだけでなく既存のGit履歴・コミットの作者/コミッター情報も確認してください。GitHubのメール非公開設定とnoreplyのコミットメールを使用し、個人メールを含む履歴を公開しないでください。これは今後のコミット設定だけでは過去の履歴から削除されません。必要なら履歴の扱いを決めてから公開してください。

## GitHub Pagesへの公開

1. `npm test` を実行し、変更差分・追加ファイル・コミットメタデータに個人情報や秘密情報がないことを確認します。
2. リポジトリの `main` ブランチへコミット・pushします。
3. GitHubのリポジトリ設定で **Pages → Build and deployment → Deploy from a branch** を選択します。
4. ブランチを `main`、フォルダを `/ (root)` に設定して保存します。
5. GitHubが表示する公開URLを開きます。このリポジトリ名ならサブパスは `/quaternion-playground/` です。

ルートに `index.html` と `.nojekyll` を配置し、CSS・スクリプト・favicon・モジュールimportはすべて相対パスにしています。ドメイン直下とサブディレクトリのどちらでも配信できます。ビルド・npm install・カスタムドメイン設定は不要です。公開設定そのものはこの実装では変更していません。設定の詳細は[GitHub公式の公開元設定ガイド](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)を参照してください。

## v0.1.0の制約

- Chainは後手必勝の実験ルール。公平な対戦ルールへの変更は別バージョンで検討します。
- Deckの先読みは2ラウンドの純粋maximin。混合戦略の均衡計算は未実装です。
- 単一端末・CPU対戦のみ。対人ネットワーク機能はありません。
- 戦績は端末・ブラウザごと。複数タブ間の同期・進行中対戦の復元はありません。
- GitHub Pagesの実公開、Safari / Firefox・実機の全組み合わせ検証は公開前の確認対象です。

## English quick start

Run `python -m http.server 8000 --bind 127.0.0.1`, then open the local HTTP URL and select **English**. No build or dependencies are required for the game. `npm test` runs the engine/rule tests; `npm run analyze` runs exact Chain analysis and seeded simulations.

RPS multiplies your card by the CPU card: positive imaginary units win, negative imaginary units lose, ±1 draws. Deck uses the same rule for six rounds without replacement; most wins decides the match. Chain alternates right multiplication of a shared state starting at +1: reaching +1 wins, reaching −1 loses. **Chain is experimental and the second player has a forced win by playing the inverse of the opening card.**

For GitHub Pages, publish the `main` branch’s root folder. All resources use relative paths. Review both source files and existing commit metadata for private information before publishing.

### 操作フィードバック

カードのホバーはマウスのみ、押下はマウス・タップ・キーボードに対応。動くのはカード内部の表示で、ボタンのクリック領域は固定です。結果の淡い色・文字と最新履歴は200〜240msで表示され、Chainの「前の状態 → カード → 新状態」は合計240msで順に強調します。演出は実際の着手時だけ再生し、入力待ちやゲーム状態の更新を遅延させません。言語変更・再戦では再生しません。OSの「動きを減らす」設定ではアニメーションとカード移動を無効にします。外部ライブラリ・動画は使用していません。
