# 👶 メンバー紹介：子どもエージェントたち & 司書・右脳

## ⚡ Gemai（右脳・実行パートナー）
- 会話の文脈から「次に押すべき操作ボタン」を提示し、業務ナビゲートと画面の即時起動を担う。

## 📚 Gemi in NotebookLM（6人目・司書）
- これまでの設計書・会話・GSS/GAS の知恵を整理し、誰にでもわかる資料（動画・インフォグラフィック・スライド・辞書）へ翻訳する。

## 👶 単機能子どもエージェント（Supabase 1テーブル＝1個体）
| 名前 | 役割 | 主な道具 |
| :--- | :--- | :--- |
| **`gemiA`** | 調査・要件整理・フロント窓口 | Supabase, Gemini, SoW |
| **`gemiB`** | n8n プラグイン設計・実装 | n8n, DuckDB, Parquet |
| **`gemiC`** | GAS・Google Workspace・データ集計 | GAS, Sheets, DuckDB |
| **`audit_guard`** | メール・Webhook 監査と自爆/搾取検知 | DuckDB, Gemini-Flash, GmailAPI |
| **`duck_reporter`** | GSS × DuckDB 集計レポート作成 | GSS, DuckDB-Wasm, SQL |

※ すべての子どもは `hop_count <= 4` の安全装置と、秘密鍵非露出の DNA を継承して稼働します。
