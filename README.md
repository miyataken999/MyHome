# 🔗 MyHome GitHub Issue × GitHub Actions × Supabase 連携セット

GitHub Issue の作成やコメント投稿をトリガーに、自動で Supabase の `chat_messages`（または `github_issues`）テーブルへイベントを飛ばすためのスターターセットです。

## 📁 同梱ファイル

- `issue_supabase_builder.html` : ブラウザで開く単一HTML（Canvas）ビルダー＆テストスタジオ
- `.github/workflows/issue-to-supabase.yml` : リポジトリにそのまま配置できる GitHub Actions ワークフロー
- `README.md` : この手順書

## 🚀 導入 3 ステップ

1. **GitHub Secrets を登録する**
   `miyataken999/MyHome` リポジトリの **Settings ＞ Secrets and variables ＞ Actions ＞ New repository secret** から以下2つを追加します（コードへの直書きは不要です）。
   - `SUPABASE_URL` : 例 `https://xxxxxxxxxxxx.supabase.co`
   - `SUPABASE_KEY` : Supabase の Service Role Key（または書き込み許可のある Key）

2. **ワークフローファイルを配置する**
   `.github/workflows/issue-to-supabase.yml` をリポジトリの同じパスへコミット＆プッシュします。

3. **Issue にコメントして確認する**
   任意の Issue にコメントを書くと、数秒後に GitHub Actions が走り、Supabase 側の `chat_messages` テーブルに自動でレコードが追加されます。
   カスタマイズしたい場合は `issue_supabase_builder.html` をブラウザで開いて YAML を再生成できます。


https://gemini.google.com/app/a33c900899b9c90a