# 🚀 GitHub 公開＆GitHub Pages 公開手順

このフォルダをそのまま GitHub リポジトリへアップロードして公開する手順です。

## 1. 事前準備（1HTML の配置）
Studio パネルで生成された **「MYHOME 基本セット（公開用 1HTML 統合デモ）」** をダウンロードし、ファイル名を `index.html` にして `01_1html_demo/index.html` に配置してください。

## 2. Git 初期化 ＆ Push コマンド

```bash
cd myhome-basic-kit-public
git init
git add .
git commit -m "Initial commit: MYHOME Basic Kit (Public)"
git branch -M main
git remote add origin https://github.com/<あなたのアカウント名>/<リポジトリ名>.git
git push -u origin main
```

## 3. GitHub Pages で 1HTML デモを公開する
1. GitHub リポジトリの **Settings > Pages** を開きます。
2. **Source** で `Deploy from a branch`、Branch に `main` / `/ (root)` を選択して Save します。
3. 数分後に `https://<あなたのアカウント名>.github.io/<リポジトリ名>/01_1html_demo/` で 1HTML デモが公開されます。
