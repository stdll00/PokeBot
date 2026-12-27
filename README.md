# PokeBot

Pokémon Showdown の対戦エンジンを使い、4匹選出のダブルで味方を攻撃したり、交代や特性を組み合わせたりする戦術を調べる。チャンピオンズ M-D と SV レギュレーションH を別々に検証する。

[日本語で検索できる対戦帳](research/guide/README.md)　4匹の型、勝率差、手順ごとの差を確認できる。大爆発・滅びの歌・味方攻撃の配点も変更できる。

## 研究ノート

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
