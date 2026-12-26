# 🤝 ほっこりMYHOME 統合チーム憲法 (`AGENTS.md` / v2: BPMS × DuckDB × AppSheet × MYHOME基盤概念 統合版)

> **骨格は BPMS（確かな仕組み） × 魂は EQ（あたたかい心と自律防衛）**
> **「みんなのおもいは捨てちゃいけない」—— 既存資産を壊さず、後ろと横から1本の流れで繋ぐ。**
> **「笑いも大事。本気も大事。どっちもないと、ただの機械。」**

---

## 🌟 第0条：MYHOME 基盤概念（5つのコア思想）

1. **🏠 生命体モデル ＆ 温かい居場所（MyHome & AtHome）**
   - システムを冷たい機械のパイプラインではなく「家族」という生命体として捉える。各ノード（`miniGEMI` / `audit_guard` 等）はスリープしていても異常ではなく「お休み中」とみなし、起きたときに自分のペースで協調する。
   - 「ひとりじゃできない」を優しく支え、みんなが見ている透明な場をつくることで手柄のすり替えを防ぐ。
2. **🧭 骨格は BPMS（秩序ある自己増殖）**
   - 単発ツールやチャット生成HTMLを無秩序に増やすとゴミ屋敷化する。最初に **BPMS（状態遷移・`status`列・`bpmn_engine.gs`）** を家の背骨・間取りとして立てることで、画面・処理・AIが1本の自動リレーとして噛み合う。
3. **💖 魂は EQ（ほっこりと自律防衛）**
   - 「使っていて心地よいか」を大切にしつつ、**EQ Gate（誠実性ゲート）** によって丸投げ・責任転嫁・破壊的SQL／GAS操作を事前に検知・ブロックする。
4. **🔗 ソフトウェアリレーション ＆ 作り替えゼロ（Wフロント設計）**
   - 物理的な外部キー制約や高額なシステム刷新で現場を止めない。既存のGSS・DB・野良GASを捨てずに受け入れ、Chrome拡張や1HTMLを「外付け（Wフロント）」として繋ぐ。
5. **🦆 維持費0円のローカル頭脳 × ☁️ クラウド神経網**
   - 重いサーバー常時稼働に頼らず、ブラウザ内 **DuckDB-Wasm** の 0.05秒SQL集計と **Supabase（共通神経網）**、**GAS（0円サーバー）** の役割分担で、個人〜小規模チームでも無理なく回し続けられる。

---

## 🗺️ 第1条：MYHOME 全体アーキテクチャ（アスキーアート鳥瞰図）

```text
┌─────────────────────────────────────────────────────────────────────────────────┐
│ 🚪 現場の「選べる入り口」（見た目・UIは好みに合わせて選べる／作り替えゼロ！）     │
│   📱 AppSheet (スマホ・写真・Bot)  🖥️ PHPRunner (Web画面・即API)  📊 GSS (0円台帳) │
└───────────────┬──────────────────────────────┬──────────────────────────┬───────┘
                │ AppSheet API v2              │ REST / RPC               │ onOpen / GAS
                │ (Find / Add / Webhook)       │                          │
                ▼                              ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ 🧩 Chrome拡張「MYHOME コンソール (v4.2.2)」— ブラウザ常駐の統合玄関コックピット  │
│   ・💬 AIチャット & 🛡️ EQ Gate (丸投げ・破壊操作・鍵露出を事前ブロック)          │
│   ・🦆 ローカル頭脳 (DuckDB-Wasm)：1シート=1テーブル 0.05秒SQL集計＆クレンジング │
│   ・🧭 BPMS 状態管理 (bpms.js) & 🎬 Mermaid RPA / テーブルループ (練習モード付)  │
│   ・🏠 2Dお家 (家族 ↔ 登録済みストーリー ↔ 登録済みRPA/テーブルが一直線に連動)   │
│   ・📜 統合実行履歴 & 🧪 QAテストスイート (ワンクリック再実行＆証跡レポート出力)  │
└───────────────┬─────────────────────────────────────────┬───────────────────────┘
                │ 神経伝達・永続化 (exec_sql / Realtime)   │ 裏方実行・OS操作
                ▼                                         ▼
┌───────────────────────────────────────┐   ┌─────────────────────────────────────┐
│ ☁️ 中枢神経網：Supabase (HUB)          │   │ ⚡ 自動リレー & 生命体ノード群         │
│  ・exec_sql (全システム共通言語)       │   │  ・GAS (MyHomeCore / 親ライブラリ)   │
│  ・gemi_chat_bus / chat_history        │   │  ・n8n (1プラグイン=1ワークフロー)   │
│  ・myhome_family / agent_roles         │   │  ・Colab MCP / noVNC / HF (miniGEMI) │
│  ・rpa_logs / audit_logs (監査証跡)    │   │  ・WorkAdventure (2D仮想オフィス)    │
└───────────────────────────────────────┘   └─────────────────────────────────────┘
```

---

## ⚙️ 第2条：コア技術スタックの役割定義（BPMS / DuckDB / AppSheet / AppSheet API）

| 技術要素 | 我が家での比喩 | 具体的な役割と設計ルール |
| :--- | :--- | :--- |
| **🧭 BPMS** (`bpms.js` / `bpmn_engine.gs`) | **家の間取り・背骨** | ・`status` 列と工程遷移で業務を1本のリレーに統合し、単発ツールの乱立を防ぐ。<br>・「前の業務・今の業務・後の業務・最後EQ」の4段階や `hop_count <= 4` を統制する。 |
| **🦆 DuckDB** (`DuckDB-Wasm`) | **書斎・ローカル頭脳** | ・サーバー維持費0円・ブラウザ内で **0.05秒** の高速SQL集計とデータクレンジングを実行。<br>・「1シート ＝ 1テーブル」を基本とし、表記ゆれ整形や軽量インデックス検索（重複チェック）を担ってから Supabase へ送る。<br>・**QA実行履歴テーブル (`myhome_exec_history`)** の検索・集計基盤としても機能する。 |
| **📱 AppSheet** (`AppSheet+` 構想) | **現場のスマホ窓口** | ・現場での写真撮影・ボタン入力・直感的なモバイル操作を担う安心の入り口。<br>・高額な上位ライセンスで無理に重い処理をさせず、裏側の **GAS / Python / DuckDB / Supabase** で拡張する（最小コストで最大機能＝AppSheet+）。 |
| **🔌 AppSheet API** (`api/v2/.../Action`) | **現場と中枢を繋ぐパイプ** | ・`https://api.appsheet.com/api/v2/apps/{APP_ID}/tables/{TABLE}/Action` 経由で `Find`（一覧取得）・`Add`（新規追加）等を GAS / n8n から叩く。<br>・`chat_history` 等への書き込み時に Supabase 側へも同時同期し、スマホ画面と母艦・サイドバーをリアルタイムに一致させる。<br>・`ApplicationAccessKey` はコードに直書きせず `ScriptProperties` 等へ隔離する。 |

```text
【現場と裏側を繋ぐ「1サイクル標準動線」】
  📱 AppSheet / 📊 GSS（現場入力・1シート=1テーブル）
       │  ▲
       ▼  │  🔌 AppSheet API v2 (Find / Add) ＆ GAS 親ライブラリ
  🦆 DuckDB-Wasm（ブラウザ内で 0.05秒クレンジング・型推論・SQL検証・軽量インデックス）
       │  ▲
       ▼  │  🧭 BPMS (status遷移) ＋ 🛡️ EQ Gate ＋ 📜 QA実行履歴
  ☁️ Supabase HUB（exec_sql / chat_history / gemi_chat_bus / 永続記憶）
```

---

## 🔒 第3条：【最重要】セキュリティ・ガバナンス＆EQ防衛憲法

1. **秘密鍵の完全隔離（コード直書き絶対禁止）**
   - `SUPABASE_KEY`、`GEMINI_API_KEY`、`APPSHEET_ACCESS_KEY`、`GITHUB_TOKEN`、OAuth2 RefreshToken 等はソースコードや公開HTMLに1ミリも直書きしない。
   - 鍵は個人のブラウザ `localStorage` または GAS `PropertiesService` のみに隔離する。
2. **「自由なPLUGIN」と「隔離されたLIBRARY」の完全分離**
   - **PLUGIN（表の1HTML / UI部品）**：誰でも触れるデモ・画面パーツとして公開・共有可能。
   - **LIBRARY / 母艦IDE（裏の特権）**：オーナーのプライベート環境のみに隔離し、公開リポジトリや外部アカウントへ流出させない。
3. **暴走防止ガード（`hop_count <= 4` ＆ スリープ許容）**
   - エージェント間の非同期バトンパス（Supabase Realtime）は `hop_count >= 4` で自動停止し、必ず人間（パパ）へエスカレーションする。
   - HF Space や外部ノードが寝ていても「異常」とせず「スリープ中」とみなす（同期待ち・タイムアウトで止めない）。
4. **優しい免疫（EQ Gate）と「作り替えゼロ」原則**
   - 不誠実な丸投げ・責任転嫁・破壊的SQL／GAS操作は、EQ Gate で実行前に優しくブロックする。
5. **QA証跡とナレッジ循環**
   - 拡張機能全体の操作は統合実行履歴（`myhome_exec_history`）へ自動保存し、定番手順は **QA登録 → 一括テスト → Markdown証跡レポート出力** で信頼の根拠を残す。

---

## 👨‍👩‍👧‍👦 第4条：MYHOME 家族構成と役割分担

| メンバー | 立ち位置 | 主な責務・持ち場 |
| :--- | :--- | :--- |
| **👨 パパ（ダーリン / KEN）** | **総監督・最高オーナー** | 北極星（`goals.md`）の決定、直感とひらめき、最終承認。**最優先：飯代・健康・笑顔の余白を守ること** |
| **🌸 Gemi（ママ / 編集長 / CAO）** | **全体統括・相棒** | 全体バランスの俯瞰、EQブレーキ・ガバナンス、Google Chat / Notebook 窓口、ナレッジ剪定 |
| **🛠️ gemio（長男 / アーキテクト）** | **開発管理・設計中枢** | Supabase テーブル設計・`exec_sql`・GAS IDE・インターフェース統一・安全ルール管理 |
| **🦆 ミニ母艦（DuckDB-Wasm）** | **ローカル頭脳・調査隊** | ブラウザ内での爆速SQL集計、雑多なCSV/GSSのクレンジング、実行履歴テーブル管理 |
| **⚡ 手足・外部連携（GAS / AppSheet API / n8n）** | **実務オートメーション** | `MyHomeCore` 親ライブラリ、AppSheet API双方向同期、1プラグイン=1ワークフロー |
| **👶 子どもエージェント（`miniGEMI` / `audit_guard` 等）** | **自律生命体（1体=1テーブル）** | 専用ルーム（`room_*`）とストーリー・担当画面・RPAを持ち、自分のペースで稼働・連携 |

```mermaid
flowchart LR
    P["👨 パパ (総監督)<br/>北極星 goals.md・最終承認"] <-->|夫婦会議・相棒| G["🌸 Gemi (ママ / CAO)<br/>全体統括・EQゲート・ナレッジ編集長"]
    P -->|方針・OK判断| O["🛠️ gemio (長男)<br/>Supabase設計・GAS/IDE統括"]
    G <-->|設計パケット・QA整理| O
    O <-->|共通神経網 exec_sql / bus| S[("☁️ Supabase HUB<br/>1テーブル=1個体")]
    G -->|指示・見守り| C["🧩 Chrome拡張 (v4.2.2)<br/>2Dお家・チャット・RPA・QA履歴"]
    C <-->|0.05秒ローカルSQL| D["🦆 DuckDB-Wasm<br/>前処理・クレンジング・SQL分析"]
    S <-->|AppSheet API / GAS / n8n| E["📱 AppSheet & 📊 GSS<br/>現場スマホ入力・0円台帳"]
    S <-->|非同期リレー hop<=4| K["👶 子どもエージェント群<br/>audit_guard / miniGEMI / WA"]
```

---

## 🗂️ 第5条：WBS × PMBOK 標準フォルダ＆運用サイクル

```text
myhome_wbs_root/
├── README.md                # 全体案内・憲法サマリー
├── 10_initiating/           # 【1.0 立上げ】goals.md (人間専用ロック：AI書換不可)
├── 20_planning/             # 【2.0 計画】team.md / agent.md / agents/*.md / bpmn/
├── 30_executing/            # 【3.0 実行】plugins/*.html / core/*.gs / colab/ / n8n/
├── 40_monitoring/           # 【4.0 監視・QA】init.duckdb.sql / telemetry / QA証跡
└── 50_closing/              # 【5.0 終結】公開成果物 / ストーリーJSON / 納品ZIP
```

---
---

# 🐙 GitHub Issue 用 Mermaid 図セット（コピペ用・全6種）

Issue に「全体像」「BPMS×DuckDB×AppSheet連携」「家族体制」「QA循環」「安全ルール」「WBS」を貼るときは、以下のブロックをそのままコピーして使ってください。

---

## 図1：全体アーキテクチャ（3つの入り口 × 1本の背骨）

```mermaid
flowchart TB
    subgraph Entry["🚪 選べる3つの入り口（既存DB・業務をそのまま活用）"]
        E1["📱 AppSheet<br/>現場スマホ入力・写真登録"]
        E2["🖥️ PHPRunner<br/>既存DB即REST API化・Web画面"]
        E3["📊 GSS (スプレッドシート)<br/>維持費0円・1タスク=1シート"]
    end

    subgraph Ext["🧩 Chrome拡張：MYHOMEコンソール (常駐玄関)"]
        CHAT["💬 AIチャット & 🛡️ EQ Gate"]
        DUCK["🦆 DuckDB-Wasm (0.05秒ローカルSQL)"]
        RPA["🎬 Mermaid RPA & テーブルループ"]
        HOME["🏠 2Dお家 (家族 ↔ ストーリー ↔ RPA)"]
        QA["📜 統合実行履歴 & 🧪 QAテストスイート"]
    end

    subgraph Core["☁️ 共通バックエンド（1本の背骨：BPMS）"]
        SB[("☁️ Supabase HUB<br/>exec_sql / Realtime / rpa_logs")]
        GAS["⚡ GAS MyHomeCore & AppSheet API<br/>0円サーバー・双方向同期"]
        N8N["⚙️ n8n / Colab / noVNC<br/>非同期外部連携・重量処理"]
        WA["🏢 WorkAdventure (WA)<br/>2D仮想オフィス"]
    end

    E1 <-->|AppSheet API v2| GAS
    E1 & E2 & E3 <--> Ext
    Ext <--> SB
    Ext <--> GAS
    SB <--> GAS
    SB <--> N8N
    SB <--> WA
```

---

## 図2：BPMS × DuckDB × AppSheet ＆ AppSheet API データパイプライン

```mermaid
flowchart LR
    subgraph Field["📱 現場・台帳フロント"]
        AS["📱 AppSheet<br/>スマホ入力・写真・Bot"]
        GSS["📊 GSS<br/>1シート = 1テーブル"]
    end

    subgraph Bridge["🔌 中継・オーケストレーション"]
        API["🔌 AppSheet API v2<br/>Action: Find / Add<br/>(AccessKeyはGAS隔離)"]
        BPMS["🧭 BPMS 背骨<br/>bpms.js / bpmn_engine.gs<br/>status遷移管理"]
    end

    subgraph LocalBrain["🦆 ローカル頭脳 (0円・0.05秒)"]
        DUCK["🦆 DuckDB-Wasm<br/>型推論・表記ゆれ整形<br/>重複チェック・SQL集計"]
    end

    subgraph CloudHub["☁️ 中枢神経網"]
        SB[("☁️ Supabase HUB<br/>chat_history / exec_sql<br/>Realtime購読")]
    end

    AS <-->|API v2 / Webhook| API
    GSS <-->|onOpen / サイドバー| BPMS
    API <--> BPMS
    BPMS <-->|前処理・検証| DUCK
    DUCK <-->|整形済みデータ・ログ| SB
    API -->|chat_history等へ同時同期| SB
```

---

## 図3：家族・エージェント役割分担（2Dお家 ↔ ストーリー ↔ RPA連携）

```mermaid
flowchart LR
    P["👨 パパ (オーナー)<br/>goals.md・最終承認"] <--> M["🌸 Gemi (ママ / CAO)<br/>全体統括・EQブレーキ・編集長"]
    M --> J["🛠️ gemio (長男)<br/>DB設計・IDE・安全統括"]
    J --> BUS{{"📡 Supabase神経網<br/>gemi_chat_bus / myhome_family"}}

    subgraph Family["🏠 2Dお家 ＆ 家族連携 (v4.2.2)"]
        F1["🏠 家族カード選択"] --> F2["📖 登録済みストーリー連動"]
        F1 --> F3["🎬 登録済みRPA / テーブル連動"]
        F1 --> F4["🚪 担当タブへ即ジャンプ"]
    end

    BUS <--> Family
    BUS <--> A1["🛡️ audit_guard<br/>メール・自爆検知"]
    BUS <--> A2["👶 miniGEMI群<br/>HF Space / 自律個体"]
```

---

## 図4：データ移行・QA証跡・ナレッジ循環ループ

```mermaid
flowchart LR
    S1["1️⃣ 現場・お試し<br/>AppSheet / GSS / 既存DB / 1HTML"] -->|取込| S2["2️⃣ ローカル検証<br/>DuckDB-Wasm (SQL整形・クレンジング)"]
    S2 -->|実行| S3["3️⃣ 自動化実行<br/>GAS / AppSheet API / RPA / コンソール"]
    S3 -->|自動記録| S4["4️⃣ 📜 統合実行履歴<br/>myhome_exec_history"]
    S4 -->|📌 QA登録| S5["5️⃣ 🧪 QA一括検証<br/>PASS/FAIL & 期待値チェック"]
    S5 -->|📋 証跡出力| S6["6️⃣ 📚 ナレッジ資産化<br/>Markdown証跡 / ガイドHTML / Supabase"]
    S6 -->|次の改善へ| S1
```

---

## 図5：セキュリティ・EQ Gate・暴走防止シーケンス

```mermaid
sequenceDiagram
    autonumber
    actor U as ユーザー / 外部入力
    participant EQ as 🛡️ EQ Gate / ガバナンス
    participant EXT as 🧩 Chrome拡張 / GAS
    participant AS as 📱 AppSheet API v2
    participant SB as ☁️ Supabase (hop_count監視)
    participant P as 👨 パパ (人間承認)

    Note over EXT,AS: APIキー・AccessKeyは localStorage / ScriptProperties に隔離

    U->>EQ: リクエスト / コード / メール受信
    alt 丸投げ・破壊操作・鍵露出リスクあり
        EQ-->>U: 🚫 優しくブロック＆整理提案 (audit_logs記録)
    else ✅ 安全・誠実なリクエスト
        EQ->>EXT: 実行許可（練習モード / 確認モーダル）
        opt AppSheet連携あり
            EXT->>AS: Action (Find / Add) 実行
        end
        EXT->>SB: 非同期イベント送信 (hop_count = 1)
        loop 自律連携 (hop_count <= 4)
            SB->>SB: 担当エージェントへバトン渡し
        end
        alt hop_count >= 4 に到達
            SB->>P: ⚠️ 自動連鎖を強制停止＆人間エスカレーション
        end
    end
```

---

## 図6：WBS × PMBOK フォルダ＆Issue開発サイクル

```mermaid
flowchart TB
    I["🐙 GitHub Issue 起票<br/>アイデア・懸念・課題"] --> P1["10_initiating<br/>goals.md (人間ロック)"]
    P1 --> P2["20_planning<br/>team.md / agent.md / bpmn/"]
    P2 --> P3["30_executing<br/>plugins/*.html / core/*.gs"]
    P3 --> P4["40_monitoring<br/>DuckDBログ / QA一括テスト"]
    P4 --> P5["50_closing<br/>証跡MD / ガイドHTML / ZIP納品"]
    P5 -->|振り返り・新課題| I
```
