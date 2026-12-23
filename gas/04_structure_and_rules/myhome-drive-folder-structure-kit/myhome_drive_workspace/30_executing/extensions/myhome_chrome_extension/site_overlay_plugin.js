/* ==================== 🧩 サイト別・独自ボタン＆画面快適化オーバーレイ (v4.0.9) ==================== */
(function () {
  const OVERLAY_STORAGE_KEY = "myhome_site_overlays_v1";
  let overlayPresets = [];
  let editingPresetId = null;

  function $(id) { return document.getElementById(id); }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setOverlayStatus(msg, isOk = null) {
    const el = $("siteOverlayStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : (isOk === false ? "#c0392b" : "var(--muted, #64748b)");
  }

  function getSupabaseConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get(["myhome_ext_config_v2"], (res) => {
        resolve((res && res.myhome_ext_config_v2) || {});
      });
    });
  }

  function loadLocalOverlays() {
    return new Promise((resolve) => {
      chrome.storage.local.get([OVERLAY_STORAGE_KEY], (res) => {
        const list = Array.isArray(res && res[OVERLAY_STORAGE_KEY]) ? res[OVERLAY_STORAGE_KEY] : [];
        overlayPresets = list;
        resolve(overlayPresets);
      });
    });
  }

  function saveLocalOverlays() {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [OVERLAY_STORAGE_KEY]: overlayPresets }, () => resolve());
    });
  }

  function matchesUrlPattern(url, pattern) {
    const u = String(url || "").trim();
    const p = String(pattern || "").trim();
    if (!u || !p) return false;
    if (p === "*") return true;
    if (p.includes("*")) {
      const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      try {
        return new RegExp(`^${escaped}$`, "i").test(u) || new RegExp(escaped, "i").test(u);
      } catch (_) {
        return u.toLowerCase().includes(p.replace(/\*/g, "").toLowerCase());
      }
    }
    return u.toLowerCase().includes(p.toLowerCase());
  }

  function findMatchingPresetsForUrl(url) {
    if (!url || !/^https?:\/\//i.test(url)) return [];
    return overlayPresets.filter((p) => matchesUrlPattern(url, p.urlPattern));
  }

  function makeSafeMemoryKey(id) {
    return `SITE_OVL_${String(id || "default").replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }

  /* ==================== ☁️ Supabase (gemi_enterprise_memories) 同期 ==================== */
  async function saveOverlayPresetToSupabase(preset) {
    const cfg = await getSupabaseConfig();
    if (!cfg.useSupabase || !cfg.sbUrl || !cfg.sbKey) {
      setOverlayStatus("⚠️ Supabase同期には「⚡ Supabase を使う」ONと設定タブのURL/Keyが必要だよ", false);
      return false;
    }
    try {
      setOverlayStatus("⏳ Supabaseへ独自ボタン定義を保存中...", true);
      const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/gemi_enterprise_memories?on_conflict=memory_key`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify({
          memory_key: makeSafeMemoryKey(preset.id),
          category: "site_custom_buttons",
          title: preset.name || preset.urlPattern || "独自ボタン定義",
          content: JSON.stringify(preset),
          source_sheet: `chrome_ext_overlay:${cfg.sender || "user"}`
        })
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => `HTTP ${resp.status}`);
        throw new Error(errTxt);
      }
      setOverlayStatus(`☁️ 「${preset.name}」を Supabase に保存したよ！`, true);
      return true;
    } catch (err) {
      setOverlayStatus(`❌ SB保存エラー: ${err.message}`, false);
      return false;
    }
  }

  async function loadOverlayPresetsFromSupabase() {
    const cfg = await getSupabaseConfig();
    if (!cfg.useSupabase || !cfg.sbUrl || !cfg.sbKey) {
      setOverlayStatus("⚠️ SB読込には「⚡ Supabase を使う」ONと設定タブのURL/Keyが必要だよ", false);
      return;
    }
    try {
      setOverlayStatus("⏳ Supabaseから独自ボタン定義を読込中...", true);
      const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/gemi_enterprise_memories?category=eq.site_custom_buttons&order=updated_at.desc&limit=50`;
      const resp = await fetch(endpoint, {
        method: "GET",
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`,
          "Content-Type": "application/json"
        }
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => `HTTP ${resp.status}`);
        throw new Error(errTxt);
      }
      const rows = await resp.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        setOverlayStatus("ℹ️ Supabase に保存された独自ボタン定義はまだないみたい", null);
        return;
      }
      let imported = 0;
      rows.forEach((row) => {
        try {
          const parsed = JSON.parse(row.content || "{}");
          if (!parsed || !parsed.urlPattern || !Array.isArray(parsed.buttons)) return;
          const preset = {
            id: parsed.id || row.memory_key || `ovl_${Date.now()}_${imported}`,
            name: parsed.name || row.title || "独自ボタン定義",
            urlPattern: parsed.urlPattern,
            autoPromptOnOpen: parsed.autoPromptOnOpen !== false,
            buttons: parsed.buttons,
            updatedAt: parsed.updatedAt || row.updated_at || new Date().toISOString()
          };
          const idx = overlayPresets.findIndex((x) => x.id === preset.id || (x.name === preset.name && x.urlPattern === preset.urlPattern));
          if (idx >= 0) overlayPresets[idx] = preset;
          else overlayPresets.unshift(preset);
          imported++;
        } catch (_) {}
      });
      await saveLocalOverlays();
      renderOverlayUI();
      if (window.myhomeSitesTab && typeof window.myhomeSitesTab.renderList === "function") {
        window.myhomeSitesTab.renderList();
      }
      setOverlayStatus(`☁️ Supabaseから ${imported}件 の独自ボタン定義を読み込んだよ！`, true);
    } catch (err) {
      setOverlayStatus(`❌ SB読込エラー: ${err.message}`, false);
    }
  }

  async function deleteOverlayPresetFromSupabase(presetId) {
    const cfg = await getSupabaseConfig();
    if (!cfg.useSupabase || !cfg.sbUrl || !cfg.sbKey) return;
    try {
      const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/gemi_enterprise_memories?memory_key=eq.${encodeURIComponent(makeSafeMemoryKey(presetId))}`;
      await fetch(endpoint, {
        method: "DELETE",
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`
        }
      });
    } catch (_) {}
  }

  /* ==================== 🛡️ 承認ゲート ＆ 安全オーバーレイ注入 ==================== */
  function actionTypeLabel(type) {
    switch (type) {
      case "fill_selector": return "✍️ 入力";
      case "click_selector": return "🖱️ クリック";
      case "rpa_run": return "🤖 RPA実行";
      case "n8n_webhook": return "⚡ n8n Webhook";
      case "supabase_insert": return "☁️ SB記録";
      case "open_url": return "🔗 URL開く";
      default: return type || "不明";
    }
  }

  async function injectOverlayIntoTab(tabId, preset) {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      setOverlayStatus("❌ scripting API が利用できません", false);
      return false;
    }
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        args: [preset],
        func: (ovl) => {
          const BAR_ID = "myhome-custom-overlay-bar";
          const existing = document.getElementById(BAR_ID);
          if (existing) existing.remove();

          const bar = document.createElement("div");
          bar.id = BAR_ID;
          bar.style.cssText = [
            "position:fixed",
            "bottom:16px",
            "right:16px",
            "z-index:2147483647",
            "background:rgba(255,255,255,0.97)",
            "border:2px solid #0f766e",
            "border-radius:12px",
            "box-shadow:0 10px 28px rgba(15,23,42,0.22)",
            "font-family:system-ui,-apple-system,sans-serif",
            "min-width:220px",
            "max-width:340px",
            "color:#0f172a",
            "overflow:hidden"
          ].join(";");

          const head = document.createElement("div");
          head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:#0f766e;color:#fff;font-size:12px;font-weight:700;cursor:move;user-select:none;";
          const titleSpan = document.createElement("span");
          titleSpan.textContent = `🧩 ${ovl.name || "MyHome 快適化バー"}`;
          titleSpan.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

          const headBtns = document.createElement("div");
          headBtns.style.cssText = "display:flex;gap:4px;flex-shrink:0;";
          const toggleBtn = document.createElement("button");
          toggleBtn.type = "button";
          toggleBtn.textContent = "▾";
          toggleBtn.style.cssText = "background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:11px;";
          const closeBtn = document.createElement("button");
          closeBtn.type = "button";
          closeBtn.textContent = "✕";
          closeBtn.style.cssText = "background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:11px;";
          headBtns.appendChild(toggleBtn);
          headBtns.appendChild(closeBtn);
          head.appendChild(titleSpan);
          head.appendChild(headBtns);
          bar.appendChild(head);

          const body = document.createElement("div");
          body.style.cssText = "padding:8px 10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;";
          const toast = document.createElement("div");
          toast.style.cssText = "width:100%;font-size:11px;color:#0f766e;min-height:14px;word-break:break-word;";
          toast.textContent = "承認済みオーバーレイ稼働中 ✨";

          const showToast = (msg, ok = true) => {
            toast.textContent = msg;
            toast.style.color = ok ? "#0f766e" : "#dc2626";
          };

          const btns = Array.isArray(ovl.buttons) ? ovl.buttons : [];
          btns.forEach((b) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = b.label || "実行";
            const bg = b.color || "#0f766e";
            btn.style.cssText = `background:${bg};color:#fff;border:none;border-radius:7px;padding:6px 10px;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.12);`;
            btn.addEventListener("click", () => {
              const t = b.type || "fill_selector";
              if (t === "fill_selector") {
                const els = document.querySelectorAll(b.target || "");
                if (!els.length) { showToast(`⚠️ 要素が見つからないよ: ${b.target}`, false); return; }
                els.forEach((el) => {
                  const prevOutline = el.style.outline;
                  el.style.outline = "2px solid #0f766e";
                  if (el.isContentEditable) el.textContent = b.value ?? "";
                  else el.value = b.value ?? "";
                  el.dispatchEvent(new Event("input", { bubbles: true }));
                  el.dispatchEvent(new Event("change", { bubbles: true }));
                  setTimeout(() => { el.style.outline = prevOutline; }, 900);
                });
                showToast(`✍️ 「${b.label}」入力完了 (${els.length}件)`, true);
              } else if (t === "click_selector") {
                const el = document.querySelector(b.target || "");
                if (!el) { showToast(`⚠️ 要素が見つからないよ: ${b.target}`, false); return; }
                el.scrollIntoView({ behavior: "smooth", block: "center" });
                const prevOutline = el.style.outline;
                el.style.outline = "2px solid #f59e0b";
                setTimeout(() => { el.style.outline = prevOutline; }, 900);
                el.click();
                showToast(`🖱️ 「${b.label}」クリック実行！`, true);
              } else {
                showToast(`⏳ 「${b.label}」をMyホームへ送信中...`, true);
                try {
                  chrome.runtime.sendMessage(
                    {
                      type: "MYHOME_OVERLAY_ACTION",
                      presetName: ovl.name || "",
                      button: b,
                      pageUrl: window.location.href,
                      pageTitle: document.title
                    },
                    (resp) => {
                      if (chrome.runtime.lastError) {
                        showToast(`⚠️ 通信エラー: ${chrome.runtime.lastError.message}`, false);
                        return;
                      }
                      if (resp && resp.ok) showToast(`✅ ${resp.message || "実行完了！"}`, true);
                      else showToast(`❌ ${(resp && resp.message) || "実行に失敗しました"}`, false);
                    }
                  );
                } catch (err) {
                  showToast(`❌ 送信失敗: ${err.message}`, false);
                }
              }
            });
            body.appendChild(btn);
          });

          body.appendChild(toast);
          bar.appendChild(body);

          let collapsed = false;
          toggleBtn.addEventListener("click", () => {
            collapsed = !collapsed;
            body.style.display = collapsed ? "none" : "flex";
            toggleBtn.textContent = collapsed ? "▸" : "▾";
          });
          closeBtn.addEventListener("click", () => bar.remove());

          let dragging = false, startX = 0, startY = 0, origRight = 16, origBottom = 16;
          head.addEventListener("mousedown", (e) => {
            if (e.target === toggleBtn || e.target === closeBtn) return;
            dragging = true;
            startX = e.clientX;
            startY = e.clientY;
            origRight = parseInt(bar.style.right || "16", 10);
            origBottom = parseInt(bar.style.bottom || "16", 10);
          });
          document.addEventListener("mousemove", (e) => {
            if (!dragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            bar.style.right = Math.max(4, origRight - dx) + "px";
            bar.style.bottom = Math.max(4, origBottom - dy) + "px";
          });
          document.addEventListener("mouseup", () => { dragging = false; });

          document.body.appendChild(bar);
        }
      });
      setOverlayStatus(`🚀 「${preset.name}」を画面に注入したよ！`, true);
      if (window.myhomePanelApi && typeof window.myhomePanelApi.recordAuditLog === "function") {
        window.myhomePanelApi.recordAuditLog("overlay_inject", `${preset.name} (${preset.buttons?.length || 0}個)`, "approved");
      }
      return true;
    } catch (err) {
      setOverlayStatus(`❌ 注入エラー: ${err.message}`, false);
      return false;
    }
  }

  async function requestOverlayInjectionWithApproval(preset, explicitTabId = null) {
    if (!preset) return;
    let tab = null;
    if (explicitTabId) {
      try { tab = await chrome.tabs.get(explicitTabId); } catch (_) {}
    }
    if (!tab) {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      tab = tabs && tabs[0];
    }
    if (!tab || !/^https?:\/\//i.test(tab.url || "")) {
      setOverlayStatus("⚠️ http(s) のWebページを開いた状態で注入してね", false);
      return;
    }

    const rowsHtml = (preset.buttons || []).map((b) => `
      <tr>
        <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapeHtml(b.label || "ボタン")}</td>
        <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">${escapeHtml(actionTypeLabel(b.type))}</td>
        <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:10.5px;word-break:break-all;">${escapeHtml(b.target || "")}</td>
      </tr>
    `).join("");

    const bodyHtml = `
      <div style="font-size:12px;line-height:1.5;">
        <div style="margin-bottom:6px;">
          <b>🧩 定義名:</b> ${escapeHtml(preset.name)}<br/>
          <b>🌐 注入先タブ:</b> ${escapeHtml(tab.title || tab.url)}<br/>
          <span style="font-size:10.5px;color:#64748b;word-break:break-all;">${escapeHtml(tab.url)}</span>
        </div>
        <div style="max-height:180px;overflow:auto;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;">
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            <thead>
              <tr style="background:#e2e8f0;text-align:left;">
                <th style="padding:4px 6px;">ボタン</th>
                <th style="padding:4px 6px;">種別</th>
                <th style="padding:4px 6px;">対象</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div style="margin-top:8px;padding:6px 8px;border-radius:6px;background:#fefce8;border:1px solid #fde047;font-size:10.5px;color:#854d0e;">
          🛡️ <b>承認ゲート:</b> 許可したJSONアクション（入力・クリック・RPA・n8n・Supabase）のみ安全に注入します（任意JS実行なし）。
        </div>
      </div>
    `;

    if (typeof openMyhomeModal === "function") {
      openMyhomeModal({
        title: "🛡️ 独自ボタン注入の承認確認",
        bodyHtml,
        confirmText: "✅ 承認して画面に注入",
        showConfirm: true,
        onConfirm: async () => {
          await injectOverlayIntoTab(tab.id, preset);
        }
      });
    } else if (window.confirm(`「${preset.name}」の独自ボタン(${(preset.buttons || []).length}個)を「${tab.title || tab.url}」に注入しますか？`)) {
      await injectOverlayIntoTab(tab.id, preset);
    }
  }

  /* ==================== ⚡ ページ側オーバーレイからのアクション実行ハンドラ ==================== */
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== "MYHOME_OVERLAY_ACTION" || !msg.button) return false;
    const b = msg.button;
    const actionType = b.type || "";

    (async () => {
      try {
        if (actionType === "open_url") {
          const url = String(b.target || "").trim();
          if (!url) throw new Error("URLが未指定です");
          await chrome.tabs.create({ url });
          sendResponse({ ok: true, message: `新しいタブで開いたよ: ${url}` });
          return;
        }

        if (actionType === "rpa_run") {
          const target = String(b.target || "").trim();
          if (!target) throw new Error("RPAレシピ名またはMermaid図が未指定です");
          if (typeof window.runMermaidInRpa !== "function") {
            throw new Error("RPAエンジンがまだ初期化されていません");
          }
          if (/^\s*(flowchart|graph)\b/i.test(target)) {
            window.runMermaidInRpa(target, false);
            sendResponse({ ok: true, message: "Mermaid RPAを実行したよ！" });
            return;
          }
          const stored = await new Promise((resolve) => {
            chrome.storage.local.get(["myhome_ext_rpa_recipes_v1"], (r) => resolve(r || {}));
          });
          const recipes = Array.isArray(stored.myhome_ext_rpa_recipes_v1) ? stored.myhome_ext_rpa_recipes_v1 : [];
          const found = recipes.find((r) => r.name === target || r.id === target);
          if (!found || !found.mermaid) throw new Error(`レシピ「${target}」が見つかりません`);
          window.runMermaidInRpa(found.mermaid, false);
          sendResponse({ ok: true, message: `RPA「${found.name}」を開始したよ！` });
          return;
        }

        if (actionType === "n8n_webhook") {
          const rawTarget = String(b.target || "").trim();
          if (!rawTarget) throw new Error("Webhook URLが未指定です");
          const m = rawTarget.match(/^(GET|POST|PUT|PATCH|DELETE)\s+(https?:\/\/.+)$/i);
          const method = m ? m[1].toUpperCase() : "POST";
          const url = m ? m[2].trim() : rawTarget;
          if (!/^https?:\/\//i.test(url)) throw new Error("有効な http(s) URLを指定してね");

          let bodyObj = { source: "myhome_overlay", presetName: msg.presetName, pageUrl: msg.pageUrl, pageTitle: msg.pageTitle };
          if (b.value) {
            try {
              const parsedVal = JSON.parse(b.value);
              bodyObj = { ...bodyObj, ...parsedVal };
            } catch (_) {
              bodyObj.payload = b.value;
            }
          }
          const fetchOpts = { method, headers: { "Content-Type": "application/json" } };
          if (method !== "GET") fetchOpts.body = JSON.stringify(bodyObj);
          const resp = await fetch(url, fetchOpts);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          sendResponse({ ok: true, message: `n8n (${method}) 成功！ HTTP ${resp.status}` });
          return;
        }

        if (actionType === "supabase_insert") {
          const cfg = await getSupabaseConfig();
          if (!cfg.sbUrl || !cfg.sbKey) throw new Error("Supabase URL/Keyが未設定です");
          const table = String(b.target || "").trim();
          if (!table) throw new Error("テーブル名が未指定です");
          let payload = { title: msg.pageTitle, url: msg.pageUrl };
          if (b.value) {
            payload = JSON.parse(b.value);
          }
          const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/${encodeURIComponent(table)}`;
          const resp = await fetch(endpoint, {
            method: "POST",
            headers: {
              apikey: cfg.sbKey,
              Authorization: `Bearer ${cfg.sbKey}`,
              "Content-Type": "application/json",
              Prefer: "return=representation"
            },
            body: JSON.stringify(payload)
          });
          if (!resp.ok) {
            const errTxt = await resp.text().catch(() => `HTTP ${resp.status}`);
            throw new Error(errTxt);
          }
          sendResponse({ ok: true, message: `Supabase(${table})へ記録したよ！` });
          return;
        }

        sendResponse({ ok: false, message: `未対応のアクション種別: ${actionType}` });
      } catch (err) {
        sendResponse({ ok: false, message: err.message });
      }
    })();

    return true;
  });

  /* ==================== 🎨 UI 描画 ＆ エディタ ==================== */
  async function updateActiveTabMatchBanner() {
    const banner = $("siteOverlayMatchBanner");
    if (!banner) return;
    try {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !/^https?:\/\//i.test(tab.url || "")) {
        banner.style.display = "none";
        return;
      }
      const matched = findMatchingPresetsForUrl(tab.url);
      if (!matched.length) {
        banner.style.display = "none";
        return;
      }
      const first = matched[0];
      banner.style.display = "flex";
      banner.innerHTML = "";
      const txt = document.createElement("span");
      txt.style.cssText = "font-size:11px;font-weight:700;color:#0f766e;flex:1;";
      txt.textContent = `✨ 今のタブに一致: 「${first.name}」(${(first.buttons || []).length}個)`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-teal btn-xs";
      btn.textContent = "🛡️ 承認して注入";
      btn.addEventListener("click", () => requestOverlayInjectionWithApproval(first, tab.id));
      banner.appendChild(txt);
      banner.appendChild(btn);
    } catch (_) {
      banner.style.display = "none";
    }
  }

  function openEditorWithPreset(preset = null) {
    const wrap = $("siteOverlayEditorWrap");
    if (wrap) wrap.style.display = "block";
    editingPresetId = preset ? preset.id : null;
    if ($("siteOvlNameInput")) $("siteOvlNameInput").value = preset ? (preset.name || "") : "";
    if ($("siteOvlUrlPatternInput")) $("siteOvlUrlPatternInput").value = preset ? (preset.urlPattern || "") : "";
    if ($("siteOvlJsonInput")) {
      const sampleButtons = preset && Array.isArray(preset.buttons)
        ? preset.buttons
        : [
            { label: "✍️ 定型入力", color: "#0f766e", type: "fill_selector", target: "input[type=text], textarea", value: "確認済み" },
            { label: "🖱️ 次へ/送信", color: "#2563eb", type: "click_selector", target: "button[type=submit], input[type=submit]" }
          ];
      $("siteOvlJsonInput").value = JSON.stringify(sampleButtons, null, 2);
    }
  }

  function renderOverlayUI() {
    const listEl = $("siteOverlayPresetList");
    const badge = $("siteOverlayCountBadge");
    if (badge) badge.textContent = `${overlayPresets.length}件`;
    updateActiveTabMatchBanner();
    if (!listEl) return;
    listEl.innerHTML = "";
    if (!overlayPresets.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:11px;color:var(--muted);padding:8px;text-align:center;border:1px dashed var(--line);border-radius:6px;";
      empty.textContent = "独自ボタン定義はまだありません。「➕ 新規」または「🔍 現画面から雛形」で作れるよ！";
      listEl.appendChild(empty);
      return;
    }

    overlayPresets.forEach((preset, idx) => {
      const row = document.createElement("div");
      row.style.cssText = "border:1px solid var(--border,#e2e8f0);border-radius:8px;padding:6px 8px;background:#fff;display:flex;flex-direction:column;gap:4px;";
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11.5px;font-weight:700;color:var(--text);">🧩 ${escapeHtml(preset.name)}</span>
          <span style="font-size:10px;background:#f0fdfa;color:#0f766e;padding:1px 6px;border-radius:99px;border:1px solid #99f6e4;">${(preset.buttons || []).length}個</span>
        </div>
        <div style="font-size:10px;color:var(--muted);font-family:monospace;word-break:break-all;">${escapeHtml(preset.urlPattern)}</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button type="button" class="btn btn-teal btn-xs ovl-inject-btn">🛡️ 注入</button>
          <button type="button" class="btn btn-sub btn-xs ovl-edit-btn">✏️ 編集</button>
          <button type="button" class="btn btn-sub btn-xs ovl-sb-btn" title="Supabaseへ保存">☁️</button>
          <button type="button" class="btn btn-sub btn-xs ovl-del-btn" title="削除">🗑️</button>
        </div>
      `;
      row.querySelector(".ovl-inject-btn")?.addEventListener("click", () => requestOverlayInjectionWithApproval(preset));
      row.querySelector(".ovl-edit-btn")?.addEventListener("click", () => {
        openEditorWithPreset(preset);
        setOverlayStatus(`✏️ 「${preset.name}」を編集フォームにセットしたよ`, null);
      });
      row.querySelector(".ovl-sb-btn")?.addEventListener("click", () => saveOverlayPresetToSupabase(preset));
      row.querySelector(".ovl-del-btn")?.addEventListener("click", async () => {
        if (!window.confirm(`「${preset.name}」を削除する？`)) return;
        const removed = overlayPresets.splice(idx, 1)[0];
        await saveLocalOverlays();
        if (removed && removed.id) await deleteOverlayPresetFromSupabase(removed.id);
        renderOverlayUI();
        if (window.myhomeSitesTab && typeof window.myhomeSitesTab.renderList === "function") {
          window.myhomeSitesTab.renderList();
        }
        setOverlayStatus(`🗑️ 削除したよ: ${removed?.name || ""}`, true);
      });
      listEl.appendChild(row);
    });
  }

  function buildPresetFromEditor() {
    const name = String($("siteOvlNameInput")?.value || "").trim() || "独自ボタンバー";
    const urlPattern = String($("siteOvlUrlPatternInput")?.value || "").trim();
    if (!urlPattern) throw new Error("対象URLパターンを入力してね");
    const rawJson = String($("siteOvlJsonInput")?.value || "").trim();
    const buttons = JSON.parse(rawJson || "[]");
    if (!Array.isArray(buttons) || !buttons.length) throw new Error("ボタン定義JSONは1件以上の配列にしてね");

    return {
      id: editingPresetId || `ovl_${Date.now()}`,
      name,
      urlPattern,
      autoPromptOnOpen: true,
      buttons,
      updatedAt: new Date().toISOString()
    };
  }

  async function savePresetFromEditor(syncToSupabase = false) {
    try {
      const preset = buildPresetFromEditor();
      const idx = overlayPresets.findIndex((x) => x.id === preset.id);
      if (idx >= 0) overlayPresets[idx] = preset;
      else overlayPresets.unshift(preset);
      editingPresetId = preset.id;
      await saveLocalOverlays();
      renderOverlayUI();
      if (window.myhomeSitesTab && typeof window.myhomeSitesTab.renderList === "function") {
        window.myhomeSitesTab.renderList();
      }
      if (syncToSupabase) {
        await saveOverlayPresetToSupabase(preset);
      } else {
        setOverlayStatus(`💾 「${preset.name}」をローカル保存したよ！`, true);
      }
    } catch (err) {
      setOverlayStatus(`❌ 保存エラー: ${err.message}`, false);
    }
  }

  async function generateScaffoldFromActiveTab() {
    try {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !/^https?:\/\//i.test(tab.url || "")) {
        setOverlayStatus("⚠️ http(s) のページを開いた状態で押してね", false);
        return;
      }
      let buttons = [];
      if (typeof window.scanCurrentTabFormControls === "function") {
        const scanned = await window.scanCurrentTabFormControls();
        if (scanned && Array.isArray(scanned.controls)) {
          scanned.controls.slice(0, 6).forEach((c) => {
            if (c.tag === "button" || c.type === "submit") {
              buttons.push({
                label: `🖱️ ${(c.label || c.text || "送信").slice(0, 14)}`,
                color: "#2563eb",
                type: "click_selector",
                target: c.selector
              });
            } else if (c.selector) {
              buttons.push({
                label: `✍️ ${(c.label || c.name || "入力").slice(0, 14)}`,
                color: "#0f766e",
                type: "fill_selector",
                target: c.selector,
                value: c.value || "サンプル値"
              });
            }
          });
        }
      }
      if (!buttons.length) {
        buttons = [
          { label: "✍️ 入力欄セット", color: "#0f766e", type: "fill_selector", target: "input[type=text], textarea", value: "テスト入力" },
          { label: "🖱️ 送信", color: "#2563eb", type: "click_selector", target: "button[type=submit], input[type=submit]" }
        ];
      }
      const u = new URL(tab.url);
      openEditorWithPreset({
        id: null,
        name: `${(tab.title || u.hostname).slice(0, 22)} 快適化`,
        urlPattern: `${u.origin}${u.pathname}*`,
        buttons
      });
      setOverlayStatus(`🔍 現画面から ${buttons.length}個 のボタン雛形を生成したよ！`, true);
    } catch (err) {
      setOverlayStatus(`❌ 雛形生成エラー: ${err.message}`, false);
    }
  }

  function initSiteOverlayPlugin() {
    loadLocalOverlays().then(() => {
      renderOverlayUI();
      if (window.myhomeSitesTab && typeof window.myhomeSitesTab.renderList === "function") {
        window.myhomeSitesTab.renderList();
      }
    });

    $("siteOvlNewBtn")?.addEventListener("click", () => {
      const wrap = $("siteOverlayEditorWrap");
      if (wrap && wrap.style.display === "block" && !editingPresetId) {
        wrap.style.display = "none";
      } else {
        openEditorWithPreset(null);
      }
    });
    $("siteOvlScanBtn")?.addEventListener("click", () => generateScaffoldFromActiveTab());
    $("siteOvlLoadSbBtn")?.addEventListener("click", () => loadOverlayPresetsFromSupabase());
    $("siteOvlFillUrlBtn")?.addEventListener("click", async () => {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const tab = tabs && tabs[0];
      if (tab && /^https?:\/\//i.test(tab.url || "")) {
        const u = new URL(tab.url);
        if ($("siteOvlUrlPatternInput")) $("siteOvlUrlPatternInput").value = `${u.origin}${u.pathname}*`;
        setOverlayStatus("📥 今のタブのURLパターンをセットしたよ", true);
      }
    });
    $("siteOvlSampleBtn")?.addEventListener("click", () => {
      const sample = [
        { label: "✍️ 備考定型文", color: "#0f766e", type: "fill_selector", target: "textarea, input[type=text]", value: "MyHomeより自動入力済み" },
        { label: "🖱️ 確定クリック", color: "#2563eb", type: "click_selector", target: "button[type=submit], input[type=submit]" },
        { label: "⚡ n8n通知", color: "#ea580c", type: "n8n_webhook", target: "POST https://example.com/webhook/myhome-test", value: "{\"event\":\"overlay_click\"}" }
      ];
      if ($("siteOvlJsonInput")) $("siteOvlJsonInput").value = JSON.stringify(sample, null, 2);
      setOverlayStatus("🧪 サンプルボタンJSONをセットしたよ", true);
    });
    $("siteOvlSaveLocalBtn")?.addEventListener("click", () => savePresetFromEditor(false));
    $("siteOvlSaveSbBtn")?.addEventListener("click", () => savePresetFromEditor(true));

    try {
      chrome.tabs.onActivated.addListener(() => updateActiveTabMatchBanner());
      chrome.tabs.onUpdated.addListener((_id, info) => {
        if (info.status === "complete") updateActiveTabMatchBanner();
      });
    } catch (_) {}
  }

  window.myhomeSiteOverlay = {
    getAll: () => overlayPresets,
    findMatchingForUrl: findMatchingPresetsForUrl,
    requestInjectionWithApproval: requestOverlayInjectionWithApproval,
    openEditorForUrl: (name, url) => {
      openEditorWithPreset({
        id: null,
        name: `${name || "サイト"} 快適化`,
        urlPattern: url ? `${url.split("?")[0]}*` : "",
        buttons: [
          { label: "✍️ 定型入力", color: "#0f766e", type: "fill_selector", target: "input[type=text], textarea", value: "確認済み" },
          { label: "🖱️ 送信", color: "#2563eb", type: "click_selector", target: "button[type=submit], input[type=submit]" }
        ]
      });
    },
    refresh: renderOverlayUI
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSiteOverlayPlugin);
  else initSiteOverlayPlugin();
})();
