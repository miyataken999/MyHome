# GSS GAS Workspace Studio Workflow Set

Google Workspace Studio（`googleworkflow`）のカスタムトリガーと 2 つのカスタムステップ（`Detect Urgency` / `Ask Gemi & Save`）、および Web アプリ・GSS サイドバー共通 UI（`index.html`）をまとめたスターターセットです。

## 含まれるファイル
- `appsscript.json` : マニフェスト（トリガー + ステップ 2 種 + 通信許可設定）
- `Code.gs` : Web アプリ (`doGet`) / GSS サイドバー (`showSidebar`) / トリガー管理 / ステップ実行ロジック
- `index.html` : 送信フォーム画面

## 導入手順
1. Apps Script プロジェクトに上記 3 ファイルを貼り付けて保存します。
2. （任意）スクリプトプロパティに以下を設定すると、`Ask Gemi & Save` ステップ通過時に自動で Gemini 応答・GSS 記録・Supabase 記録が行われます（未設定でもエラーにならず素通しでテストできます）。
   - `GEMINI_API_KEY`
   - `LOG_SPREADSHEET_ID`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`（または `SUPABASE_SERVICE_ROLE_KEY`）
3. ※ `appsscript.json` の `urlFetchWhitelist` にある `https://*.supabase.co/` が保存時に弾かれる場合は、実際の Supabase URL（`https://xxxxx.supabase.co/`）に書き換えてください。
4. テストデプロイを更新し、Workspace Studio のフロー画面で `New Support Ticket` → `Detect Urgency` → `Ask Gemi & Save` を繋いで有効化してください。
