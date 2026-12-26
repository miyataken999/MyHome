# 🧩 案件 × Extension 機能 逆引き一覧（v4.5.8 対応）

> **「機能名」からではなく「案件・お悩み」から選ぶと、使う機能がひと目でわかる！**
> この一覧は `docs/case_feature_matrix.csv` と連動しており、Extension 内の DuckDB やスプレッドシート（GSS）へそのまま読み込んで SQL 検索できます。

## 📋 案件別「この機能で解決！」マップ

| 案件ID | こんな案件・お悩み | 使う Extension 機能（チェック済） | 代表コマンド | 解決イメージ |
| :--- | :--- | :--- | :--- | :--- |
| `CASE-001` | **毎日のWeb画面・メール・スプシ間のコピペ転記**<br><sub>別タブを行き来して毎日同じ項目を手入力しておりミスや時間がかかる</sub> | ✍️入力スキャン / 🎬Mermaid RPA / ⌨️Tab/Enter操作 / 📊GSS/📄Docs出力 / 📸Drive保存/🔄自律 / 🛡️EQ/BPMS | `/自律 Tab, Tab, Enter | /gss` | 入力欄スキャン＋Mermaid RPAで自動入力。要素が取れない画面はTab/Enter連続操作で突破し、結果をGSSへ記録。 |
| `CASE-002` | **前任者が作った中身不明の野良GAS・スプシ整理**<br><sub>どのGASが何をしているか分からず改修や引き継ぎが怖い</sub> | 🦆DuckDB SQL / ⚡GAS API / 📊GSS/📄Docs出力 / 🛡️EQ/BPMS | `/mcp書出 | SELECT * FROM gas_functions_catalog` | GAS APIでプロジェクトを一括スキャンしDuckDBへ辞書化。SQLで重複や危険箇所を洗い出しDocs/GSSへ出力。 |
| `CASE-003` | **表記ゆれCSVや大容量シートの0円集計・クレンジング**<br><sub>Excelが重い・関数が壊れる・サーバー費用はかけられない</sub> | 🦆DuckDB SQL / 📊GSS/📄Docs出力 | `SELECT * FROM ... | /gss` | ブラウザ内DuckDB-Wasmで0.05秒SQL集計＆型整形。綺麗になった結果だけGSSやCSVへ戻す。 |
| `CASE-004` | **既存画面を壊さずに専用Webポータル・フォームを即公開**<br><sub>Google SitesにAPIがなく自動化できない・サーバー構築が面倒</sub> | ⚡GAS API / 🌐サイト作成 / 🛡️EQ/BPMS | `/サイト作成 | /canvas` | ボタン1つで新規GAS(doGet+index.html)を作成し、Google Sites埋め込み可能なWeb画面を即立ち上げ。 |
| `CASE-005` | **操作しながら解説スライド・手順書・紹介動画(Vids)を同時作成**<br><sub>マニュアル作成・スライド作り・動画編集に毎回何時間もかかる</sub> | 📊GSS/📄Docs出力 / 🖥️WebRTC/🎞️Vids / 📸Drive保存/🔄自律 | `/webrtc | /スライド追加 | /シナリオ生成 | /vids` | WebRTC共有で操作画面を自動撮影→スライド自動追加→AIで説明セリフ生成→Google Vidsへそのまま台本投入。 |
| `CASE-006` | **人によって使いたい媒体（GSS / Docs / Slides / GChat）が違う案件**<br><sub>出力先がチームや取引先ごとにバラバラで都度作り直しになる</sub> | ⚡GAS API / 📊GSS/📄Docs出力 / 🌐サイト作成 / 🛡️EQ/BPMS | `/gss | /docs | /スライド追加 | /サイト作成` | 拡張機能の共通出力ルーターから、相手が普段使っている媒体ボタン（GSS/Docs/Slides/GASサイト）を選ぶだけで納品。 |
| `CASE-007` | **丸投げ・危険操作の事前防止とワークフロー自動リトライ**<br><sub>不誠実な依頼や本番破壊操作を防ぎつつ、完了するまで自動で回したい</sub> | ✍️入力スキャン / 🎬Mermaid RPA / ⌨️Tab/Enter操作 / 📸Drive保存/🔄自律 / 🛡️EQ/BPMS | `/キャプチャ保存 | /自律` | EQゲートで不誠実/危険操作を検知・停止。作業実行ごとにDriveへスクショ保存し、SupabaseのOK判定が来るまで自律リトライ。 |

---

## 🔍 チャット / SQL での活用方法

1. `docs/case_feature_matrix.csv` を Extension の **📄 CSV読込（DuckDB）** または **Googleスプレッドシート** に読み込みます。
2. チャットで案件を相談されたとき、`docs/case_feature_queries.sql` のクエリを実行すると、**既存機能の組み合わせで解けるか**が一発で分かります。
3. もし `0件`（既存機能にない新しい案件）なら、**GitHub Issue の「✨ 改善提案 / 🧩 案件チェック」** から新しい機能・プラグインを一緒に考えます！
