# 🏠 MYHOME Drive & Git 統合フォルダー管理構成

Google Drive（マイドライブ / 共有ドライブ）と GitHub・Colab (`rclone`) の間で、**「GemiのChrome拡張」「PHPRunner」「agents/md」「1子ども＝1GAS＋1AI Studio」** を安全に一元管理するための標準フォルダ構成です。

## 📁 フォルダ構成と役割

```text
myhome_drive_workspace/
├── .gitignore                        # 🛡️ 秘密鍵・拡張機能危険ファイル・ローカルDB・outputを完全除外
├── README.md                         # 本ガイド
├── 10_initiating/                    # 【1.0 立上げ】人間オーナー専用ロック
│   └── goals.md                      #   北極星（1子ども=1GAS+1AI Studio, RPC隔離）
├── 20_planning/                      # 【2.0 計画】憲法・組織図・エージェント個別MD
│   ├── team.md                       #   組織図（1テーブル=1個体=1GAS=1AI Studio）
│   ├── agent.md                      #   共通DNAテンプレート
│   ├── agents/                       #   gemi_mama.md, audit_guard.md, gemiA..C.md, duck_reporter.md, gemio.md
│   ├── bpmn/                         #   業務フロー図 (.bpmn / .mmd)
│   └── docs/                         #   案件×機能マトリクス等
├── 30_executing/                     # 【3.0 実行】開発・実装資材
│   ├── extensions/                   #   🧩 Gemi作成 Chrome拡張機能
│   │   ├── myhome_chrome_extension/  #     最新版拡張機能ソース (v4.5.11)
│   │   └── _private_ext_keys/        #     🔒 .pem / .crx / local_secrets.js (.gitignore除外)
│   ├── phprunner/                    #   🖥️ PHPRunner プロジェクト
│   │   ├── project/                  #     .phpr / カスタムSQL / イベント
│   │   ├── custom_widgets/           #     GenAIチャットウィジェット等
│   │   └── _local_db_and_output/     #     🔒 SQLite / output/ (.gitignore除外)
│   ├── gas/                          #   ⚡ 1子ども＝1GAS (Code_MCP_SoW.gs / mcp_tools.json)
│   ├── plugins_html/                 #   🪑 単一HTMLプラグイン群
│   ├── colab_n8n/                    #   🐍 Colab (.ipynb) / n8n (.json)
│   └── electron_cli/                 #   💻 Electron PCコマンド連携
├── 40_monitoring/                    # 【4.0 監視・統制】
│   ├── sql/                          #   DuckDB / Supabase DDL
│   └── logs/                         #   🔒 実行ログ・ローカルDuckDB (.gitignore除外)
├── 50_closing/                       # 【5.0 終結】配布用クリーンZIP・成果物
└── 99_private_secrets/               # 🔒【最重要・Git絶対除外】秘密鍵・OAuth・プロファイル隔離庫
```

## 🛡️ Drive ⇄ GitHub ⇄ rclone 安全運用ルール
1. **危険ファイルは `99_private_secrets/` または `_private_ext_keys/` へ**：Chrome拡張の `.pem`・`token*.json`・`.env`・`rclone.conf` はここに入れれば `.gitignore` で自動的に弾かれます。
2. **rclone で `/tmp` へ作業コピーする例**：
   ```bash
   rclone copy "gdrive:MYHOME_WORKSPACE" /tmp/myhome_drive_workspace --exclude "node_modules/**" --exclude "_local_db_and_output/**" -P
   ```
3. **Git Push 前のワンライナー確認**：
   ```bash
   git status --short
   ```
   `99_private_secrets/` の中身や `*token*.json`、`*.pem` が一覧に出ていないことを確認してから `git commit` してください。
