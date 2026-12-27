# 別の相手による確認と妨害への耐性

[設計と相手の方針](challenge.cjs) ｜ [通常の相手160組](fresh.csv) ｜ [確認試験の実行](confirm.cjs) ｜ [指標](METHOD.md)

## 条件

- fresh は10月と11月の統計で80組ずつ作る。型は11月の候補72種から、その月にも使用の記録があるものを使用。予備、調整、動画9案の確認、下記の妨害用の相手と4種が重ならないようにした。先発と控えを入れ替えただけの4匹も除外した。
- counter は36組の手組み。くろいきり、クリアスモッグ、てんねん、しめりけ、ワイドガード、ねこだまし、ちょうはつ、素早さ操作、ゴースト交代など。相性が悪い場合に何が起きるかを調べる。登場率に合わせた集計には混ぜない。
- どちらも1組8戦。奇数回は従来の通常対応、偶数回は警戒対応を強化。相手が先発の技や持ち物から狙いを予測する。例えば、オニゴーリのせいしんりょくはメガシンカで消えると見込んでねこだましの対象にする。だいばくはつにはゴーストの控えを出したり、まもるを選ぶこともある。選んだコマンドを読んでから対応を変えることはない。
- 対策に人為的な偏りがある。相手は既知の型を参照し、状態変化や攻撃威力の予測は概算。1対面の繰り返しで確信度を誇張しないため、差の再抽出では8戦をひとまとめにする。

## X　爆発を使った毒寿司

[探索用の選出・手順](sushi.cjs) ｜ [確認用に固定した2案の方針](sushi-confirm.csv)

1. 先発はメガオニゴーリとどくどくだま持ちシャリタツ。こらえるとだいばくはつを合わせる。ワイドガードで相手が無傷でも味方にはダメージが入る。ねこだましやしめりけで爆発自体が止まると、狙い通りにならない。
2. オニゴーリが退場した枠へヘイラッシャを出す。しれいとうで攻撃・防御・特攻・特防・素早さが各＋2。合体中のシャリタツに毒ダメージが入り、残りHPが少なければそのターンの終わりに倒れる。
3. カラミンゴを出す。きょうえんはその時点での味方の能力変化を引き継ぐ。くろいきりやいかく、先にヘイラッシャが倒されることにも注意。

予備は爆発役17型、シンプルビーム役5型にヘイラッシャ3型を組み合わせた66案。ミストバーストは別の技であり、だいばくはつの加点はしない。X001 と X002 は同じメガオニゴーリ。前者はヘイラッシャのHP、後者は素早さを優先した。確認用の主方針は stack に固定。active は合体、爆発型の chain は合体・味方への攻撃・毒退場、recipe はそこから正の能力をコピーするまで。blast はだいばくはつで相手にも直接ダメージを与えた場合のみ。

| 対照 | stack から変える部分 |
|---|---|
| plain | 同じ先発で爆発とこらえるを指示しない |
| direct | 同じ4匹で最初からシャリタツとヘイラッシャを並べる |
| standard | 最初から合体させ、どくどくだまをきあいのタスキに変更 |
| rear | standard に加え、後発の爆発役も味方がまもる等を使える場合に爆発を狙う |
| block | 爆発にこらえるの代わりにまもるを合わせ、毒退場を遅らせる |
| noEndure | 爆発時にシャリタツも攻撃する |
| noPoison | 爆発とこらえるを使うがタスキに変更 |
| scrappy | カラミンゴの特性をきもったまに変更 |
| hold | メガシンカせずせいしんりょくを残してだいばくはつ |
| evade | 相手の場にねこだましを覚えたポケモンがいる場合だけメガシンカを保留 |

チャンピオンズ8〜11月の同居率には寿司3匹の記録がない。SVの過去の統計ではオニゴーリがいる側から見てカラミンゴとヘイラッシャが一緒に採用されることが多い。2024年9月はそれぞれ91.67%、89.37%、10月は82.46%、73.20%（[参照した月と取得方法](../reg-h/sweep/HISTORY.md)）。別ルールでの通常オニゴーリの値なので、メガ型の採用率や実際の技手順までは分からない。未知の連携とはみなさない。

## 再現

```bash
node challenge.cjs
node sushi.cjs check
node sushi.cjs play X004 stack S001 1
RESUME=1 node sushi.cjs screen /tmp/sushi
node sushi.cjs report screen /tmp/sushi /tmp/sushi-results
node confirm.cjs sushi-confirm.csv check
node confirm.cjs sushi-confirm.csv paste X001 stack
node confirm.cjs sushi-confirm.csv play X001 stack K018 1
for phase in fresh counter
do
  RESUME=1 node confirm.cjs sushi-confirm.csv "$phase" "/tmp/sushi-$phase"
  node confirm.cjs sushi-confirm.csv report "$phase" "/tmp/sushi-$phase" "/tmp/result-$phase"
done
# 取得済みの統計から相手の表を再生成
node challenge.cjs /tmp/champ-stats /tmp/fresh.csv
```

## C・H・X の8案を再試行する

[固定した主方針・比較](transfer-confirm.csv) ｜ [予備戦](SEARCH.md) ｜ [妨害36組の主結果](transfer-stress.csv) ｜ [全方針](transfer-stress-modes.csv) ｜ [手順別](transfer-stress-pairs.csv)

- replicate は fresh と同じ160組で系列22、stress は counter と同じ36組で系列23。いずれも各4戦（通常2・警戒2）。前の X001・X002 の比較と同じ相手を使うので、シリーズ間での独立した追試とは扱わない。8案56方針で35,840戦と8,064戦。8案を選んだ予備戦とは相手を分けた。
- cash は味方の保険を起動し、2ターン目に受け手が場に残って攻撃と特攻の段階の合計が正ならカラミンゴに交代を試みる。hit は交代を急がない。cashScrappy は cash と同じ交代で、特性をきもったまにする。これで交代した場合のきょうえんの有無と、交代を急ぐ価値を別に測れる。
- noGift は味方の攻撃は残してきょうせいを外し、unlocked ではさらに起動役の道具をたべのこしに替える。スカーフによる技固定と素早さも変わる。blast はダストダスの初手にだいばくはつ、instruct はヤレユータンで次ターンにさいはいを狙う。H019 の cover は、相手にワイドガードや水無効の特性があるとき初手なみのりを控える。

### 妨害を多くした場合

144戦ずつ、未決着0。H104 ヤレユータン＋グレンアルマのじならしは49勝で両対照の高い方に +9.03ポイント。X025 フォレトスの毒寿司は66勝で +4.86、きょうえんをきもったまに替えた同じ動きに対して +14.58（95%区間 +5.56〜+24.31）。相手の対応が警戒の72戦に限ると、両対照の高い方に −1.39 だった。

H041 フラエッテ＋バンギラスはスカーフを渡す hit が unlocked に +10.42。交代を急ぐ cash が hit に −5.56、cashScrappy に対しては差がなかった。H136 ヤレユータン＋ダストダスは cash が hit に −2.78、blast が hit に −21.53。スカーフを渡すところまでで相手を倒せる場合、他の手を試す価値は小さくなりうる。

```bash
cd research/champions
node confirm.cjs transfer-confirm.csv check
node confirm.cjs transfer-confirm.csv paste H136 cash
node confirm.cjs transfer-confirm.csv play H136 cash O026 2 replicate
node confirm.cjs transfer-confirm.csv play H136 cashScrappy O026 2 replicate
for phase in replicate stress
do
  RESUME=1 node confirm.cjs transfer-confirm.csv "$phase" "/tmp/transfer-$phase"
  node confirm.cjs transfer-confirm.csv report "$phase" "/tmp/transfer-$phase" "/tmp/result-$phase"
done
```

実例は O026 の2戦目。相手のジャラランガとニョロトノが両方まもる。じしんでダストダスのくだけるよろいと弱点保険を起動し、きょうせいでスカーフを渡す。2ターン目にカラミンゴが攻撃・特攻・素早さ各＋2、防御−1をコピーし、しろいハーブで防御を戻す。ダストダスが倒れた後にカラミンゴがインファイトでキラフロルとニョロトノを倒して勝利。同じ相手・シードでカラミンゴをきもったまにした場合は敗戦。
