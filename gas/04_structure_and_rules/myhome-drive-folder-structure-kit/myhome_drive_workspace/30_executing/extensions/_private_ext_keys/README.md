# 🔑 _private_ext_keys（Chrome拡張の危険ファイル隔離）

ここには Chrome 拡張機能の以下のような「Git に上げてはいけないファイル」を置きます（`.gitignore` で自動除外されます）：
- Chrome ウェブストア署名用の秘密鍵 (`*.pem`)、パッケージ済み (`*.crx`, `*.zip`)
- ローカルテスト用の `local_secrets.js` / `config.local.json` / `token*.json`
