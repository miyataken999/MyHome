# 🔒 99_private_secrets（Git絶対除外・秘密隔離フォルダ）

ここは **Google Drive 上の個人保管庫** であり、`.gitignore` により **GitHub へは絶対に Push されない** 安全地帯です。

## 入れてよいもの（ローカル / Drive 限定）
- `env/`: `.env`, `.env.local`（`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GITHUB_TOKEN` 等）
- `oauth_tokens/`: `client_secret*.json`, `token*.json`, `.clasprc.json`, サービスアカウントJSON
- `profiles_backup/`: `rclone.conf`, Chrome/VS Code プロファイルバックアップ

## 🚫 絶対ルール
1. このフォルダの外（`30_executing/` や `20_planning/`）に生の鍵やトークンを書かない。
2. 拡張機能のテスト用鍵や `.pem` は `30_executing/extensions/_private_ext_keys/` へ隔離する。
3. Google Drive から `rclone` や Git で同期する際は、この `.gitignore` が効いているか `git status` で確認する。
