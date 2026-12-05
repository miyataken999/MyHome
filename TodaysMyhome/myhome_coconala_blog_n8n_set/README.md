# 🏠 MyHome（マイフォーム）× n8n IDE × Colab連携 公開用スターターセット

ココナラ・ランサーズ・note での発信と連動して、そのままブラウザで動かせる公開クリーン版パッケージです。

## 📁 同梱構成

```text
myhome_coconala_blog_n8n_set/
├── README.md
├── .gitignore
├── blog_articles/                         # 発信・出品用テキスト一式
│   ├── 01_coconala_blog_clean.txt         # ココナラブログ用（絵文字・NGワード完全除去版）
│   ├── 02_coconala_service_listing_clean.txt # ココナラ出品用（クリーン版）
│   ├── 03_lancers_package_listing.txt     # ランサーズ パッケージ出品用
│   └── 04_note_story_article.md           # note ストーリー記事用
└── myhome_html_set/                       # 今日のマイフォーム HTML ＆ 連携テンプレート
    ├── index.html                         # 単一HTML完結（マイフォーム玄関＋EQ Gate＋n8n Canvas IDE＋Colab連携）
    ├── n8n_templates/
    │   ├── PLUGIN_00_subworkflow_template.json  # 3ノード標準雛形（hop_count < 4 ガード）
    │   └── PLUGIN_01_colab_bridge_template.json # Colab MCP 連携ブリッジ雛形
    └── gas/
        └── Code.gs                        # スプレッドシート ⇄ n8n 最小安全ブリッジ
```

## 🔒 セキュリティ設計（公開クリーン版ルール）
- `index.html` や `Code.gs` の中に **APIキー・Webhook URL・トークン等の秘密情報は一切直書きしていません**。
- ブラウザ上の「⚙️ 連携設定」モーダルから入力した値は、お使いのブラウザの `localStorage` にのみ保存されます。
- GitHub Pages に `myhome_html_set/index.html` を配置するだけで、そのまま公開デモサイトとしても利用できます。
