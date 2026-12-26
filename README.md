# PokeBot

Pokémon Showdown の対戦エンジンを使い、4匹選出のダブルで味方を攻撃したり、交代や特性を組み合わせたりする戦術を調べる。現在の対象はSVレギュレーションH。

## 研究ノート

- [同居率が載っていない組を含めた対戦探索](research/reg-h/sweep/README.md)　未対戦の317組に対し、4匹選出を固定して通常時・連携時の勝率差とロマン点を調べる。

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
