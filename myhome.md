# 🏠 myhome.md（MYHOME 全体構成 ＆ 4点セット・ロードマップガイド）

**MyHomeStudio（マイホーム）** は、重厚なサーバーや維持費に頼らず、スプレッドシート（GSS）・GAS・ブラウザ内 DuckDB-Wasm・Chrome 拡張・Supabase・n8n・noVNC を組み合わせて育てる **自律進化型パーソナル BPMS** です。

---

## 1. 🧱 案件ごとに展開する最小単位：「GSS・GAS・タスク・DuckDB」4点セット

案件ごとにゼロから専用アプリを作らず、必ずこの **4点セット** を最小単位として回します。

1. **タスク（BPMS の 1単位）**
   - 「**1タスク ＝ 1GSS**」の原則で業務境界を明確にする。巨大な業務を一度に作ろうとして破綻するのを防ぐ。
2. **GSS（Google スプレッドシート：玄関と持ち帰り資産）**
   - 人間が学習コストゼロで触れる台帳。ツールが変わってもデータが相手の手元に残る。
   - **標準3シート構成**: `01_受付データ` / `02_AI辞書ルール` / `03_実行ログ`（案件ごとに変えるのは `01_受付データ` の列だけ）。
3. **GAS（薄い中継と裏の自動化）**
   - 子GSSには `onOpen()` メニュー・サイドバー起動・薄い中継だけを置き、共通処理は親ライブラリ（`MyHomeCore`）と `doGet`/`doPost` ゲートウェイに集約する。
4. **DuckDB（ブラウザ内のローカル頭脳）**
   - 「1シート ＝ 1テーブル」としてブラウザ内 DuckDB-Wasm に取り込み、維持費 0円・ミリ秒で SQL 集計・クレンジング・重複排除を行い、綺麗な結果だけを GSS へ戻す。

---

## 2. 🗺️ 全体のつながり（玄関 → 分析 → 中枢 → 実行 → 公開棚）

```text
[ 外回り・玄関 ]  eve (Electron/PC巡回) / extention (Chromeサイドパネル) / AppSheet
      │
      ▼  シートや抽出データをローカルで高速整形
[ ローカル頭脳 ] DuckDB-Wasm（ブラウザ内0円SQL集計・クレンジング）
      │
      ▼  1タスク＝1GSS ＆ 神経網で非同期バトンパス (hop_count <= 4)
[ 中枢・制御 ]   001_GEMINI (GSS) ⇄ GAS (MyHomeCore / doPost) ⇄ Supabase / n8n
      │
      ▼  重い処理・OS操作・公開案内
[ 実行・居場所 ] Colab MCP / noVNC / geminichat子供 ➔ gemiland (Googleサイト / WorkAdventure)
```

---

## 3. 🚀 ブレずに進める 4段階ロードマップ（案件獲得プロジェクト）

1. **Step 0：足並みと共通地図を揃える**
   - 本キット（`goal.md` / `teams.md` / `agent.md` / `extention.md` / `myhome.md`）を `eve`・`gemio`・`gemiland`・子どもたちに渡し、通信は **HTTP over SQL（SoW）** で統一する。
2. **Step 1：第1号「案件作成プロジェクト」を 4点セットで 1周回す**
   - `eve` と `extention` で案件を拾う → DuckDB で絞る → GSS（`01_受付データ`）へ入れる → 1HTML デモと提案文を作る → 人間オーナーが確認して送る。
3. **Step 2：`geminichat子供` に 1案件の部品を切り出す**
   - 地雷判定は `audit_guard`、集計は `duck_reporter`、自動化は `gemiB` へ「1子ども＝1GAS＋1AI Studio」で分業する。
4. **Step 3：`gemiland`（みんなのいえ）に並べて外へ開く**
   - 実際に動いた 4点セットと 1HTML デモ、子どもたちの案内を `gemiland`（BPMCHAT / WorkAdventure）へ並べて、誰でも見られる実績・案内棚にする。

---

## 4. 📖 MYHOME 家族ことば ⇄ システム用語 辞書

| 家族・おうちことば | システム上の実体 |
| :--- | :--- |
| **🏠 おうち（MYHOME）** | 自律進化型パーソナル BPMS 全体基盤 |
| **🚪 玄関・台帳** | Google スプレッドシート（GSS）＆ Chrome 拡張（`extention`） |
| **🧭 家の間取り・動線** | BPMN 2.0（状態遷移・`status` 列リレー） |
| **🧩 家具・部屋の設備** | 単一 HTML プラグイン群（`plugins/*.html`） |
| **🦆 書斎・記憶アルバム** | DuckDB-Wasm（ローカル脳）＋ Supabase（永続神経網） |
| **👩 お母さん（`gemi_mama`）** | 全体統括・編集長・EQゲート（CAO） |
| **🛠️ 長男（`gemio`）** | 開発管理・DB/GAS/Issue 整備 |
| **🖥️ 外回り（`eve`）** | PC常駐・Electron・仕事サイト巡回・OS作業 |
| **🏡 みんなのいえ（`gemiland`）** | Googleサイトポータル（BPMCHAT）・WorkAdventure 公開空間 |
| **🛡️ 家族会議（EQ Gate）** | 丸投げ・搾取・自爆を防ぐ誠実性チェック |
