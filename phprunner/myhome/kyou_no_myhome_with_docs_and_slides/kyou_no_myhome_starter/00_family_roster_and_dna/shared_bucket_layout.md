# 🪣 共通バケット（shared_bucket/）構成ルール

バケット自体は全員共通の1つ（`shared_bucket/`）を使用し、内部のフォルダで子ども別・役割別に分離します。

## 標準ディレクトリ構成

```text
shared_bucket/
├── goals.md          ← 総監督（人間）専用の北極星（KGI / KPI）
├── team.md           ← 組織図・担当テーブル・変更理由ログ（編集長Gemiが統合管理）
├── agents/           ← 各子どもの説明書・DNA（gemiA.md / gemiB.md / gemiC.md ...）
├── data/             ← 子ども別の成果物・Parquet/JSON置き場（data/gemiA/ ... data/gemiC/）
└── n8n_knowledge/    ← n8nプラグインJSONやサマリー（連携する場合）
```

## 運用の安全ルール
1. **書き込み競合の防止**: 各子どもエージェントは `team.md` を直接上書きせず、変更提案や作業メモを自分の個体フォルダ（`data/<role>/` 等）へ出力します。最終的に編集長（Gemi）が `team.md` へ反映します。
2. **寝ている子を起こさない共有**: 他のメンバーが `data/<role>/` に置いた最新データは、各自の DuckDB 等から直接クエリして参照できます。
