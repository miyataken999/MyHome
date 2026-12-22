/* supabase_sync_plugin.js — MyHome Chrome Extension v4.0.15
 * chrome.storage.local と localStorage の全データを Supabase へ丸ごと保存・ロードするプラグイン
 */
(function () {
  const DEFAULT_SNAPSHOT_TABLE = "myhome_extension_snapshots";
  const DEFAULT_PROFILE_ID = "default";
  const CONFIG_STORAGE_KEY = "myhome_ext_config_v2";
  const SECRET_CONFIG_FIELDS = [
    "geminiKey",
    "sbKey",
    "ghToken",
    "hfToken",
    "n8nApiKey",
    "gasClientSecret",
    "gasRefreshToken",
    "oauthClientSecret",
    "oauthRefreshToken"
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function setSyncStatus(msg, isOk = true) {
    const el = $("sbFullSyncStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isOk ? "#047857" : "#b91c1c";
  }

  function getSnapshotTableName() {
    const raw = ($("sbSnapshotTable")?.value || DEFAULT_SNAPSHOT_TABLE).trim();
    return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(raw) ? raw : DEFAULT_SNAPSHOT_TABLE;
  }

  function getProfileId() {
    const raw = ($("sbSnapshotProfileId")?.value || DEFAULT_PROFILE_ID).trim();
    return raw || DEFAULT_PROFILE_ID;
  }

  function buildCreateTableSql(tableName) {
    return `CREATE TABLE IF NOT EXISTS public.${tableName} (
  id text PRIMARY KEY,
  profile_name text NOT NULL DEFAULT 'default',
  app_version text,
  item_count integer DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);`;
  }

  async function getSupabaseConn() {
    const stored = await new Promise((resolve) => {
      chrome.storage.local.get([CONFIG_STORAGE_KEY], (res) => resolve(res?.[CONFIG_STORAGE_KEY] || {}));
    });
    const useSupabaseEl = $("cfgUseSupabaseCheck");
    const useSupabase = useSupabaseEl ? Boolean(useSupabaseEl.checked) : Boolean(stored.useSupabase);
    const sbUrl = ($("cfgSbUrl")?.value || stored.sbUrl || "").trim().replace(/\/+$/, "");
    const sbKey = ($("cfgSbKey")?.value || stored.sbKey || "").trim();

    if (!useSupabase) {
      throw new Error("Supabase外部接続がOFFです。「🗄️ Supabase 接続設定」の『⚡ Supabase 外部接続を有効にする』をONにしてください。");
    }
    if (!sbUrl || !sbKey) {
      throw new Error("Supabase URL と API Key を「🗄️ Supabase 接続設定」に入力してください。");
    }
    return { sbUrl, sbKey };
  }

  async function execSupabaseSql(conn, queryText) {
    const endpoint = `${conn.sbUrl}/rest/v1/rpc/exec_sql`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      },
      body: JSON.stringify({ query: queryText })
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`exec_sql HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    try {
      return text ? JSON.parse(text) : [];
    } catch (_) {
      return text;
    }
  }

  async function ensureSnapshotTable(conn, tableName) {
    const ddl = buildCreateTableSql(tableName);
    await execSupabaseSql(conn, ddl);
  }

  function sanitizeConfigObject(cfgObj, includeSecrets) {
    if (!cfgObj || typeof cfgObj !== "object") return cfgObj;
    const copy = JSON.parse(JSON.stringify(cfgObj));
    if (!includeSecrets) {
      SECRET_CONFIG_FIELDS.forEach((field) => {
        if (field in copy) {
          delete copy[field];
        }
      });
    }
    return copy;
  }

  async function collectAllExtensionData(includeSecrets) {
    const chromeData = await new Promise((resolve) => {
      chrome.storage.local.get(null, (items) => resolve(items || {}));
    });

    const cleanChrome = {};
    Object.keys(chromeData).forEach((key) => {
      if (key === CONFIG_STORAGE_KEY) {
        cleanChrome[key] = sanitizeConfigObject(chromeData[key], includeSecrets);
      } else if (key === "myhome_appsheet_profiles_v1" && !includeSecrets && chromeData[key] && Array.isArray(chromeData[key].apps)) {
        const copyAs = JSON.parse(JSON.stringify(chromeData[key]));
        copyAs.apps.forEach((a) => { if (a && "accessKey" in a) a.accessKey = ""; });
        cleanChrome[key] = copyAs;
      } else {
        cleanChrome[key] = chromeData[key];
      }
    });

    const localData = {};
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) {
          localData[k] = window.localStorage.getItem(k);
        }
      }
    } catch (_) {}

    const manifestVersion = chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : "4.0.15";
    const chromeKeys = Object.keys(cleanChrome);
    const localKeys = Object.keys(localData);

    return {
      format: "myhome_extension_full_snapshot_v1",
      app_version: manifestVersion,
      exported_at: new Date().toISOString(),
      includes_secrets: Boolean(includeSecrets),
      stats: {
        chrome_storage_keys: chromeKeys.length,
        local_storage_keys: localKeys.length
      },
      chrome_storage_local: cleanChrome,
      local_storage: localData
    };
  }

  async function upsertSnapshotRest(conn, tableName, rowPayload) {
    const endpoint = `${conn.sbUrl}/rest/v1/${encodeURIComponent(tableName)}?on_conflict=id`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify(rowPayload)
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  }

  async function fetchSnapshotsRest(conn, tableName, profileId = "") {
    const filter = profileId
      ? `?id=eq.${encodeURIComponent(profileId)}&select=id,profile_name,app_version,item_count,payload,updated_at`
      : `?select=id,profile_name,app_version,item_count,updated_at&order=updated_at.desc&limit=20`;
    const endpoint = `${conn.sbUrl}/rest/v1/${encodeURIComponent(tableName)}${filter}`;
    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`
      }
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  }

  async function handleCreateSnapshotTable() {
    const tableName = getSnapshotTableName();
    setSyncStatus(`⏳ テーブル "${tableName}" を作成中...`, true);
    try {
      const conn = await getSupabaseConn();
      await ensureSnapshotTable(conn, tableName);
      setSyncStatus(`✅ テーブル "${tableName}" の準備が完了しました！`, true);
    } catch (err) {
      setSyncStatus(`❌ テーブル作成エラー: ${err.message}`, false);
    }
  }

  async function handleSaveAllToSupabase() {
    const btn = $("sbSaveAllBtn");
    if (btn) btn.disabled = true;
    const tableName = getSnapshotTableName();
    const profileId = getProfileId();
    const includeSecrets = Boolean($("sbSyncIncludeSecretsCheck")?.checked);

    setSyncStatus(`⏳ 全データを収集して Supabase ("${tableName}" / id="${profileId}") へ保存中...`, true);

    try {
      const conn = await getSupabaseConn();
      const snapshot = await collectAllExtensionData(includeSecrets);
      const itemCount =
        (snapshot.stats?.chrome_storage_keys || 0) + (snapshot.stats?.local_storage_keys || 0);
      const row = {
        id: profileId,
        profile_name: profileId,
        app_version: snapshot.app_version,
        item_count: itemCount,
        payload: snapshot,
        updated_at: new Date().toISOString()
      };

      let result = await upsertSnapshotRest(conn, tableName, row);

      // テーブル未作成(42P01 / 404)の場合は exec_sql で自動作成してリトライ
      if (!result.ok && (result.status === 404 || result.text.includes("42P01") || result.text.includes("does not exist"))) {
        setSyncStatus(`⏳ テーブル "${tableName}" が未作成のため自動作成してリトライ中...`, true);
        await ensureSnapshotTable(conn, tableName);
        result = await upsertSnapshotRest(conn, tableName, row);
      }

      if (!result.ok) {
        throw new Error(`HTTP ${result.status}: ${result.text.slice(0, 240)}`);
      }

      const sizeKb = (new Blob([JSON.stringify(snapshot)]).size / 1024).toFixed(1);
      setSyncStatus(
        `✅ Supabase へ全データ保存完了！ (id="${profileId}", ${itemCount}キー / ${sizeKb} KB, 秘密鍵=${includeSecrets ? "含む" : "除外"})`,
        true
      );
      await handleListSnapshots(true);
    } catch (err) {
      setSyncStatus(`❌ 保存エラー: ${err.message}`, false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function applySnapshotData(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      throw new Error("スナップショットデータが不正です。");
    }
    const incomingChrome = snapshot.chrome_storage_local || {};
    const incomingLocal = snapshot.local_storage || {};

    // 現在のSupabase接続設定を保護（復元データが空または未設定でも接続が切れないようにする）
    const currentRes = await new Promise((resolve) => {
      chrome.storage.local.get([CONFIG_STORAGE_KEY], (res) => resolve(res || {}));
    });
    const currentCfg = currentRes[CONFIG_STORAGE_KEY] || {};

    const toSetChrome = { ...incomingChrome };
    if (toSetChrome[CONFIG_STORAGE_KEY] || Object.keys(currentCfg).length > 0) {
      const mergedCfg = {
        ...currentCfg,
        ...(toSetChrome[CONFIG_STORAGE_KEY] || {})
      };
      // 秘密鍵が含まれていないスナップショットの場合はローカル既存の秘密鍵を維持
      SECRET_CONFIG_FIELDS.forEach((field) => {
        if (!mergedCfg[field] && currentCfg[field]) {
          mergedCfg[field] = currentCfg[field];
        }
      });
      if (currentCfg.sbUrl && !mergedCfg.sbUrl) mergedCfg.sbUrl = currentCfg.sbUrl;
      if (currentCfg.sbKey && !mergedCfg.sbKey) mergedCfg.sbKey = currentCfg.sbKey;
      mergedCfg.useSupabase = true;
      toSetChrome[CONFIG_STORAGE_KEY] = mergedCfg;
    }

    if (Object.keys(toSetChrome).length > 0) {
      await new Promise((resolve, reject) => {
        chrome.storage.local.set(toSetChrome, () => {
          if (chrome.runtime?.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve();
          }
        });
      });
    }

    try {
      Object.keys(incomingLocal).forEach((k) => {
        if (incomingLocal[k] !== null && incomingLocal[k] !== undefined) {
          window.localStorage.setItem(k, String(incomingLocal[k]));
        }
      });
    } catch (_) {}

    return {
      chromeCount: Object.keys(toSetChrome).length,
      localCount: Object.keys(incomingLocal).length
    };
  }

  async function handleLoadAllFromSupabase(targetProfileId) {
    const btn = $("sbLoadAllBtn");
    if (btn) btn.disabled = true;
    const tableName = getSnapshotTableName();
    const profileId = targetProfileId || getProfileId();

    setSyncStatus(`⏳ Supabase ("${tableName}" / id="${profileId}") からデータを取得中...`, true);

    try {
      const conn = await getSupabaseConn();
      const res = await fetchSnapshotsRest(conn, tableName, profileId);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.text.slice(0, 240)}`);
      }
      const rows = res.text ? JSON.parse(res.text) : [];
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error(`id="${profileId}" の保存データが見つかりませんでした。`);
      }

      const row = rows[0];
      const snapshot = typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload;
      const stats = snapshot?.stats || {};
      const updatedAt = row.updated_at ? new Date(row.updated_at).toLocaleString("ja-JP") : "-";

      const ok = window.confirm(
        `Supabase からデータを復元しますか？\n\n` +
        `・プロファイルID: ${row.id}\n` +
        `・更新日時: ${updatedAt}\n` +
        `・拡張機能Version: ${row.app_version || "-"}\n` +
        `・chrome.storage.local: ${stats.chrome_storage_keys ?? Object.keys(snapshot?.chrome_storage_local || {}).length} キー\n` +
        `・localStorage: ${stats.local_storage_keys ?? Object.keys(snapshot?.local_storage || {}).length} キー\n\n` +
        `※復元後、すべての画面に反映するためサイドパネルを再読み込みします。`
      );
      if (!ok) {
        setSyncStatus("ℹ️ 復元をキャンセルしました。", true);
        return;
      }

      const applied = await applySnapshotData(snapshot);
      setSyncStatus(
        `✅ 復元完了！ (chrome.storage=${applied.chromeCount}件, localStorage=${applied.localCount}件) 画面を再読み込みします...`,
        true
      );
      setTimeout(() => {
        window.location.reload();
      }, 700);
    } catch (err) {
      setSyncStatus(`❌ 読込・復元エラー: ${err.message}`, false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleListSnapshots(silentOnEmpty = false) {
    const listEl = $("sbSnapshotList");
    const tableName = getSnapshotTableName();
    if (!silentOnEmpty) {
      setSyncStatus(`⏳ "${tableName}" の保存済み一覧を取得中...`, true);
    }
    try {
      const conn = await getSupabaseConn();
      const res = await fetchSnapshotsRest(conn, tableName, "");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.text.slice(0, 200)}`);
      }
      const rows = res.text ? JSON.parse(res.text) : [];
      if (listEl) {
        listEl.innerHTML = "";
        if (!Array.isArray(rows) || rows.length === 0) {
          listEl.innerHTML = '<div style="font-size:11px; color:var(--muted);">（保存済みスナップショットはまだありません）</div>';
        } else {
          rows.forEach((r) => {
            const item = document.createElement("div");
            item.style.cssText =
              "display:flex; justify-content:space-between; align-items:center; gap:6px; padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; font-size:11px;";
            const left = document.createElement("div");
            const dt = r.updated_at ? new Date(r.updated_at).toLocaleString("ja-JP") : "-";
            left.innerHTML = `<strong>${escapeHtml(r.id)}</strong> <span style="color:#64748b;">(v${escapeHtml(r.app_version || "?")} / ${r.item_count ?? 0}キー / ${escapeHtml(dt)})</span>`;

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-primary btn-xs";
            btn.textContent = "📥 復元";
            btn.addEventListener("click", () => {
              if ($("sbSnapshotProfileId")) $("sbSnapshotProfileId").value = r.id;
              handleLoadAllFromSupabase(r.id);
            });

            item.appendChild(left);
            item.appendChild(btn);
            listEl.appendChild(item);
          });
        }
      }
      if (!silentOnEmpty) {
        setSyncStatus(`✅ ${rows.length} 件の保存済みスナップショットを取得しました。`, true);
      }
    } catch (err) {
      if (!silentOnEmpty) {
        setSyncStatus(`❌ 一覧取得エラー: ${err.message}`, false);
      }
    }
  }

  function handleCopyDdl() {
    const ddl = buildCreateTableSql(getSnapshotTableName());
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ddl).then(() => {
        setSyncStatus("📋 テーブル作成用 SQL (DDL) をクリップボードにコピーしました。", true);
      }).catch(() => {
        setSyncStatus("❌ クリップボードへのコピーに失敗しました。", false);
      });
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initSupabaseFullSync() {
    $("sbCreateSnapshotTableBtn")?.addEventListener("click", handleCreateSnapshotTable);
    $("sbCopySnapshotDdlBtn")?.addEventListener("click", handleCopyDdl);
    $("sbSaveAllBtn")?.addEventListener("click", handleSaveAllToSupabase);
    $("sbLoadAllBtn")?.addEventListener("click", () => handleLoadAllFromSupabase());
    $("sbListSnapshotsBtn")?.addEventListener("click", () => handleListSnapshots(false));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSupabaseFullSync);
  } else {
    initSupabaseFullSync();
  }
})();
