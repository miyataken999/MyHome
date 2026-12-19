# 🛠️ PHPRunner × SQLite 導入＆設計ナレッジ活用ガイド

ポータルからダウンロードできる **`data/myhome_concierge.sqlite`** を使って、ローカルの PHPRunner でそのまま業務管理画面・REST API・設計ナレッジを立ち上げる手順です。

---

## 1. 収録テーブル ＆ ビュー一覧（`data/myhome_concierge.sqlite`）

| 種別 | 名前 | 件数 | 主な用途・PHPRunner での割り当て |
| :--- | :--- | :---: | :--- |
| Table | `extension_tabs` | 16件 | Extension 全16タブ定義（マスタ / マスター画面） |
| Table | `extension_features` | 20件 | 機能一覧マスタ（一覧・検索・編集・`tab_id` 連携） |
| Table | `quick_questions` | 11件 | 目的別・質問ナビゲートマスタ |
| Table | `biz_needs_catalog` | 9件 | 業務のお悩み別 解決カタログ（Issue連携用） |
| Table | `feature_categories` | 12件 | 大項目・中項目マスタ（Lookup Wizard 用） |
| Table | `portal_links` | 6件 | ポータルリンク集管理 |
| Table | `concierge_qa_logs` | 3件 | Q&A・Mermaid 応答ログ（子テーブル / 履歴） |
| View | `v_active_features_summary` | 20件 | 有効機能ごとの登録済み Q&A 件数集計 |
| View | `v_features_by_tab` | 20件 | タブ順 × 機能一覧の結合ビュー |
| View | `v_quick_questions_active` | 11件 | 有効な質問ナビゲート一覧 |

---

## 2. クイックスタート（3ステップ）

1. **SQLite ファイルを取得する**
   * ポータルのトップページ（`index.html`）または `data/myhome_concierge.sqlite` からファイルをダウンロードします。
2. **PHPRunner でプロジェクトを作成する**
   * 新規プロジェクトを作成し、データベース種別で **SQLite** を選択して `myhome_concierge.sqlite` を指定します。
3. **画面と Master-Detail を設定してビルドする**
   * **メイン画面**: `extension_tabs`（親） ➔ `extension_features`（子）
   * **機能と Q&A**: `extension_features`（親） ➔ `concierge_qa_logs`（子、`feature_id` で紐付け）
   * **Lookup 設定**: `is_active` はチェックボックス、`edition`（公開版 / フル版）や `major_category` はドロップダウンに設定すると使いやすいです。
   * **REST API**: PHPRunner の REST API 設定を有効にすると、そのまま外部ツール（GAS / n8n / 1HTML）からも参照・更新できる母体になります。
