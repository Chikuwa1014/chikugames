# ちくわゲームズ

ブラウザですぐ遊べる、ちいさなゲームのあつまりです。Cloudflare Workers（`chikuwa-games`）の静的配信で公開しています。静的ファイルは assets が返し、assets に無いパス（いまはマルチプレイの仲介 `/roulette/ws`・`/battle-othello/ws`・`/hayaoshi-chikupon/ws`・`/horimogu/ws` とデバッグログの受け口 `/shop-sim/debug`・`/battle-othello/debug`・`/horimogu/debug`）を `worker/index.js` が受けます（Durable Objects `MultiRoom`）。`main` に push すると自動でデプロイされます。

| パス | 内容 |
|---|---|
| `/` | トップページ「おでん横丁」（ゲーム 1 本＝屋台 1 軒。上半分が横丁の絵、下半分が一覧）`index.html` |
| `/shop-sim/` | ちいさなお店（商品販売シミュレーター） |
| `/stage-kobo/` | つくれ！おでん横丁（ちくわくんの2Dアクションステージメーカー。旧名：ステージ工房） |
| `/roulette/` | まわせ！ちくわルーレット（ひとり：すごろくRPG／みんな：最大8人の決めごとルーレット） |
| `/battle-othello/` | バトルオセロ（2台で通信対戦するオセロ） |
| `/hayaoshi-chikupon/` | 早押し！ちくぽん！（ひとり：反応速度／みんな：最大8台の早押し） |
| `/horimogu/` | ほりほりもぐもぐ（お豆腐を掘り進む3Dバトル。ひとり：ボス5体を全滅／みんな：最大8台） |
| `/ugokase-chikuwa/` | うごかせ！ちくわくん（指示ピースを組んでちくわ君ロボに製品を運ばせる、パズル×プログラミング） |
| `/gomibako-shooter/` | スタイリッシュゴミ箱シューター（スケボーで爆走しながらゴミをゴミ箱へシュート。STAGE 100 と FREE。three.js で立体） |
| `/nukadoko/` | ぬか床そだて（ぬか床をかき混ぜて育て、100 種の食べ物を漬けて売る。フリーと 3〜365 日チャレンジ） |
| `/chikunator/` | チクネーター（思い浮かべた食べ物を、ちくわくんが質問で当てる推理ゲーム。食べ物 611 種類・質問 85 問。負けたら答えを覚える） |
| `/kenkyujo/` | サイレント夜（3D脱出ホラー。研究施設の地下から逃げて隠れて脱出。がたす／雲紅亭珍光の 2 モードとマルチエンディング。Babylon.js） |
| `/holy-ride/` | サイレント・ダウンヒル（サイレント夜の続きの 3D スノーボード。4 コースと終わらないフリーライド。Babylon.js） |

## 開発のルール

すべてのゲームに共通の約束ごと（置き場所・バージョン・SNS共有・保存・通信対戦・テスト）は、号口（`Chikuwa1014/chikugames`）の `CLAUDE.md`にまとめています。

## ゲームを一覧に追加する

ゲームのフォルダに `card.js`（カードの中身とサムネイル）を作り、`index.html` の「ゲームの一覧」に `<script src>` を1行足します。カードに `stall: { lantern, noren, owner, name }` を書くと屋台の見た目を決められます（無ければ題名から自動）。トップを変えたら `node dev/check-cards.cjs` で確かめます。バージョンを上げたときは、そのゲームの `card.js` の `version` と `updated` を更新します。

ベータ版として公開するゲームは `card.js` に `beta: true` を書くと、トップページの「Beta」欄に並びます（版数は `β0.1.0` のように `β` 付き）。号口にするときは `beta: true` を消し、`β` を外して版数を `1.0.0` にします。

`README.md`・`CLAUDE.md` などは `.assetsignore` で公開対象から外しています。
