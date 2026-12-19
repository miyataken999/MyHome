# 🏠 ほっこりMYHOMEリビング：GitHub CSV × DuckDB推論 × 画像＆音声スターターセット

ばかでかいLLMを使わずに、**GitHubに置いたCSVと画像**をブラウザ内の **DuckDB-Wasm** にマウントして、
3つのモード（`work` / `simoneta` / `night`）で会話・SQL推論・画像切替・音声発話をテストできる一式です。

## 📦 同梱ファイル
- `gemi_kotatsu_scenarios.csv` : 3モード対応の会話・SQL・アクションシナリオCSV（UTF-8 BOM付き・Excel/GSS編集OK）
- `images/` : シナリオ内で使用するGemiのリビング・こたつ・浴衣・ツンデレ画像（12枚）
- `gas/Code.gs` : GAS Webアプリ（Googleサイト埋め込み）＆ GSSサイドバー＆ Workspace Studio連携用サンプルコード

## 🚀 GitHubにアップしてテストする手順

1. **GitHubリポジトリにそのままアップロード**
   このフォルダの中身（`gemi_kotatsu_scenarios.csv` と `images/` フォルダ）をGitHubリポジトリにプッシュします。

2. **CSVのRaw URLをコピー**
   GitHub上で `gemi_kotatsu_scenarios.csv` を開き、**[Raw]** ボタンを押したときのURLをコピーします。
   例：`https://raw.githubusercontent.com/<ユーザー名>/<リポジトリ名>/main/gemi_kotatsu_scenarios.csv`

3. **画像もGitHubからそのまま読める！（重要）**
   `images/` フォルダも同じリポジトリに置いておけば、画像のベースURLを以下に設定するだけで、CSVの `image_name` 列に合わせて画像が自動で切り替わります！
   例：`https://raw.githubusercontent.com/<ユーザー名>/<リポジトリ名>/main/images/`
   ※GitHub Pagesを公開している場合は `https://<ユーザー名>.github.io/<リポジトリ名>/images/` でもOKです。

4. **Studioの「ほっこりMYHOMEリビング（GitHub CSV×DuckDB推論×画像＆音声チャット）」でマウント**
   - リビング画面の設定欄に **CSVのRaw URL** と **画像ベースURL** を貼って「ロード（マウント）」を押すだけ！
   - そのままチャットで「おはよう」「DuckDB」「熱い」「点検」「疲れた」などを打つと、DuckDBのSQL推論でGemiの画像・声・返事が切り替わります。

## 🦆 Chrome拡張機能（MYHOMEコンソール）でのSQLテスト例
拡張機能の「📄 CSV読込」から `gemi_kotatsu_scenarios.csv` を読み込んだあと、SQL欄で以下を実行して推論テストができます：

```sql
-- キーワード一致で応答と画像を引く例
SELECT mode, mood, image_name, reply_text, action_type
FROM gemi_kotatsu_scenarios
WHERE mode = 'night'
  AND '今夜は点検しようかな' LIKE '%' || keyword || '%'
LIMIT 1;
```
