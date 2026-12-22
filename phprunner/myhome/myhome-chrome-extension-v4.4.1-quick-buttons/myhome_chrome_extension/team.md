# team.md（Myホーム 組織図・連絡網・進化ログ）

> **運用ルール**: 各個体はここを読んで担当を自律判定する。新しい `miniGEMI` を増やすときは、下の「メンバー一覧」に1行足すだけで連携対象になる。

## 1. メンバー一覧 & 受信テーブル（1テーブル ＝ 1個体）
| 個体ID | 役割・得意領域 | 担当基盤・チャネル | 受信テーブル名 | 専用ルーム | 成果物ディレクトリ | 状態 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gemi_mama` | 統括・編集長・EQゲート・剪定（CAO） | 全体オーケストレーション / Chat | `gemi_chat_bus` | `living` | `data/gemi_mama/` | active |
| `audit_guard` | メール/Webhook監査・秘密鍵露出検知・隔離 | セキュリティ / EQ Gate | `audit_logs` | `room_audit_guard` | `data/audit_guard/` | active |
| `gemiA` | 調査・ナレッジ整理・Chat→GSS受付・UI窓口 | Google Chat / AppSheet / 単一HTML | `gemi_a` | `room_gemiA` | `data/gemiA/` | active |
| `gemiB` | n8n ハブ設計・Colab Python/FastAPI 固定処理 | n8n / Colab FastAPI / MCP | `gemi_b` | `room_gemiB` | `data/gemiB/` | active |
| `gemiC` | アドオン配布・薄いGSSサイドバー・小さいGASフロー | Workspace Addon / 小さいGAS | `gemi_c` | `room_gemiC` | `data/gemiC/` | active |
| `duck_reporter` | DuckDB-Wasm SQL集計・ローカルレポート生成 | 単一HTML / DuckDB-Wasm | `copi_duck_reporter` | `room_duck_reporter` | `data/duck_reporter/` | active |

## 2. Myホーム 0円配布ルーティング（迷わない標準動線）
1. **チャット・単一HTML ➔ n8n ➔ GSS / AppSheet**: 普段の気づきやナレッジはチャットや `single_html_starter` から投げ、n8n 経由で GSS に溜める。
2. **アドオン / サイドバー ➔ 小さい GAS**: スプシ上の操作は `addon_starter` / `gas_starter` で受け、Google 内の軽量処理だけを GAS で回す。
3. **重い固定処理 ➔ n8n ➔ Colab FastAPI**: バッチ処理・同期・AI/RPA 処理は n8n から Colab FastAPI へ流す。

## 3. 共通テーブル・バトンパス規格
- **揃えられた基本列**: `id` / `created_at` / `sender` / `target_agent` / `content` / `status`（`pending` -> `processing` -> `done` -> `error`） / `hop_count` / `route_history` / `result_summary`
- **ホップ上限**: すべてのバトンパスは **`hop_count <= 4`** を厳守する（`hop_count >= 4` で自動停止 -> 人間オーナーへ通知）。
- **スリープ許容**: 相手がスリープ中でもエラーとみなさない。急ぎのデータ参照は `query_memory` で相手の `data/<id>/` を直接読む。

## 4. チーム進化ログ（自己書き換え履歴）
> ※ `team.md` やルート分担を更新した個体は、必ず「`YYYY-MM-DD [個体ID]` 変更内容と理由」を1行追記すること。

- `2026-12-07 [gemi_mama]` 初期テンプレートを作成。1テーブル＝1個体ルールと `hop_count <= 4` ガードを設定。
- `2026-12-08 [gemi_mama]` プロジェクト名称を「Myホーム」へ統一し、0円配布基盤（Workspace アドオン＋薄いGSS＋単一HTML＋n8nハブ＋Colab FastAPI固定処理＋AppSheet）の役割分担を組み込み。
