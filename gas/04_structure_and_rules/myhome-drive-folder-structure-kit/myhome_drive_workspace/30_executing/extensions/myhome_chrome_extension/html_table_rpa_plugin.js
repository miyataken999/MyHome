/* ==================== 🌐 現HTML→DuckDBテーブル作成 ＆ 🧩 画面埋め込みRPAセット (v4.1.3) ==================== */
(function () {
  const MAPPING_STORAGE_KEY = "myhome_html_rpa_mappings_v1";
  let cachedMappings = {};

  function escapeHtml(raw) {
    return String(raw == null ? "" : raw)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeIdent(raw, fallback = "col") {
    let s = String(raw || "")
      .trim()
      .replace(/[\s\-\/\\.,:;!?()\[\]{}'"<>`~@#$%^&*+=|]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!s) s = fallback;
    if (/^[0-9]/.test(s)) s = `f_${s}`;
    return s.slice(0, 48);
  }

  function notifySql(msg, isOk = true) {
    if (typeof showStatusBar === "function") {
      showStatusBar("sqlStatus", msg, isOk);
    }
  }

  function loadMappings() {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) {
        resolve(cachedMappings);
        return;
      }
      chrome.storage.local.get([MAPPING_STORAGE_KEY], (res) => {
        cachedMappings = (res && res[MAPPING_STORAGE_KEY] && typeof res[MAPPING_STORAGE_KEY] === "object")
          ? res[MAPPING_STORAGE_KEY]
          : {};
        resolve(cachedMappings);
      });
    });
  }

  function saveMappings() {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) {
        resolve();
        return;
      }
      chrome.storage.local.set({ [MAPPING_STORAGE_KEY]: cachedMappings }, () => resolve());
    });
  }

  async function getActiveHttpTab() {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || !/^https?:\/\//i.test(tab.url || "")) {
      throw new Error("http(s) のWebページを開いた状態で実行してね");
    }
    return tab;
  }

  function suggestTableName(urlStr, titleStr) {
    try {
      const u = new URL(urlStr);
      const hostPart = u.hostname.replace(/^www\./i, "").split(".")[0] || "page";
      const pathPart = u.pathname.split("/").filter(Boolean).slice(-1)[0] || "form";
      return sanitizeIdent(`html_${hostPart}_${pathPart}`, "html_page_form").toLowerCase();
    } catch (_) {
      return sanitizeIdent(`html_${titleStr || "page"}`, "html_page_form").toLowerCase();
    }
  }

  /* ==================== 1. 現画面のHTMLスキャン → DuckDBテーブル自動作成 ==================== */
  async function scanAndCreateTableFromActiveTab() {
    try {
      const tab = await getActiveHttpTab();
      notifySql("⏳ 現画面のHTMLから入力欄をスキャン中...", true);

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const cssEscape = (str) => {
            if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(str);
            return String(str).replace(/([^\w-])/g, "\\$1");
          };

          const buildSelector = (el) => {
            if (el.id) {
              const idSel = `#${cssEscape(el.id)}`;
              if (document.querySelectorAll(idSel).length === 1) return idSel;
            }
            const tag = el.tagName.toLowerCase();
            const name = el.getAttribute("name");
            if (name) {
              const cand = `${tag}[name="${name.replace(/"/g, '\\"')}"]`;
              if (document.querySelectorAll(cand).length === 1) return cand;
            }
            const parts = [];
            let cur = el;
            while (cur && cur.nodeType === 1 && cur.tagName.toLowerCase() !== "html") {
              let part = cur.tagName.toLowerCase();
              if (cur.id) {
                part = `#${cssEscape(cur.id)}`;
                parts.unshift(part);
                break;
              }
              const parent = cur.parentElement;
              if (parent) {
                const siblings = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
                if (siblings.length > 1) {
                  part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
                }
              }
              parts.unshift(part);
              cur = parent;
            }
            return parts.join(" > ");
          };

          const isVisible = (el) => {
            const st = window.getComputedStyle(el);
            if (!st || st.display === "none" || st.visibility === "hidden") return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          };

          const findLabelText = (el) => {
            if (el.id) {
              const lbl = document.querySelector(`label[for="${cssEscape(el.id)}"]`);
              if (lbl && lbl.innerText) return lbl.innerText.trim().replace(/\s+/g, " ");
            }
            const parentLbl = el.closest("label");
            if (parentLbl && parentLbl.innerText) {
              const txt = parentLbl.innerText.trim().replace(/\s+/g, " ");
              if (txt.length <= 60) return txt;
            }
            const aria = el.getAttribute("aria-label") || "";
            if (aria.trim()) return aria.trim();
            const ph = el.getAttribute("placeholder") || "";
            if (ph.trim()) return ph.trim();
            const prev = el.previousElementSibling;
            if (prev && prev.innerText && prev.innerText.trim().length <= 40) {
              return prev.innerText.trim().replace(/\s+/g, " ");
            }
            return el.getAttribute("name") || el.id || el.tagName.toLowerCase();
          };

          const nodes = Array.from(document.querySelectorAll("input, textarea, select"));
          const fields = [];
          const seenSelectors = new Set();

          for (const el of nodes) {
            if (el.closest("#myhome-table-embed-rpa-host") || el.closest("#myhome-auto-form-popup-host")) continue;
            const tag = el.tagName.toLowerCase();
            const type = (el.getAttribute("type") || (tag === "textarea" ? "textarea" : tag === "select" ? "select" : "text")).toLowerCase();
            if (["hidden", "submit", "button", "image", "file", "reset"].includes(type)) continue;
            if (!isVisible(el)) continue;

            const selector = buildSelector(el);
            if (!selector || seenSelectors.has(selector)) continue;
            seenSelectors.add(selector);

            let currentValue = "";
            if (type === "checkbox") {
              currentValue = el.checked ? (el.value && el.value !== "on" ? el.value : "true") : "false";
            } else if (type === "radio") {
              if (!el.checked) continue;
              currentValue = el.value || "";
            } else {
              currentValue = el.value != null ? String(el.value) : "";
            }

            const label = findLabelText(el);
            fields.push({
              selector,
              label: String(label || "").slice(0, 60),
              name: el.getAttribute("name") || "",
              id: el.id || "",
              placeholder: el.getAttribute("placeholder") || "",
              tag,
              inputType: type,
              currentValue: String(currentValue || "").slice(0, 300)
            });
            if (fields.length >= 40) break;
          }

          return {
            title: document.title || "",
            url: location.href,
            fields
          };
        }
      });

      const scanned = results && results[0] && results[0].result;
      if (!scanned || !Array.isArray(scanned.fields) || scanned.fields.length === 0) {
        notifySql("⚠️ このページから取得できる入力欄（input / textarea / select）が見つからなかったよ。", false);
        return;
      }

      const defaultTblName = suggestTableName(scanned.url, scanned.title);
      const usedCols = new Set();
      const preparedFields = scanned.fields.map((f, idx) => {
        let base = sanitizeIdent(f.name || f.id || f.label, `col_${idx + 1}`);
        let col = base;
        let seq = 2;
        while (usedCols.has(col)) {
          col = `${base}_${seq++}`;
        }
        usedCols.add(col);
        return { ...f, col };
      });

      const rowsHtml = preparedFields.map((f, i) => `
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:4px 6px; text-align:center;">
            <input type="checkbox" class="hrpa-col-chk" data-idx="${i}" checked />
          </td>
          <td style="padding:4px 6px;">
            <input type="text" class="hrpa-col-name" data-idx="${i}" value="${escapeHtml(f.col)}" style="width:120px; font-size:11px; padding:2px 5px; border:1px solid #cbd5e1; border-radius:4px; font-family:monospace;" />
          </td>
          <td style="padding:4px 6px; font-size:11px; color:#334155;">${escapeHtml(f.label)}</td>
          <td style="padding:4px 6px; font-size:10px; color:#64748b; font-family:monospace; max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(f.selector)}">${escapeHtml(f.selector)}</td>
        </tr>
      `).join("");

      const bodyHtml = `
        <div style="font-size:11.5px; line-height:1.5;">
          <p style="margin:0 0 6px;">🌐 <strong>${escapeHtml(scanned.title || scanned.url)}</strong> から <strong>${preparedFields.length}個</strong> の入力欄を検出したよ！</p>
          <div style="margin-bottom:8px;">
            <label style="display:block; font-weight:700; font-size:11px; margin-bottom:2px;">🦆 作成するDuckDBテーブル名</label>
            <input id="hrpaTableNameInput" type="text" value="${escapeHtml(defaultTblName)}" style="width:100%; box-sizing:border-box; padding:5px 8px; border:1px solid #94a3b8; border-radius:6px; font-family:monospace; font-size:12px;" />
          </div>
          <label style="display:flex; align-items:center; gap:6px; font-size:11px; margin-bottom:8px; cursor:pointer;">
            <input id="hrpaInsertInitialRowChk" type="checkbox" checked />
            <span>現在の入力値（またはサンプル行）を <strong>1行目</strong> として登録する</span>
          </label>
          <label style="display:flex; align-items:center; gap:6px; font-size:11px; margin-bottom:8px; cursor:pointer;">
            <input id="hrpaSyncSupabaseChk" type="checkbox" ${window.myhomeSupabaseSyncHelper && window.myhomeSupabaseSyncHelper.isSupabaseConfigured() ? "checked" : ""} />
            <span>☁️ <strong>Supabase</strong> にも同名テーブルを作成＆初期登録する</span>
          </label>
          <div style="max-height:220px; overflow:auto; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">
            <table style="width:100%; border-collapse:collapse;">
              <thead style="background:#f8fafc; position:sticky; top:0;">
                <tr style="font-size:10.5px; text-align:left; border-bottom:1px solid #cbd5e1;">
                  <th style="padding:4px 6px; text-align:center;">使う</th>
                  <th style="padding:4px 6px;">列名 (SQL)</th>
                  <th style="padding:4px 6px;">項目ラベル</th>
                  <th style="padding:4px 6px;">CSSセレクター</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;

      const executeCreate = async () => {
        const tblInp = document.getElementById("hrpaTableNameInput");
        const insChk = document.getElementById("hrpaInsertInitialRowChk");
        const tableName = sanitizeIdent(tblInp ? tblInp.value : defaultTblName, defaultTblName);
        const insertInitial = insChk ? insChk.checked : true;

        const selectedFields = [];
        const finalUsed = new Set();
        preparedFields.forEach((f, idx) => {
          const chk = document.querySelector(`.hrpa-col-chk[data-idx="${idx}"]`);
          const nameInp = document.querySelector(`.hrpa-col-name[data-idx="${idx}"]`);
          if (chk && !chk.checked) return;
          let col = sanitizeIdent(nameInp ? nameInp.value : f.col, f.col);
          let seq = 2;
          while (finalUsed.has(col)) col = `${col}_${seq++}`;
          finalUsed.add(col);
          selectedFields.push({
            col,
            selector: f.selector,
            label: f.label,
            tag: f.tag,
            inputType: f.inputType,
            currentValue: f.currentValue
          });
        });

        if (!selectedFields.length) {
          notifySql("⚠️ 少なくとも1つの列を選択してね！", false);
          return;
        }

        if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
          notifySql("❌ ローカルDuckDBエンジンが見つかりません。", false);
          return;
        }

        // 1. DuckDB テーブル作成
        const colDefs = selectedFields.map((f) => `${f.col} VARCHAR`).join(", ");
        const createSql = `CREATE TABLE IF NOT EXISTS ${tableName} (${colDefs});`;
        const createRes = window.myhomeCsvPlugin.tryExecuteLocalCsvSql(createSql);
        if (!createRes) {
          notifySql(`❌ テーブル「${tableName}」の作成に失敗したよ。`, false);
          return;
        }

        // 2. 1行目登録
        if (insertInitial) {
          const rowObj = {};
          selectedFields.forEach((f) => {
            rowObj[f.col] = f.currentValue !== "" ? f.currentValue : "";
          });
          if (typeof window.myhomeCsvPlugin.insertTableRow === "function") {
            window.myhomeCsvPlugin.insertTableRow(tableName, rowObj);
          }
        }

        // 3. マッピング保存 (Storage + DuckDB管理テーブル)
        cachedMappings[tableName] = {
          tableName,
          pageUrl: scanned.url,
          pageTitle: scanned.title,
          updatedAt: new Date().toISOString(),
          fields: selectedFields.map((f) => ({
            col: f.col,
            selector: f.selector,
            label: f.label,
            tag: f.tag,
            inputType: f.inputType
          }))
        };
        await saveMappings();

        // 管理テーブル html_rpa_mappings にも記録
        try {
          window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
            "CREATE TABLE IF NOT EXISTS html_rpa_mappings (table_name VARCHAR, col_name VARCHAR, selector VARCHAR, field_label VARCHAR, page_url VARCHAR, updated_at VARCHAR);"
          );
          const escSql = (v) => `'${String(v || "").replace(/'/g, "''")}'`;
          const nowIso = new Date().toISOString();
          selectedFields.forEach((f) => {
            const insMap = `INSERT INTO html_rpa_mappings (table_name, col_name, selector, field_label, page_url, updated_at) VALUES (${escSql(tableName)}, ${escSql(f.col)}, ${escSql(f.selector)}, ${escSql(f.label)}, ${escSql(scanned.url)}, ${escSql(nowIso)});`;
            window.myhomeCsvPlugin.tryExecuteLocalCsvSql(insMap);
          });
        } catch (_) {}

        const syncSbChk = document.getElementById("hrpaSyncSupabaseChk");
        const shouldSyncSb = Boolean(syncSbChk && syncSbChk.checked);
        let sbMsg = "";
        if (shouldSyncSb) {
          if (window.myhomeSupabaseSyncHelper && typeof window.myhomeSupabaseSyncHelper.syncLocalTableToSupabase === "function") {
            try {
              const sbRes = await window.myhomeSupabaseSyncHelper.syncLocalTableToSupabase(tableName, { syncRows: insertInitial });
              sbMsg = ` ＋ ☁️ Supabase にも作成完了(${sbRes.insertedCount}件)`;
            } catch (sbErr) {
              sbMsg = ` (⚠️ Supabase作成失敗: ${sbErr.message})`;
            }
          }
        }

        if (typeof refreshLocalTableChips === "function") refreshLocalTableChips();
        if (typeof openTableInCrudView === "function") {
          openTableInCrudView("local", tableName);
        }
        notifySql(`🎉 HTMLからテーブル「${tableName}」(${selectedFields.length}列) を作成＆RPA紐づけ完了！${sbMsg}`, true);
      };

      if (typeof openConfirmModal === "function") {
        openConfirmModal("🌐 現画面HTMLからDuckDBテーブル作成", bodyHtml, executeCreate, {
          confirmLabel: "🦆 テーブル作成＆RPA紐づけ",
          showConfirm: true
        });
      } else {
        await executeCreate();
      }
    } catch (err) {
      notifySql(`❌ HTMLスキャンエラー: ${err.message}`, false);
    }
  }

  /* ==================== 2. 選択中テーブルの1行を相手HTMLへセット / 練習ハイライト ==================== */
  async function fillRowIntoActiveTab(tableName, rowObj, practiceOnly = false) {
    try {
      const tab = await getActiveHttpTab();
      await loadMappings();
      const mapping = cachedMappings[tableName];

      const fieldsToSend = mapping && Array.isArray(mapping.fields) && mapping.fields.length
        ? mapping.fields
        : Object.keys(rowObj || {})
            .filter((k) => k !== "__rowIdx")
            .map((k) => ({ col: k, selector: "", label: k }));

      const res = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [fieldsToSend, rowObj || {}, Boolean(practiceOnly)],
        func: (fields, row, isPractice) => {
          const findFallbackEl = (colName) => {
            const key = String(colName || "").toLowerCase();
            if (!key) return null;
            const cands = Array.from(document.querySelectorAll("input, textarea, select"));
            return cands.find((el) => {
              if (el.closest("#myhome-table-embed-rpa-host")) return false;
              const n = (el.getAttribute("name") || "").toLowerCase();
              const id = (el.id || "").toLowerCase();
              const ph = (el.getAttribute("placeholder") || "").toLowerCase();
              return n === key || id === key || n.includes(key) || id.includes(key) || ph.includes(key);
            }) || null;
          };

          const setNativeValue = (el, val) => {
            const tag = el.tagName.toLowerCase();
            const type = (el.getAttribute("type") || "").toLowerCase();
            if (type === "checkbox") {
              el.checked = val === true || /^(true|1|yes|on|はい)$/i.test(String(val || "").trim());
              el.dispatchEvent(new Event("change", { bubbles: true }));
              return;
            }
            if (tag === "select") {
              el.value = String(val == null ? "" : val);
              el.dispatchEvent(new Event("change", { bubbles: true }));
              return;
            }
            const proto = tag === "textarea" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            if (desc && typeof desc.set === "function") {
              desc.set.call(el, String(val == null ? "" : val));
            } else {
              el.value = String(val == null ? "" : val);
            }
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          };

          let matched = 0;
          fields.forEach((f, idx) => {
            let el = null;
            if (f.selector) {
              try { el = document.querySelector(f.selector); } catch (_) {}
            }
            if (!el) el = findFallbackEl(f.col);
            if (!el) return;

            matched++;
            if (idx === 0) {
              try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
            }
            const prevOutline = el.style.outline;
            const prevBg = el.style.backgroundColor;
            if (isPractice) {
              el.style.outline = "3px solid #f59e0b";
              el.style.backgroundColor = "#fef3c7";
            } else {
              const val = row[f.col] !== undefined ? row[f.col] : "";
              setNativeValue(el, val);
              el.style.outline = "3px solid #10b981";
              el.style.backgroundColor = "#d1fae5";
            }
            setTimeout(() => {
              el.style.outline = prevOutline;
              el.style.backgroundColor = prevBg;
            }, 1800);
          });

          return { matched, total: fields.length };
        }
      });

      const info = res && res[0] && res[0].result;
      if (!info || info.matched === 0) {
        notifySql("⚠️ 対象ページ上で一致する入力欄が見つからなかったよ。", false);
      } else if (practiceOnly) {
        notifySql(`✨ 練習ハイライト: ${info.matched}/${info.total} 項目をページ上で光らせたよ！`, true);
      } else {
        notifySql(`⚡ RPAセット完了: ${info.matched}/${info.total} 項目を画面に入力したよ！`, true);
      }
    } catch (err) {
      notifySql(`❌ RPAセットエラー: ${err.message}`, false);
    }
  }

  /* ==================== 3. テーブル選択中 ➔ 画面へ埋め込み＆RPAセット (Shadow DOM) ==================== */
  async function embedTableAndRpaIntoActiveTab(tableName) {
    try {
      if (!tableName) {
        notifySql("⚠️ 先にローカルテーブルを選択してね！", false);
        return;
      }
      const tab = await getActiveHttpTab();
      await loadMappings();

      if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
        notifySql("❌ ローカルDuckDBエンジンが見つかりません。", false);
        return;
      }

      const sqlRes = window.myhomeCsvPlugin.tryExecuteLocalCsvSql(`SELECT * FROM ${tableName} LIMIT 100;`);
      const rows = (sqlRes && Array.isArray(sqlRes.rows)) ? sqlRes.rows : [];
      const cols = (window.myhomeCsvPlugin.getTableColumns && window.myhomeCsvPlugin.getTableColumns(tableName)) || [];
      const mapping = cachedMappings[tableName] || null;
      const fields = mapping && Array.isArray(mapping.fields) && mapping.fields.length
        ? mapping.fields
        : cols.map((c) => ({ col: c, selector: "", label: c }));

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [tableName, cols, rows, fields, Boolean(mapping)],
        func: (tblName, columns, rowList, fieldList, hasExplicitMapping) => {
          const HOST_ID = "myhome-table-embed-rpa-host";
          const prev = document.getElementById(HOST_ID);
          if (prev) prev.remove();

          const host = document.createElement("div");
          host.id = HOST_ID;
          host.style.cssText = "position:fixed; right:16px; bottom:16px; z-index:2147483646; font-family:system-ui,-apple-system,sans-serif;";
          const shadow = host.attachShadow({ mode: "open" });

          const style = document.createElement("style");
          style.textContent = `
            .box { width: 470px; max-width: 94vw; max-height: 76vh; display: flex; flex-direction: column; background: #fffdf9; border: 2px solid #0f766e; border-radius: 12px; box-shadow: 0 12px 32px rgba(15,23,42,0.28); overflow: hidden; color: #1e293b; font-size: 12px; }
            .head { display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: linear-gradient(135deg, #0f766e, #0d9488); color: #fff; cursor: move; user-select: none; }
            .head-title { font-weight: 700; font-size: 12px; display: flex; align-items: center; gap: 6px; }
            .head-btns { display: flex; gap: 4px; }
            .hbtn { background: rgba(255,255,255,0.2); border: none; color: #fff; border-radius: 5px; padding: 2px 7px; cursor: pointer; font-size: 11px; font-weight: 700; }
            .hbtn:hover { background: rgba(255,255,255,0.35); }
            .subbar { display: flex; gap: 6px; align-items: center; padding: 6px 10px; background: #f0fdfa; border-bottom: 1px solid #ccfbf1; flex-wrap: wrap; }
            .search { flex: 1; min-width: 140px; padding: 4px 8px; border: 1px solid #99f6e4; border-radius: 6px; font-size: 11.5px; outline: none; }
            .badge { font-size: 10px; padding: 2px 6px; border-radius: 99px; background: #ccfbf1; color: #0f766e; font-weight: 700; white-space: nowrap; }
            .btn-add-toggle { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer; white-space: nowrap; }
            .btn-add-toggle:hover { background: #1d4ed8; }
            .add-panel { display: none; padding: 8px 10px; background: #eff6ff; border-bottom: 1px solid #bfdbfe; max-height: 240px; overflow: auto; }
            .add-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; margin-bottom: 8px; }
            .add-field { display: flex; flex-direction: column; gap: 2px; font-size: 10.5px; font-weight: 700; color: #1e3a8a; }
            .add-field input { padding: 4px 6px; border: 1px solid #93c5fd; border-radius: 5px; font-size: 11.5px; font-weight: 400; color: #0f172a; background: #fff; }
            .add-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
            .btn-pull { background: #fff; color: #0f766e; border: 1px solid #0f766e; border-radius: 6px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .btn-pull:hover { background: #f0fdfa; }
            .btn-save { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .btn-save:hover { background: #1d4ed8; }
            .btn-cancel { background: #e2e8f0; color: #334155; border: none; border-radius: 6px; padding: 4px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .body { flex: 1; overflow: auto; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
            .row-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 9px; display: flex; flex-direction: column; gap: 5px; }
            .row-card:hover { border-color: #14b8a6; }
            .row-kv { display: flex; flex-wrap: wrap; gap: 4px 8px; font-size: 11px; }
            .kv-item { background: #f8fafc; padding: 2px 6px; border-radius: 4px; border: 1px solid #f1f5f9; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .kv-k { font-weight: 700; color: #475569; margin-right: 3px; }
            .row-actions { display: flex; gap: 6px; justify-content: flex-end; }
            .btn { border: none; border-radius: 6px; padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer; }
            .btn-prac { background: #fef3c7; color: #92400e; }
            .btn-prac:hover { background: #fde68a; }
            .btn-exec { background: #0f766e; color: #fff; }
            .btn-exec:hover { background: #0d9488; }
            .status { padding: 4px 10px; font-size: 10.5px; background: #f8fafc; border-top: 1px solid #e2e8f0; color: #0f766e; min-height: 18px; }
          `;
          shadow.appendChild(style);

          const box = document.createElement("div");
          box.className = "box";

          const head = document.createElement("div");
          head.className = "head";
          head.innerHTML = `
            <div class="head-title">🧩 ${tblName} <span id="rowCountSpan" style="font-weight:400; opacity:0.9;">(${rowList.length}件)</span></div>
            <div class="head-btns">
              <button type="button" class="hbtn" id="minBtn" title="最小化">_</button>
              <button type="button" class="hbtn" id="closeBtn" title="閉じる">✕</button>
            </div>
          `;
          box.appendChild(head);

          const subbar = document.createElement("div");
          subbar.className = "subbar";
          subbar.innerHTML = `
            <input type="text" class="search" id="searchInp" placeholder="🔍 テーブル内を検索..." />
            <span class="badge">${hasExplicitMapping ? "🎯 HTML紐づけ済" : "🔎 自動一致"}</span>
            <button type="button" class="btn-add-toggle" id="toggleAddBtn">➕ 登録</button>
          `;
          box.appendChild(subbar);

          const addPanel = document.createElement("div");
          addPanel.className = "add-panel";
          const addGrid = document.createElement("div");
          addGrid.className = "add-grid";
          const addInputs = {};
          const formCols = columns.length ? columns : fieldList.map((f) => f.col);
          formCols.forEach((colName) => {
            const lbl = document.createElement("label");
            lbl.className = "add-field";
            const matchedField = fieldList.find((f) => f.col === colName);
            lbl.textContent = matchedField && matchedField.label && matchedField.label !== colName
              ? `${colName} (${matchedField.label})`
              : colName;
            const inp = document.createElement("input");
            inp.type = "text";
            inp.placeholder = `${colName} を入力...`;
            addInputs[colName] = inp;
            lbl.appendChild(inp);
            addGrid.appendChild(lbl);
          });
          addPanel.appendChild(addGrid);

          const addActions = document.createElement("div");
          addActions.className = "add-actions";
          addActions.innerHTML = `
            <button type="button" class="btn-pull" id="pullFromPageBtn" title="今このWebページの入力欄に入っている値をフォームへ読み込む">📥 現画面から吸い上げ</button>
            <button type="button" class="btn-save" id="saveRowBtn">✅ DuckDBへ登録</button>
            <button type="button" class="btn-cancel" id="cancelAddBtn">閉じる</button>
          `;
          addPanel.appendChild(addActions);
          box.appendChild(addPanel);

          const body = document.createElement("div");
          body.className = "body";
          box.appendChild(body);

          const statusEl = document.createElement("div");
          statusEl.className = "status";
          statusEl.textContent = "「➕ 登録」で新しい行を追加、行の「⚡ 画面へセット」で自動入力できるよ！";
          box.appendChild(statusEl);

          shadow.appendChild(box);
          document.body.appendChild(host);

          // ドラッグ移動
          let dragging = false, sx = 0, sy = 0, startRight = 16, startBottom = 16;
          head.addEventListener("mousedown", (e) => {
            if (e.target.closest("button")) return;
            dragging = true;
            sx = e.clientX;
            sy = e.clientY;
            startRight = parseInt(host.style.right || "16", 10);
            startBottom = parseInt(host.style.bottom || "16", 10);
          });
          window.addEventListener("mousemove", (e) => {
            if (!dragging) return;
            host.style.right = `${Math.max(4, startRight - (e.clientX - sx))}px`;
            host.style.bottom = `${Math.max(4, startBottom - (e.clientY - sy))}px`;
          });
          window.addEventListener("mouseup", () => { dragging = false; });

          shadow.getElementById("closeBtn").addEventListener("click", () => host.remove());
          let minimized = false;
          shadow.getElementById("minBtn").addEventListener("click", () => {
            minimized = !minimized;
            subbar.style.display = minimized ? "none" : "flex";
            addPanel.style.display = minimized ? "none" : (addOpen ? "block" : "none");
            body.style.display = minimized ? "none" : "flex";
            statusEl.style.display = minimized ? "none" : "block";
          });

          const findFallbackEl = (colName) => {
            const key = String(colName || "").toLowerCase();
            if (!key) return null;
            const cands = Array.from(document.querySelectorAll("input, textarea, select"));
            return cands.find((el) => {
              if (el.closest("#myhome-table-embed-rpa-host")) return false;
              const n = (el.getAttribute("name") || "").toLowerCase();
              const id = (el.id || "").toLowerCase();
              const ph = (el.getAttribute("placeholder") || "").toLowerCase();
              return n === key || id === key || n.includes(key) || id.includes(key) || ph.includes(key);
            }) || null;
          };

          const readElValue = (el) => {
            if (!el) return "";
            const type = (el.getAttribute("type") || "").toLowerCase();
            if (type === "checkbox" || type === "radio") return el.checked ? (el.value || "true") : "";
            return el.value || "";
          };

          let addOpen = rowList.length === 0;
          addPanel.style.display = addOpen ? "block" : "none";

          shadow.getElementById("toggleAddBtn").addEventListener("click", () => {
            addOpen = !addOpen;
            addPanel.style.display = addOpen ? "block" : "none";
          });
          shadow.getElementById("cancelAddBtn").addEventListener("click", () => {
            addOpen = false;
            addPanel.style.display = "none";
          });

          shadow.getElementById("pullFromPageBtn").addEventListener("click", () => {
            let pulled = 0;
            formCols.forEach((colName) => {
              const f = fieldList.find((x) => x.col === colName);
              let el = null;
              if (f && f.selector) {
                try { el = document.querySelector(f.selector); } catch (_) {}
              }
              if (!el) el = findFallbackEl(colName);
              if (el && addInputs[colName]) {
                addInputs[colName].value = readElValue(el);
                pulled++;
              }
            });
            statusEl.textContent = `📥 現画面から ${pulled} 項目の値をフォームに吸い上げたよ！`;
          });

          shadow.getElementById("saveRowBtn").addEventListener("click", () => {
            const newRow = {};
            let hasVal = false;
            formCols.forEach((colName) => {
              const v = addInputs[colName] ? addInputs[colName].value : "";
              if (String(v).trim() !== "") hasVal = true;
              newRow[colName] = v;
            });
            if (!hasVal) {
              statusEl.textContent = "⚠️ 少なくとも1つ値を入力（または「📥 現画面から吸い上げ」）してね！";
              return;
            }
            if (!chrome || !chrome.runtime || typeof chrome.runtime.sendMessage !== "function") {
              statusEl.textContent = "❌ 拡張機能との通信が見つかりませんでした。";
              return;
            }
            chrome.runtime.sendMessage(
              { type: "MYHOME_HTML_TABLE_INSERT_ROW", tableName: tblName, row: newRow },
              (resp) => {
                if (chrome.runtime.lastError || !resp || !resp.ok) {
                  const errMsg = (chrome.runtime.lastError && chrome.runtime.lastError.message) || (resp && resp.error) || "保存失敗";
                  statusEl.textContent = `❌ 登録エラー: ${errMsg}`;
                  return;
                }
                rowList.push(newRow);
                const cntSpan = shadow.getElementById("rowCountSpan");
                if (cntSpan) cntSpan.textContent = `(${rowList.length}件)`;
                formCols.forEach((colName) => {
                  if (addInputs[colName]) addInputs[colName].value = "";
                });
                renderRows(shadow.getElementById("searchInp").value);
                statusEl.textContent = `✅ 「${tblName}」に1件登録したよ！すぐ下の行から「⚡ 画面へセット」できるよ✨`;
              }
            );
          });

          const applyRow = (row, isPractice) => {
            const setNativeValue = (el, val) => {
              const tag = el.tagName.toLowerCase();
              const type = (el.getAttribute("type") || "").toLowerCase();
              if (type === "checkbox") {
                el.checked = val === true || /^(true|1|yes|on|はい)$/i.test(String(val || "").trim());
                el.dispatchEvent(new Event("change", { bubbles: true }));
                return;
              }
              if (tag === "select") {
                el.value = String(val == null ? "" : val);
                el.dispatchEvent(new Event("change", { bubbles: true }));
                return;
              }
              const proto = tag === "textarea" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
              const desc = Object.getOwnPropertyDescriptor(proto, "value");
              if (desc && typeof desc.set === "function") {
                desc.set.call(el, String(val == null ? "" : val));
              } else {
                el.value = String(val == null ? "" : val);
              }
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
            };

            let matched = 0;
            fieldList.forEach((f, idx) => {
              let el = null;
              if (f.selector) {
                try { el = document.querySelector(f.selector); } catch (_) {}
              }
              if (!el) el = findFallbackEl(f.col);
              if (!el) return;
              matched++;
              if (idx === 0) {
                try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
              }
              const prevOut = el.style.outline;
              const prevBg = el.style.backgroundColor;
              if (isPractice) {
                el.style.outline = "3px solid #f59e0b";
                el.style.backgroundColor = "#fef3c7";
              } else {
                const v = row[f.col] !== undefined ? row[f.col] : "";
                setNativeValue(el, v);
                el.style.outline = "3px solid #10b981";
                el.style.backgroundColor = "#d1fae5";
              }
              setTimeout(() => {
                el.style.outline = prevOut;
                el.style.backgroundColor = prevBg;
              }, 1600);
            });
            statusEl.textContent = isPractice
              ? `✨ ${matched}/${fieldList.length} 個の入力欄をハイライトしたよ！`
              : `⚡ ${matched}/${fieldList.length} 個の入力欄へセット完了！`;
          };

          const renderRows = (q) => {
            const kw = String(q || "").trim().toLowerCase();
            body.innerHTML = "";
            const filtered = rowList.filter((r) => {
              if (!kw) return true;
              return formCols.some((c) => String(r[c] ?? "").toLowerCase().includes(kw));
            });
            if (!filtered.length) {
              body.innerHTML = '<div style="padding:16px; text-align:center; color:#64748b;">まだデータがありません。上の「➕ 登録」から追加できるよ！</div>';
              return;
            }
            filtered.slice(0, 50).forEach((r) => {
              const card = document.createElement("div");
              card.className = "row-card";

              const kv = document.createElement("div");
              kv.className = "row-kv";
              formCols.slice(0, 8).forEach((c) => {
                const val = r[c] == null ? "" : String(r[c]);
                const item = document.createElement("span");
                item.className = "kv-item";
                item.title = `${c}: ${val}`;
                const kSpan = document.createElement("span");
                kSpan.className = "kv-k";
                kSpan.textContent = `${c}:`;
                item.appendChild(kSpan);
                item.appendChild(document.createTextNode(val || "(空)"));
                kv.appendChild(item);
              });
              card.appendChild(kv);

              const acts = document.createElement("div");
              acts.className = "row-actions";

              const pracBtn = document.createElement("button");
              pracBtn.type = "button";
              pracBtn.className = "btn btn-prac";
              pracBtn.textContent = "✨ 練習";
              pracBtn.addEventListener("click", () => applyRow(r, true));

              const execBtn = document.createElement("button");
              execBtn.type = "button";
              execBtn.className = "btn btn-exec";
              execBtn.textContent = "⚡ 画面へセット";
              execBtn.addEventListener("click", () => applyRow(r, false));

              acts.appendChild(pracBtn);
              acts.appendChild(execBtn);
              card.appendChild(acts);
              body.appendChild(card);
            });
          };

          shadow.getElementById("searchInp").addEventListener("input", (e) => renderRows(e.target.value));
          renderRows("");
        }
      });

      notifySql(`🧩 「${tableName}」を画面へ埋め込み＆RPAセットしたよ！`, true);
    } catch (err) {
      notifySql(`❌ 画面埋め込みエラー: ${err.message}`, false);
    }
  }

  function hasMapping(tableName) {
    return Boolean(tableName && cachedMappings && cachedMappings[tableName]);
  }

  function registerMessageListener() {
    if (!chrome || !chrome.runtime || !chrome.runtime.onMessage) return;
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || msg.type !== "MYHOME_HTML_TABLE_INSERT_ROW") return false;
      try {
        const tbl = String(msg.tableName || "").trim();
        const row = msg.row && typeof msg.row === "object" ? msg.row : {};
        if (!tbl) {
          sendResponse({ ok: false, error: "テーブル名が空です" });
          return true;
        }
        if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.insertTableRow !== "function") {
          sendResponse({ ok: false, error: "DuckDBエンジンが未初期化です" });
          return true;
        }
        const ok = window.myhomeCsvPlugin.insertTableRow(tbl, row);
        if (ok) {
          if (typeof refreshLocalTableChips === "function") refreshLocalTableChips();
          if (typeof state !== "undefined" && state.sqlBrowser && state.sqlBrowser.activeTable === tbl && typeof openTableInCrudView === "function") {
            openTableInCrudView("local", tbl);
          }
          // Supabase に同名テーブルがある場合は裏で自動同期
          const sbTables = (typeof state !== "undefined" && state.sqlBrowser && Array.isArray(state.sqlBrowser.sbTables)) ? state.sqlBrowser.sbTables : [];
          if (sbTables.includes(tbl) && window.myhomeSupabaseSyncHelper && window.myhomeSupabaseSyncHelper.isSupabaseConfigured()) {
            window.myhomeSupabaseSyncHelper.syncLocalRowToSupabase(tbl, row).catch(() => {});
          }
          notifySql(`➕ 埋め込み画面から「${tbl}」に1件登録したよ！`, true);
          sendResponse({ ok: true });
        } else {
          sendResponse({ ok: false, error: "insertTableRow に失敗しました" });
        }
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
      return true;
    });
  }

  function init() {
    loadMappings();
    registerMessageListener();
    const scanBtn = document.getElementById("sqlScanHtmlToTableBtn");
    if (scanBtn) {
      scanBtn.addEventListener("click", scanAndCreateTableFromActiveTab);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.myhomeHtmlTableRpaPlugin = {
    scanAndCreateTableFromActiveTab,
    embedTableAndRpaIntoActiveTab,
    fillRowIntoActiveTab,
    applyRowToActiveTab: fillRowIntoActiveTab,
    hasMapping
  };
})();
