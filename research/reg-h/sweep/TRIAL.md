# 調整後の30案を別の相手で試す

[調整成績](LAB.md) ｜ [固定した30案と主方針](finalists.csv) ｜ [対戦コード](trial.cjs) ｜ [相手の説明](FIELD.md)

相手を入れ替える前に、調整段階で選んだ L・D の方針を固定した。選抜は minFocus の上位、未掲載の組、味方への複数回攻撃、爆発、いかりのつぼなどの違いを見て手作業で行った。ニューラ＋グレンアルマは通常戦向けの代替案に勝てなかった比較例。30案中に同じ先発の控え違いもある。結果を見て採用する方針を入れ替えない。

- final は生成元の異なる96組ずつ、計192組の相手に、1組あたり通常対応4戦と警戒対応4戦を交互に実行。1方針1,536戦。シード系列6。
- hard は手で選んだ24組に警戒対応のみ各16戦、1方針384戦。苦手な対面を調べる別枠。相手の一覧をあらかじめ把握しているため、最終評価に混ぜない。シード系列7。
- 計151方針。どの案でも plain、standard、選択した主方針を比較する。テラスは plain と主方針で共通、standard は型に合わせる。主な指標は2つの対照に対する勝率差、連携時の勝率、[連携重視点](LAB.md#ロマン点の比較)。
- D では noGift に加えて、きょうせいなしでスカーフをおんみつマントにした unlocked を調べる。技固定の影響を切り分ける手がかりにする。素早さやねこだまし耐性も変わる。ヤレユータンではさいはいの有無も比較。noGift と unlocked は主方針に合わせてさいはいの指示の有無を揃える。
- カラミンゴには、主方針のままきもったまにする scrappy、2ターン目に条件を満たしたら交代する early を追加。手動交代は先発右の攻撃または素早さが2段階以上で、HPが15%を超えているときに行う。
- 初手と次のターンで繰り返せる連携では、通常の open と逆の方針 single または repeat を追加し、見送りを行わない条件で回数を比べる。single や once でも技固定などで2回目が出る場合がある。

```bash
cd research/reg-h
node sweep/trial.cjs plans
node sweep/trial.cjs paste L023
node sweep/trial.cjs paste D002 standard
node sweep/trial.cjs final /tmp/study/final
node sweep/trial.cjs hard /tmp/study/hard
node sweep/trial.cjs final /tmp/study/final 0 1 L023 F2409-01 open 1
```

分割する場合は出力先の後に0始まりの番号と総分割数を指定する。試合ログの最後の番号は1始まり。
