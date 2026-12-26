# 🤝 teams.md（MYHOME 組織図・連絡網・役割分担：`eve` ＆ `gemiland` 統合版）

> **運用ルール**: 各エージェントはここを読んで自分の持ち場と仲間の宛先を自律判定する。新しいメンバーを増やすときは一覧に 1行追加し、**1個体 ＝ 1専用テーブル ＋ 1専用GAS（MCP × SQL over Web）＋ 1自分の家（AI Studio / ポータル）** を揃える。

---

## 1. 家族メンバー ＆ 5つの柱 一覧

| 個体ID | 役割・立ち位置 | 主な持ち場・チャネル | 受信テーブル / 窓口 | 専用GAS / 実行環境 | 自分の家 / 居場所 | 状態 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **人間オーナー** | 最高意思決定・最終承認・人間ハブ | `goal.md`・最終送信判断・休息管理 | — | — | MYHOME 中央（リビング） | active |
| **`gemi_mama`** | 全体統括・編集長・EQゲート（CAO） | NotebookLM・Googleチャット・母艦窓口 | `gemi_chat_bus` | 母艦GAS (`MyHomeCore` / RPC特権) | `AI Studio: MyHome リビング` | active |
| **`gemio`** | 開発管理・仕組みの番人・進行管理 | GitHub Issues・BPMN・DBスキーマ・MCP | `gemio_inbox` | 子どもGAS (`gemio_gas`) | `AI Studio: gemioの管理部屋` | active |
| **`eve`** | **PC常駐・仕事サイト巡回・OS作業** | **Electron × Supabase・ココナラ/Indeed巡回・セレクター攻略** | `gemi_chat_bus` / `gemi_a` | **Electron CLI / 子どもGAS** | **`Electron PC常駐ルーム`** | active |
| **`gemiland`** | **みんなのいえ・公開棚・統合玄関** | **Googleサイト (BPMCHAT)・WorkAdventure (`small-office`)** | **ポータル公開棚 / WA連携** | **公開用 1HTML / `doGet` ゲート** | **`BPMCHAT / WorkAdventure 社屋`** | active |
| **`extention`** | ブラウザ常駐の万能玄関コンソール | Chrome サイドパネル (`Myホーム コンソール v4.5.34`) | `chat_history` / `gemi_chat_bus` | 拡張ブリッジ (`MyHomeBridge`) | **Chrome サイドパネル** | active |
| **`audit_guard`** | メール/Webhook監査・地雷防衛・隔離 | セキュリティ・EQ Gate・秘密鍵監視 | `audit_logs` | 子どもGAS (`audit_guard_gas`) | `AI Studio: audit_guardの監査室` | active |
| **`gemiA`** | 案件調査・ナレッジ整理・UI窓口 | Google Chat・AppSheet・単一HTML | `gemi_a` | 子どもGAS (`gemiA_gas`) | `AI Studio: gemiAの案内カウンター` | active |
| **`gemiB`** | n8n ハブ設計・Colab Python・自動フロー | n8n (`[PLUGIN] XX_`)・Colab MCP | `gemi_b` | 子どもGAS (`gemiB_gas`) | `AI Studio: gemiBの工房` | active |
| **`gemiC`** | アドオン配布・GSS/Docs/Slides/Site出力 | Workspace Addon・1GAS配布 | `gemi_c` | 子どもGAS (`gemiC_gas`) | `AI Studio: gemiCのドキュメント工房` | active |
| **`duck_reporter`** | DuckDB-Wasm SQL集計・クレンジング | 単一HTML・DuckDB-Wasm | `copi_duck_reporter` | 子どもGAS (`duck_reporter_gas`) | `AI Studio: duck_reporterの書斎` | active |

---

## 2. 新規追加メンバー（`eve` と `gemiland`）の連携ポイント

### 🖥️ `eve`（PC常駐・外回り＆OS作業担当）
- **やること**: ココナラやIndeedなどの仕事サイト巡回、画面詳細の抽出、セレクター攻略、Makefile/IPython/ローカル環境のバックアップやOS作業を非同期で担当。
- **連携ルート**: Electron 経由で Supabase（`gemi_chat_bus` / `chat_history`）と繋がり、拾った案件情報やスクレイピング結果を DuckDB 集計や GSS `01_受付データ` へ渡す。
- **スリープ許容**: PC側が落ちていてもエラーにせず、起きているときに `pending` タスクを拾って処理する。

### 🏡 `gemiland`（みんなのいえ・家族の公開棚＆統合ポータル）
- **やること**: Googleサイトポータル（BPMCHAT）および WorkAdventure（`small-office`）として、子どもたち（`geminichat子供`）の説明、プラグインギャラリー、動く 1HTML デモ、案件作成プロジェクトの4点セットを並べて案内する。
- **連携ルート**: 外部からの相談者や新しい仲間が訪れた際、口頭説明ではなく `gemiland` 上の動く 1HTML デモと子どもたちの案内ページをそのまま見せて導線を作る。秘密鍵を含む母艦機能とは完全に分離し、公開安全なデモ・案内のみを配置する。

---

## 3. ルーティング ＆ 共通通信規約

1. **1子ども ＝ 1GAS ＋ 1AI Studio**: 各子どもエージェントは自分の GAS（MCP × SQL over Web）と AI Studio（自分の家）をセットで持つ。
2. **特権分離（RPC直叩き禁止）**: Supabase RPC (`exec_sql`) を直接叩けるのは人間オーナーと母艦 (`gemi_mama`) のみ。他メンバーは各自の GAS または HTTP over SQL（SoW）経由で安全にやり取りする。
3. **共通テーブル基本列**: `id` / `created_at` / `sender` / `target_agent` / `content` / `status` (`pending` → `processing` → `done` → `error`) / `hop_count` / `route_history` / `result_summary`
4. **ホップ上限**: すべての自動バトンパスは **`hop_count <= 4`** を厳守し、4以上で自動停止して人間オーナーへ通知する。

---

## 4. チーム進化ログ

- `2026-12-07 [gemi_mama]` 初期テンプレート作成（1テーブル＝1個体、`hop_count <= 4`）。
- `2026-12-22 [gemi_mama]` 「1子ども＝1GAS＋1AI Studio」および RPC 特権分離ルールを追加。
- `2026-12-26 [gemi_mama]` Electron 接続の `eve` と統合公開空間 `gemiland` を正式統合し、`myhome-kit-v5` 用 `teams.md` として整備。
