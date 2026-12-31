# PokeBot

[![Test](https://github.com/stdll00/PokeBot/actions/workflows/test.yml/badge.svg)](https://github.com/stdll00/PokeBot/actions/workflows/test.yml) [![上級AI 勝率](https://img.shields.io/endpoint?url=https%3A%2F%2Fstdll00.github.io%2FPokeBot%2Fbadges%2Fexpert.json)](research/reg-h/arena/EXPERT.md) [![標準AI 勝率](https://img.shields.io/endpoint?url=https%3A%2F%2Fstdll00.github.io%2FPokeBot%2Fbadges%2Fnormal.json)](research/reg-h/arena/EXPERT.md)

Pokémon Showdown の対戦エンジンを使い、4匹選出のダブルで味方を攻撃したり、交代や特性を組み合わせたりする戦術を調べる。チャンピオンズ M-D と SV レギュレーションH を別々に検証する。

[日本語で検索できる対戦帳](research/guide/README.md)　4匹の型、勝率差、手順ごとの差を確認できる。大爆発・滅びの歌・味方攻撃の配点も変更できる。

## ダブルバトルを遊ぶ

**[ブラウザーで対戦する](https://stdll00.github.io/PokeBot/)**　｜　**[オフライン版をダウンロード](https://raw.githubusercontent.com/stdll00/PokeBot/master/PokeBot.zip)**　ZIP を展開し、`PokeBot.html` をブラウザーで開く。インストールや通信は不要。SV レギュレーションH、Lv.50、4匹選出。研究用31チームと対戦相手24チームを用意した。

| モード | 操作 |
| --- | --- |
| 片側手動 | 初期設定は上級AIの雨パーティに挑戦。対戦設定で手前と奥のどちらを操作するか選べる。 |
| 両側手動 | 1台で交互に操作。相手に渡す前に入力した行動が隠れる。 |
| 全自動 | AI同士の対戦を観戦。一時停止、1手送り、速度変更ができる。 |

**[たんじゅん毒寿司を自分で操作](https://stdll00.github.io/PokeBot/?team=SB02&opponent=swift&ai=combo)** ｜ **[連携→上級と上級の対戦を見る](https://stdll00.github.io/PokeBot/?team=SB02&opponent=swift&ai=combo&mode=auto)**

「AI提案」を押すと、上位の行動を倒せる回数や受けるダメージの見込みつきで並べ、自分が選んだ行動とも比べる。押した案は選択に入るだけで、確定までは変えられる。[提案の作り方と読み方](research/reg-h/arena/ADVICE.md)

技の下の数字はこのターンのダメージの目安。「対戦設定」でCPUの強さを選べる。「連携→上級」は初手の定型連携を優先し、以降は上級AIが判断する。SB02・SB04は2ターン目まで連携を優先する。先発を入れ替えた場合と定型連携がないチームは初手から上級。リンクの `ai=combo` はP1のCPUに適用し、P2のCPUは上級のまま。手動のAI提案は、どのリンクでも研究チームの初手に定型の連携を先頭に出す。全自動から始める場合は `mode=auto` も付ける。

[バルジーナ＋ノココッチ](https://stdll00.github.io/PokeBot/?team=K001) と [アブリボン＋グレンアルマ](https://stdll00.github.io/PokeBot/?team=K013) は選出済みの状態で開ける。受け手をエスパーテラスにして味方に「とんぼがえり」。交代先はカラミンゴ。

初期チームの初手はヒスイニューラの「なげつける」で味方のクエスパトラを選ぶ。続いてクエスパトラの「テラスタル」をオンにし、「アシストパワー」の対象を決めて「行動を確定」。連続爆発を試すなら「対戦設定」で「連続爆発と蘇生」を選ぶ。英語の Showdown 形式で4〜6匹を読み込める。矢印で先発2匹と控え2匹を先頭に並べる。

対戦画面のポケモンの画像は [PokéAPI の画像リポジトリ](https://github.com/PokeAPI/sprites)から読み込む。読み込めない場合やオフラインでは、タイプのアイコンと名前で表示する。ポケモン名と画像番号の対応は `research/reg-h/arena/sprites.cjs` で作る。モードは対戦中でも切り替えられる。確定前の指示は切り替え時にリセットされる。ログは保存ボタンから書き出せる。設定・編成・対戦はブラウザーに保存され、再読み込みしても続きから再開する。「対戦設定」の「共有リンクをコピー」で、自作チームや並び順を含めて同じ対戦を開くリンクを作れる。

上級AIは両チームの型と現在の盤面から相手の手を予測し、最大11通りの行動を別の乱数で1ターン先まで試す。人間が入力した指示は参照しない。固定した120組の対戦で、標準AIが操作する研究チームに対して、対戦相手側の標準AIは79勝、上級AIは108勝。特定の組み合わせでの比較で、対人戦の勝率は未測定。

<details>
<summary>GitHub Pages での公開と再ビルド</summary>

[GitHub Actions](https://github.com/stdll00/PokeBot/actions/workflows/pages.yml) が `master` の [docs](docs) または公開ワークフローに変更が入ると配信する。手動で再公開する場合も同じワークフローで `master` を選ぶ。ローカルでサイトを確認する場合はリポジトリ直下で `python -m http.server 8000 --bind 127.0.0.1 --directory docs` を起動し、`http://127.0.0.1:8000/` を開く。

開発用には Node.js と ZIP 作成用の `zip` コマンドを用意する。UIやチームを変更したらオフライン版も更新する。`npm run arena` はチャンピオンズ側のチーム定義も読むため、`research/champions` の依存も入れる。

```sh
cd research/reg-h
npm ci
npm ci --prefix ../champions
npm run arena
npm run offline
npm test
node arena/bench.cjs 120 normal
node arena/bench.cjs 120 expert
```

[Test ワークフロー](https://github.com/stdll00/PokeBot/actions/workflows/test.yml)が push と PR ごとに、全テスト、サイト・オフライン版・対戦帳の再ビルドを実行し、生成物がコミット済みのものと一致するかを確認する。ビルド済みの `docs/` はブラウザーと同じ読み込み方で全チームを動かし、全自動の対戦を最後まで進めて確かめる。

AIの強さは `npm run strength` で測る。上の固定120組で、研究チーム（標準AI）に対する対戦相手側の勝ち数を標準AIと上級AIで数え、`docs/badges` にバッジ用のファイルを書く。乱数は固定なので、AI・チーム・シミュレーターを変えない限り結果は変わらない。上級AIが90勝を下回るか、標準AIとの差が10勝未満になると CI が失敗する。AIを変えたら `npm run strength` を実行して結果もコミットする。バッジは GitHub Pages の公開後に更新される。

上級AIはこの物差しではほぼ上限なので、改良の効果は `npm run versus` で測る。`docs/game.js` の現在のAIと、`research/reg-h/arena/baseline/game.js` に固定した基準AIが、対戦相手24構築の組で戦う。同じチーム・席・乱数で、どちらのAIがどちらを操作するかだけを入れ替えて2戦するため、同じAI同士なら必ず50%になる。勝率と95%区間、1手あたりの思考時間を表示する。CI は `docs/game.js` が基準と違うときに192組384戦を実行し、明らかに弱くなった場合に失敗する。改良を基準として採用するときは `docs/game.js` を基準のファイルにコピーする。`--tuning` で探索の設定を変えた案も測れる。[先読みを深くした6案の結果](research/reg-h/arena/LOOKAHEAD.md)

</details>

## 上級AIに4割勝てる連携

相手を上級AIに固定し、こちらは初手の連携を優先してから上級AIに任せた。固定24構築には各4戦、公開ログ由来の別の100組には各1戦。どちらもボット対戦。

| 構築 | 固定24構築 | 公開ログ由来100組 |
|---|---:|---:|
| [たんじゅん毒寿司＋きょうえん](https://stdll00.github.io/PokeBot/?team=SB02&opponent=swift&ai=combo) | 51/96勝 | 60/100勝 |
| [ゴルダック＋カメックス](https://stdll00.github.io/PokeBot/?team=SB06&opponent=rain&ai=combo) | 52/96勝 | 69/100勝 |

毒寿司できょうえんをきもったまに替えると固定24構築に31勝、別の100組に44勝。[全2,864戦の結果、標準AIとの比較、苦手な相手](research/reg-h/arena/EXPERT.md)

## 上級AIが見落とすトリックルーム

**[イエッサン♀＋ガチグマで試す](https://stdll00.github.io/PokeBot/?team=TR01&opponent=swift&ai=combo)**。初手はイエッサン♀がトリックルーム、ガチグマは攻撃かまもる。これを決めるだけで、上級AI相手の未使用400組に288勝（72%）。同じ4匹を上級AIに任せると203勝。連携を使う構築では一番強く、連携なしで強い雨構築（279勝）と同じくらい。追い風や高速アタッカーに強く、ドドゲザンやサーフゴーは苦手。[動かし方、苦手な相手、うまくいかなかった73案](research/reg-h/arena/ROOM.md)

## からをやぶるを隣で生かす

**[ヤレユータンでじこあんじ](https://stdll00.github.io/PokeBot/?team=RL02&opponent=double)**。カメックスがしろいハーブを消費すると、きょうせいでオボンのみを渡せる。ヤレユータンは上昇を写してアシストパワー。追加の500組に323勝。じこあんじの指示を外すと304勝で、差は+3.8ポイント（95%区間 +0.6〜+7.0）。

**[ランクルスで初手から攻撃](https://stdll00.github.io/PokeBot/?team=RL11&opponent=double)**。同じ500組に349勝。こちらは[じこあんじを使う型](https://stdll00.github.io/PokeBot/?team=RL09&opponent=double)が330勝だった。いずれも標準AI相手。上級AIの24構築にはヤレユータンのコピー型が7勝、ランクルスの初手攻撃型が6勝。

**[さいはいで2回積んでカラミンゴへ](https://stdll00.github.io/PokeBot/?team=RL03&opponent=double)**。500戦で308勝。きょうえんをきもったまに替えると273勝。[74案の探索結果・4匹の型・前回との比較](research/reg-h/arena/RELAY.md)

## 味方を攻撃せずに能力をコピーする

**[ゴルダック＋シャリタツで雨に挑む](https://stdll00.github.io/PokeBot/?team=SB02&opponent=swift)**。初手は「まもる」＋「こらえる」。次にシャリタツをヘイラッシャに交代し、その枠へシンプルビーム。シャリタツを戻して合体し、もうどくで退場したらカラミンゴが5能力各＋4をコピーする。再検証では300戦170勝。ビームを省くと141勝、きょうえんをきもったまに替えると155勝だった。

**[ゴルダック＋カメックスで試す](https://stdll00.github.io/PokeBot/?team=SB06&opponent=swift)**。シンプルビームとからをやぶるで攻撃・特攻・素早さ各＋4を狙う。[6構築の手順と対戦結果](research/reg-h/arena/STACK.md)

## 勝率で選ぶ4匹

**[ペリッパー＋イダイトウ♂、控えブリジュラス＋ガオガエンでトリックルームに挑戦](https://stdll00.github.io/PokeBot/?team=swift&opponent=room)**。標準AI同士の24構築総当たりで130勝54敗。使用統計から組んだ別の200組には[イエッサン♀＋グレンアルマ](https://stdll00.github.io/PokeBot/?team=psychic&opponent=swift)が326勝74敗で首位だった。[全24構築の成績・初手の候補・上級AI同士の相性](research/reg-h/arena/LEAGUE.md)

[対人戦とどこまで似ているか](research/reg-h/arena/PVP.md)　Showdownの公開ログ13,504戦と比較。使用率上位10種中9種が合成200組でも上位に入った。初手の交代は公開ログ16.2%、標準AI 0%、上級AI 18.2%。先発ペア、技構成、テラスの使い方も確認できる。

## まず試す4匹

**[バルジーナ＋ノココッチ、タスキのカラミンゴとスカーフのイダイトウ♂で挑戦する](https://stdll00.github.io/PokeBot/?team=K001F)**

初手でノココッチをエスパーテラス。バルジーナが味方にとんぼがえりを当て、びびりと弱点保険で素早さ＋1、攻撃と特攻＋2。交代先のカラミンゴにもそのままコピーする。最後は残った味方の数を見てイダイトウのおはかまいりを選ぶ。控えを変えると160組で120/320勝から174/320勝に伸びた。未使用の200組で再検証すると194/400勝（連携なし154勝、元の型148勝）。同じタスキで4匹目をドドゲザンにした場合も188勝。上級AI相手の別枠では2/24勝だった。[4匹の型](research/reg-h/sweep/K001-bench.txt) ｜ [比較結果](research/reg-h/sweep/PIVOT.md)

**きのみを投げるならヒスイニューラ＋クエスパトラ。** 同居率が5か月とも両方向未掲載。カムラのみを味方に投げ、弱点保険と合わせてアシストパワーを威力120にする。かそくでさらに素早さを上げ、カラミンゴのきょうえんにつなぐ。最後はドドゲザン。[4匹の型](research/reg-h/sweep/J040.txt) ｜ [追加400組での検証と対戦例](research/reg-h/sweep/HANDOFF.md)

先の160組では272/640勝、両対照の高い方から +5.31 ポイントで区間に0を含んだ。新しい400組では409/800勝、+9.13（95%区間 +4.38〜+13.88）。同じ追加試験でゴウカザル＋ルチャブルは +12.13、フリージオ＋ジュカインは +8.88。下の表と対戦帳のランキングは先の確認戦を採用。

**未掲載の組ならジュナイパー＋ノココッチ。** 初手でノココッチをエスパーテラスにして、味方のかげうちでびびりと弱点保険を起動する。威力120のアシストパワーで攻め、控えのカラミンゴが強化を引き継ぐ。最後の1匹はドドゲザン。[4匹の型](research/reg-h/sweep/U029.txt) ｜ [動かし方と対戦例](research/reg-h/sweep/SNEAK.md)

**爆発ならソウブレイズ＋フワライド。** ノーマルテラスにしんくうはを当て、弱点保険を乗せただいばくはつ。強化を省いて即爆発する場合と比べて640戦で117勝増えた。控えはイダイトウ♂とニョロトノ。[4匹の型](research/reg-h/sweep/J001.txt) ｜ [爆発・歌・コピーの比較](research/reg-h/sweep/HANDOFF.md)

対戦帳の確認戦73案（SV 54案、チャンピオンズ19案）で、対照・別方針・妨害重視を含め625,328戦。表は主方針のみ。予備戦と別集計の追加試験はこの戦数に含めない。差は無連携と通常戦向けの型のうち、高い方の勝率との差をポイントで表示。相手と乱数の初期値を揃えたボット対戦で、対人戦の勝率は推定していない。

| 目的 | 案とルール | 先発 | 勝数 | 勝率 | 差 | 点 |
|---|---|---|---:|---:|---:|---:|
| 初手に交代して強化をコピー | [K013・SV](research/reg-h/sweep/PIVOT.md) | アブリボン＋グレンアルマ | 386/800 | 48.25% | +10.13 | 14.37 |
| 5か月未掲載・初手コピー | [K001・SV](research/reg-h/sweep/PIVOT.md) | バルジーナ＋ノココッチ | 300/800 | 37.50% | +13.50 | 13.63 |
| 5か月未掲載・能力コピー | [U029・SV](research/reg-h/sweep/SNEAK.md) | ジュナイパー＋ノココッチ | 723/1,536 | 47.07% | +19.60 | 17.86 |
| 5か月未掲載・異なる仕組み | [U129・SV](research/reg-h/sweep/U129.txt) | アメモース＋ポットデス | 379/768 | 49.35% | +7.42 | 13.01 |
| 同居率最大0.08% | [U135・SV](research/reg-h/sweep/U135.txt) | ムウマージ＋ノココッチ | 372/768 | 48.44% | +23.05 | 19.06 |
| 保険で強化して即爆発 | [J001・SV](research/reg-h/sweep/HANDOFF.md) | ソウブレイズ＋フワライド | 304/640 | 47.50% | +17.97 | 21.52 |
| きのみ投げとじこあんじ | [J008・SV](research/reg-h/sweep/J008.txt) | ユキメノコ＋フワライド | 277/640 | 43.28% | +10.63 | 14.08 |
| 2ターン続けて強化 | [L102・SV](research/reg-h/sweep/TRIAL.md) | バスラオ白＋シャリタツ | 789/1,536 | 51.37% | +15.82 | 13.32 |
| きょうせいでスカーフを渡す | [D002・SV](research/reg-h/sweep/TRIAL.md) | フラージェス＋アシレーヌ | 934/1,536 | 60.81% | +14.91 | 18.05 |
| 蘇生からの爆発と歌 | [B006・SV](research/reg-h/sweep/EXTRA.md) | ダーテング＋ベラカス | 236/768 | 30.73% | +8.46 | 11.01 |
| 弱点を突いて素早さ操作 | [H104・M-D](research/champions/RESULTS.md) | ヤレユータン＋グレンアルマ | 257/640 | 40.16% | +9.53 | 11.73 |
| 爆発と毒退場からきょうえん | [X002・M-D](research/champions/RESULTS.md) | メガオニゴーリ＋シャリタツ | 807/1,280 | 63.05% | +9.69 | 23.71 |

- 対戦帳の主な確認戦73案で、全月で両種が集計されながら同居率は未掲載、かつ両対照との勝率差の95%区間がそれぞれ正だったのは、[K001](research/reg-h/sweep/PIVOT.md)、U029、控え違いの U030、[U129 とミカルゲ＋ノココッチの U186](research/reg-h/sweep/EXTRA.md)。未掲載は採用率0%や初出を保証しない。いずれも妨害を集めた別枠では差が縮む。
- [追加11案の手順別比較](research/reg-h/sweep/EXTRA.md)では、ムウマージで2発目も狙うと23.54点。ロマン点を稼げても、単発との差は +1.43（95%区間 −1.95〜+4.95）。一方、L102 はなみのりをもう一度狙うと +2.47（+0.39〜+4.75）、B006 は蘇生後の2発目を狙うと +3.65（+0.52〜+6.77）。
- 既知の連携に近い X002 は実用性の参考枠。相手の警戒時にメガシンカを急ぐと通常型に対する優位が消えた。[対応別の結果](research/champions/RESULTS.md)を参照。

## 研究ノート

- [味方にとんぼがえりを当て、同じターンにきょうえん](research/reg-h/sweep/PIVOT.md)　新規67組のうち11組が同居率未掲載。カラミンゴが4匹とも倒した対戦の再現手順も記載。

- [きのみと弱点保険、強化直後の爆発](research/reg-h/sweep/HANDOFF.md)　新しい先発59組のうち同居率が5か月とも両方向未掲載なのは32組。
- [2発目に価値があるか](research/reg-h/sweep/RETRY.md)　先発6組で初手の失敗後に再挑戦する場合と、成功後にも味方を攻撃する場合を別々に比較。

- [チャンピオンズで試す7本の連携](research/champions/README.md)　提供されたパデックさんの動画要約を基に、毒寿司、味方を倒してきずなへんげ、いかりのつぼの複製などを検証する。
- [連続爆発・じこあんじ・きょうえんとサポート](research/reg-h/sweep/REFERENCE.md)　SVでベラカスやイエッサン♀を使い、第7世代でもメガクチートのコピーを試す。

- [同居率が載っていない組を含めた対戦探索](research/reg-h/sweep/README.md)　1,177組の1,310戦術を別の相手でも再評価。5か月分の同居率、勝率差、連携が成立した勝ち試合を調べる。
- [型を変えた通常戦との比較](research/reg-h/sweep/LAB.md)　弱点保険からの道具渡しや、なげつけるからの能力コピーを含む261案を比較する。

- [珍しい組み合わせを探す](research/reg-h/oddities/README.md)　だいばくはつから蘇生、ほろびのうた、味方への複数回攻撃。通常攻撃との差と、勝った試合で実際に起きた連携を採点する。
- [Showdown用の6匹](research/reg-h/oddities/six.txt)　ダーテング＋ベラカスとランターン＋ハラバリーを選び分け、ゲンガー＋ジャラランガで締める。
- [再現方法と配点](research/reg-h/oddities/METHOD.md)　対戦ログを1戦だけ表示する方法や、保存済みCSVを再採点する手順。
- [初回の比較研究](research/reg-h/README.md)　イッカネズミでブリジュラス・コノヨザル・グレンアルマを強化する構築。

## 1戦を再現する

Node.js 24とnpmを使用。対戦はローカルで完結する。

```bash
cd research/reg-h
npm ci --ignore-scripts
node oddities/explore.cjs 1 battery powder core
```
