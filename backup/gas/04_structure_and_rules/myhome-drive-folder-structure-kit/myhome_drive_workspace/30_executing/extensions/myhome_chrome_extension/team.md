# team.md（Myホーム 組織図・連絡網・進化ログ）

> **運用ルール**: 各個体はここを読んで担当を自律判定する。新しい `miniGEMI` を増やすときは、下の「メンバー一覧」に1行足し、**必ず専用の 1 GAS（MCP × SQL over Web セット）＋ 1 AI Studio（自分の家）** と個別 `agents/<id>.md` を用意するだけで連携対象になる。

## 1. メンバー一覧 & 受信テーブル（1テーブル ＝ 1個体 ＝ 1専用GAS ＋ 1専用AI Studio）
| 個体ID | 役割・得意領域 | 担当基盤・チャネル | 受信テーブル名 | 専用GASゲートウェイ | 自分の家 (AI Studio / WA代替) | 成果物ディレクトリ | 状態 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gemi_mama` | 統括・編集長・EQゲート・剪定（CAO） | 母艦オーケストレーション / RPC特権 | `gemi_chat_bus` | 母艦GAS (`MyHomeCore` / RPC可) | `AI Studio: MyHome リビング (Gemiママの家)` | `data/gemi_mama/` | active |
| `audit_guard` | メール/Webhook監査・秘密鍵露出検知・隔離 | セキュリティ / EQ Gate | `audit_logs` | 子どもGAS #1 (`audit_guard_gas`) | `AI Studio: audit_guardの監査室` | `data/audit_guard/` | active |
| `gemiA` | 調査・ナレッジ整理・Chat→GSS受付・UI窓口 | Google Chat / AppSheet / 単一HTML | `gemi_a` | 子どもGAS #2 (`gemiA_gas`) | `AI Studio: gemiAの案内カウンター` | `data/gemiA/` | active |
| `gemiB` | n8n ハブ設計・Colab Python・Electron CLI連携 | n8n / Colab FastAPI / MCP / Electron | `gemi_b` | 子どもGAS #3 (`gemiB_gas`) | `AI Studio: gemiBの工房` | `data/gemiB/` | active |
| `gemiC` | アドオン配布・GSS/Docs/Slides/Site出力 | Workspace Addon / 1GAS配布 | `gemi_c` | 子どもGAS #4 (`gemiC_gas`) | `AI Studio: gemiCのドキュメント工房` | `data/gemiC/` | active |
| `duck_reporter` | DuckDB-Wasm SQL集計・ローカルレポート生成 | 単一HTML / DuckDB-Wasm | `copi_duck_reporter` | 子どもGAS #5 (`duck_reporter_gas`) | `AI Studio: duck_reporterの書斎` | `data/duck_reporter/` | active |
| `gemio` | 開発管理・GitHub Issue整理・業務フロー管理 | GitHub Issues / BPMN / 進捗管理 | `gemio_inbox` | 子どもGAS #6 (`gemio_gas`) | `AI Studio: gemioの管理部屋` | `data/gemio/` | active |

## 2. Myホーム 0円配布ルーティング（1子ども＝1GAS ＋ 1AI Studio × SQL over Web）
1. **必ず子どもは「1 GAS ＋ 1 AI Studio」をセットで持つ**:
   - **1 GAS（裏方・玄関ゲートウェイ）**: Chrome拡張（`v4.5.9+`）の「GAS → MCP JSON ＋ SQL over Web ＋ doGet セット生成」から、各子ども用の新規 GAS（`Code_MCP_SoW.gs` ＋ `mcp_tools.json` ＋ `index.html`）を発行する。
   - **1 AI Studio（自分の家 / WA代替）**: WA（WorkAdventure）および HF（Hugging Face）に代わる **AI 家族それぞれの「自分の家（居場所・UI・対話スペース）」** として Google AI Studio を1つずつ紐づける。Gemi も子どもたちも自分の AI Studio の家を持ち、ここから各自の GAS（MCP / SQL over Web）を呼び出して動く。
2. **特権分離（Supabase RPC 直叩き禁止）**:
   - **Supabase RPC (`exec_sql`) を直接叩けるのはオーナーと母艦 (`gemi_mama`) のみ**。
   - 子どもエージェント・AI Studio・配布用 HTML・外部公開ツールは `SUPABASE_KEY` や RPC を持たず、必ず各自の GAS（`PropertiesService` に鍵を隔離＆許可テーブル制限）をクッションにして安全に動く。
3. **チャット・AI Studio・単一HTML ➔ 子どもGAS / n8n ➔ GSS / AppSheet**:
   - 普段の気づきや案件相談（GitHub Issue / 家族チャット）は各自の AI Studio（自分の家）や GAS・n8n 経由で処理し、GSS・Docs・Slides・GASサイトへ出力する。
4. **重い固定処理 ➔ n8n / Electron ➔ Colab FastAPI**:
   - バッチ処理・ローカルPCコマンド実行（Chrome容量対策・`rclone` 等）は、コマンド辞書DBを SQL over Web で引いたうえで Electron や Colab へ流す。

## 3. 共通テーブル・バトンパス規格
- **揃えられた基本列**: `id` / `created_at` / `sender` / `target_agent` / `content` / `status`（`pending` -> `processing` -> `done` -> `error`） / `hop_count` / `route_history` / `result_summary`
- **ホップ上限**: すべてのバトンパスは **`hop_count <= 4`** を厳守する（`hop_count >= 4` で自動停止 -> 人間オーナーへ通知）。
- **スリープ許容**: 相手がスリープ中でもエラーとみなさない。急ぎのデータ参照は `query_memory`（または `sow_query`）で相手の `data/<id>/` や専用GASの `?mode=sql` を直接読む。

## 4. チーム進化ログ（自己書き換え履歴）
> ※ `team.md` やルート分担を更新した個体は、必ず「`YYYY-MM-DD [個体ID]` 変更内容と理由」を1行追記すること。

- `2026-12-07 [gemi_mama]` 初期テンプレートを作成。1テーブル＝1個体ルールと `hop_count <= 4` ガードを設定。
- `2026-12-08 [gemi_mama]` プロジェクト名称を「Myホーム」へ統一し、0円配布基盤（Workspace アドオン＋薄いGSS＋単一HTML＋n8nハブ＋Colab FastAPI固定処理＋AppSheet）の役割分担を組み込み。
- `2026-12-22 [gemi_mama]` 「必ず子どもは1GASを持つ（MCP JSON + doGet/doPost + sqlOverWeb）」ルールと、Supabase RPC (`exec_sql`) 直叩きをオーナー・母艦専用に限定する特権分離ルールを追加。`gemio` および `agents/*.md` を整備。
- `2026-12-22 [gemi_mama]` WA・HFの代替として Google AI Studio を「自分の家（居場所）」にするため、「必ず1子ども＝1GAS ＋ 1AI Studioをセットで持つ」ルールを `goals.md` / `team.md` / `agent.md` / `agents/*.md` に追加。
