# 🏠 今日のマイホーム（第1回 v2）：朝礼相談用スターターZIP（GS & Colab ipynb 同梱版）

> **お題**：「AppSheetで家の写真管理をつくる」  
> **目的**：新機能を増やさず、今ある道具（AppSheet × GSS × DuckDB × GAS × Colab）だけで組める土台を、朝みんなで見て「これでいく？」と相談するための完全セットです。

---

## 📦 同梱ファイル一覧

```text
myhome_today_photo_starter/
├── README.md                                  # この案内ファイル
├── team.md                                    # チーム憲法・組織図・変更履歴
├── agent.md                                   # エージェント共通行動憲法（DNA・安全ルール）
├── members/                                   # チームメンバー紹介
│   ├── 00_members_overview.md                 # 家族名鑑（全体一覧）
│   ├── 01_gemi_mama.md                        # 🌸 Gemi（ママ / 編集長 / CAO）
│   ├── 02_gemio_architect.md                  # 🛠️ gemio（5人目・技術アーキテクト）
│   └── 03_children_and_siblings.md            # ⚡ Gemai / 📚 司書Gemi / 👶 子どもエージェント群
├── topics/today_appsheet_house_photo/         # 今日のお題「家の写真管理」各種MD
│   ├── README_topic.md                        # お題の全体像＆朝礼チェックリスト
│   ├── 01_video_script.md                     # 🎬 動画構成・台本案
│   ├── 02_infographic_spec.md                 # 🎨 インフォグラフィック構成案
│   ├── 03_slide_deck_outline.md               # 📊 スライドデッキ構成案
│   └── 04_gss_schema_and_appsheet.md          # 🗂️ GSSテーブル設計・CSV・DuckDB SQL見本
├── gas/                                       # Google Apps Script 実行コード
│   └── DriveToGitRouter.gs                    # 🚀 Driveフォルダ構成 → GitHub一括Pushルーター
└── colab/                                     # Google Colab ノートブック
    └── myhome_photo_duckdb_starter.ipynb      # 🦆 Drive・GSS写真台帳 × DuckDB SQL 確認用ノートブック
```

---

## ☕ 朝の相談＆動かし方
1. `team.md` と `agent.md`、`members/` でチームの前提を確認する。
2. `topics/today_appsheet_house_photo/` の各 MD を見ながら「これでいく？」「ここを変えよう」と話し合う。
3. **`gas/DriveToGitRouter.gs`** を GAS に貼り付け、スクリプトプロパティに `GITHUB_TOKEN` 等を設定して `initRouterFolders` を実行すると、`MYHOME_ROOT` フォルダが自動作成され、Drive に放り込んだファイルを GitHub へ一括 Push できます。
4. **`colab/myhome_photo_duckdb_starter.ipynb`** を Google Colab で開くと、`MYHOME_ROOT` の中身チェックや、`house_photos` 台帳の DuckDB SQL 集計・確認をそのまま試せます。
