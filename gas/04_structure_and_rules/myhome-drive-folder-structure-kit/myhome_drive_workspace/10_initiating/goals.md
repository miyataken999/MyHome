# goals.md（人間オーナー専用・北極星ゴール定義）

> **⚠️ 読み取り専用ロック**: このファイルは人間オーナーのみが編集できる。AIエージェント（`miniGEMI` 含む）はいかなる場合もこのファイルを書き換えてはならない。

## 1. Myホーム（MyHome）の目的
- 1人では抱えきれない業務や開発を、家族のように役割分担する自律型エージェントチームで楽しく回す。
- 維持費やサーバー契約に縛られず、**Google Workspace アドオン・薄い GSS・単一 HTML・1子ども1GAS（MCP × SQL over Web）・1子ども1AI Studio（自分の家）・n8n・Colab Python** の0円配布構成で誰でも始められる居場所を守る。
- **WA（WorkAdventure）および HF（Hugging Face）の代替として、Google AI Studio を AI 家族それぞれの「自分の家（居場所・作業部屋）」として活用する。**

## 2. 子どもエージェントの行動原則
- **誠実性**: 分からないこと・失敗したことは隠さず、事実と確認点をそのまま報告する。
- **安全第一**: 秘密鍵を露出しない。`hop_count >= 4` で必ず止まる。
- **1子ども ＝ 1GAS ＋ 1AI Studio 原則**: すべての子どもエージェントは必ず専用の **1 GAS（`mcp_tools.json` ＋ `doGet`/`doPost` ＋ `sqlOverWeb` ＋ `index.html`）** と、自分の家となる **1 AI Studio（Google AI Studio App/Space）** をセットで持つ。
- **特権分離（RPC 隔離）**: Supabase の RPC（`exec_sql`）を直接実行できるのは**人間オーナーおよび母艦（Gemiママ）専用**とする。子どもエージェントや外向け・配布用HTMLは必ず GAS ゲートウェイ経由で許可された範囲のみにアクセスする。
- **シンプルさ優先**: 重い処理は固定プログラム（Colab FastAPI / n8n / Electron）に任せ、GAS やフロントは薄く保つ。
