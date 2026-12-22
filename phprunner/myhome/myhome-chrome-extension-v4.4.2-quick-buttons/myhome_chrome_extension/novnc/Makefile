# ------------------------------------------------------------------------------
# 🚀 PoC フルバックアップ＆復旧 Makefile (.config ＆ /tmp プロファイル対応版)
# ------------------------------------------------------------------------------

# 環境変数
HF_TOKEN ?=
BUCKET_NAME ?= kenken999/my-app-storage
LOCAL_DIR ?= ./local
LOCAL_TAR ?= ./local_data.tar.gz
PROFILE_DIR ?= /tmp/chrome_user_data
CONFIG_DIR ?= /root/.config
PROFILE_TAR ?= ./chrome_profile.tar.gz

.PHONY: help pack-local upload-local download-local pack-profile upload-profile save-all restore-all run-vscode-nb run-novnc-nb startup

help:
	@echo "🚀 PoC フルバックアップ＆復旧 コマンド一覧:"
	@echo "  make save-all    - local ＆ Chromeプロファイル(.config含む)をBucketへ保存"
	@echo "  make restore-all - Bucketから local ＆ プロファイルを復元"
	@echo "  make startup     - 復元 ➔ noVNC起動 ➔ VS Code起動を一発実行"

# 📌 1. local フォルダを圧縮
pack-local:
	@echo "📦 [Pack] local フォルダをアーカイブ化中..."
	mkdir -p $(LOCAL_DIR)
	tar -czf $(LOCAL_TAR) -C $(LOCAL_DIR) .
	@echo "✅ $(LOCAL_TAR) 作成完了！"

# 📌 2. local アーカイブを Bucket へ送信
upload-local: pack-local
	@echo "📤 [Upload] local アーカイブを Bucket へ送信中..."
	HF_TOKEN=$(HF_TOKEN) hf buckets cp $(LOCAL_TAR) hf://buckets/$(BUCKET_NAME)/local_data.tar.gz

# 📌 3. Bucket から local アーカイブをダウンロード＆解凍（初回空でも止まらない）
download-local:
	@echo "📥 [Download] local アーカイブを取得中..."
	mkdir -p $(LOCAL_DIR)
	@if HF_TOKEN=$(HF_TOKEN) hf buckets cp hf://buckets/$(BUCKET_NAME)/local_data.tar.gz $(LOCAL_TAR); then \
		tar -xzf $(LOCAL_TAR) -C $(LOCAL_DIR); \
		echo "✅ local フォルダの復元完了！"; \
	else \
		echo "⚠️ Bucket に local_data.tar.gz がまだ無いのでスキップします（初回起動）"; \
	fi

# 📌 4. Chrome プロファイル（/tmp）および /root/.config 設定を一括圧縮＆アップロード
pack-profile:
	@echo "📦 [Pack] Chromeプロファイル ＆ .config 設定をアーカイブ化中..."
	mkdir -p $(PROFILE_DIR) $(CONFIG_DIR)
	rm -f $(PROFILE_DIR)/Singleton* $(PROFILE_DIR)/*lock*
	tar -czf $(PROFILE_TAR) -C /tmp chrome_user_data -C /root .config
	@echo "✅ $(PROFILE_TAR) 作成完了！"

upload-profile: pack-profile
	@echo "📤 [Upload] プロファイル＆設定アーカイブを Bucket へ送信中..."
	HF_TOKEN=$(HF_TOKEN) hf buckets cp $(PROFILE_TAR) hf://buckets/$(BUCKET_NAME)/chrome_profile.tar.gz

# 📌 5. 一括保存（local ＆ 全プロファイル・設定を送信）
save-all: upload-local upload-profile
	@echo "🎉 すべてのデータおよび設定アーカイブの保存が完了しました！"

# 📌 6. 一括復元（Bucket から取得して /tmp および /root へ解凍）
restore-all: download-local
	@echo "🚚 [Restore] プロファイルおよび .config 設定を解凍復元中..."
	mkdir -p $(PROFILE_DIR) $(CONFIG_DIR)
	@if HF_TOKEN=$(HF_TOKEN) hf buckets cp hf://buckets/$(BUCKET_NAME)/chrome_profile.tar.gz $(PROFILE_TAR); then \
		tar -xzf $(PROFILE_TAR) -C /tmp chrome_user_data; \
		tar -xzf $(PROFILE_TAR) -C /root .config; \
		echo "🎉 すべてのデータおよび設定の復元が完了しました！"; \
	else \
		echo "⚠️ Bucket に chrome_profile.tar.gz がまだ無いのでスキップします（初回起動）"; \
	fi

# 📌 ipynb ファイルの一括全自動実行（!シェルコマンドも subprocess で実行、%マジックは除外）
run-vscode-nb:
	@echo "🚀 local/vscode.ipynb を全自動実行中..."
	python3 -c "import json, subprocess; nb = json.load(open('/home/user/app/local/vscode.ipynb')); [exec('\n'.join([('subprocess.run(' + repr(l.strip()[1:]) + ', shell=True, check=True)' if l.strip().startswith('!') else l) for l in ''.join(c['source']).split('\n') if not l.strip().startswith('%')])) for c in nb['cells'] if c['cell_type'] == 'code']"
	@echo "✅ vscode.ipynb の実行が完了しました！"

# 📌 novnc.ipynb の全自動実行
run-novnc-nb:
	@echo "🌐 novnc.ipynb を全自動実行中..."
	python3 -c "import json, subprocess; nb = json.load(open('/home/user/app/novnc.ipynb')); [exec('\n'.join([('subprocess.run(' + repr(l.strip()[1:]) + ', shell=True, check=True)' if l.strip().startswith('!') else l) for l in ''.join(c['source']).split('\n') if not l.strip().startswith('%')])) for c in nb['cells'] if c['cell_type'] == 'code']"
	@echo "✅ noVNC サーバー＆トンネルが起動しました！"

# 🚀 究極の一発起動コマンド（復元 ➔ noVNC起動 ➔ Chrome & VS Code 起動）
startup: restore-all run-novnc-nb run-vscode-nb
	@echo "🎉 【全自動完了】データ復元、noVNC、Chrome、VS Code の全システムが起動完了しました！"
