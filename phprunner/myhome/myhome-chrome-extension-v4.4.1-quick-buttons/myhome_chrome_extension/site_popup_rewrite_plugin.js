/* ==================== 🪄 ポップアップ組み込み ＆ HTML書き換え (v4.0.96) ==================== */
(function () {
  const REWRITE_STORAGE_KEY = "myhome_site_popup_rewrites_v1";
  let rewritePresets = [];
  let editingRewriteId = null;

  function $(id) { return document.getElementById(id); }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setStatus(msg, isOk = null) {
    const el = $("sitePopupRewriteStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true
      ? "var(--teal-dark, #0f766e)"
      : (isOk === false ? "#c0392b" : "var(--muted, #64748b)");
  }

  function loadPresets() {
    return new Promise((resolve) => {
      chrome.storage.local.get([REWRITE_STORAGE_KEY], (res) => {
        rewritePresets = Array.isArray(res && res[REWRITE_STORAGE_KEY]) ? res[REWRITE_STORAGE_KEY] : [];
        resolve(rewritePresets);
      });
    });
  }

  function savePresets() {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [REWRITE_STORAGE_KEY]: rewritePresets }, () => resolve());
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

  /* ==================== 1. 現画面スキャン → 専用フォームポップアップ自動組み込み ==================== */
  async function injectAutoFormPopupIntoActiveTab() {
    try {
      const tab = await getActiveHttpTab();
      setStatus("⏳ ページの入力欄をスキャンして専用フォームを構築中...", true);

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const HOST_ID = "myhome-auto-form-popup-host";
          const prev = document.getElementById(HOST_ID);
          if (prev) prev.remove();

          const cssEscape = (str) => {
            if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(str);
            return String(str).replace(/([^\w-])/g, "\\$1");
          };

          const buildSelector = (el) => {
            if (el.id) return `#${cssEscape(el.id)}`;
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
            if (!st || st.display === "none" || st.visibility === "hidden" || st.opacity === "0") return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          };

          const findLabelText = (el) => {
            if (el.id) {
              const lbl = document.querySelector(`label[for="${el.id.replace(/"/g, '\\"')}"]`);
              if (lbl && lbl.innerText.trim()) return lbl.innerText.trim().slice(0, 40);
            }
            const parentLbl = el.closest("label");
            if (parentLbl && parentLbl.innerText.trim()) return parentLbl.innerText.trim().slice(0, 40);
            const attr = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("name") || el.id;
            if (attr) return String(attr).trim().slice(0, 40);
            return el.tagName.toLowerCase();
          };

          const rawFields = Array.from(document.querySelectorAll("input, textarea, select, [contenteditable='true']"))
            .filter((el) => {
              if (!isVisible(el)) return false;
              const type = (el.getAttribute("type") || "").toLowerCase();
              if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) return false;
              return !el.closest(`#${HOST_ID}`);
            })
            .slice(0, 25);

          const fields = rawFields.map((el, idx) => {
            const tag = el.tagName.toLowerCase();
            const type = (el.getAttribute("type") || (tag === "textarea" ? "textarea" : tag === "select" ? "select" : "text")).toLowerCase();
            const options = tag === "select"
              ? Array.from(el.options).slice(0, 30).map((o) => ({ value: o.value, text: o.text.trim() }))
              : [];
            const currentVal = el.isContentEditable
              ? (el.textContent || "")
              : (type === "checkbox" || type === "radio" ? String(!!el.checked) : (el.value || ""));
            return {
              index: idx,
              label: findLabelText(el),
              tag,
              type,
              selector: buildSelector(el),
              value: currentVal,
              options
            };
          });

          const rawButtons = Array.from(document.querySelectorAll("button, input[type='submit'], input[type='button']"))
            .filter((el) => isVisible(el) && !el.closest(`#${HOST_ID}`))
            .slice(0, 10)
            .map((el) => ({
              label: (el.innerText || el.value || el.getAttribute("aria-label") || "ボタン").trim().slice(0, 24),
              selector: buildSelector(el)
            }));

          const host = document.createElement("div");
          host.id = HOST_ID;
          host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483647;";
          const shadow = host.attachShadow({ mode: "open" });

          const style = document.createElement("style");
          style.textContent = `
            .mh-box { width:360px; max-height:82vh; display:flex; flex-direction:column; background:#fff; border:2px solid #0f766e; border-radius:14px; box-shadow:0 16px 40px rgba(15,23,42,.28); font-family:system-ui,-apple-system,sans-serif; color:#0f172a; overflow:hidden; }
            .mh-head { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 12px; background:linear-gradient(135deg,#0f766e,#0d9488); color:#fff; font-size:13px; font-weight:700; cursor:move; user-select:none; }
            .mh-head-btns { display:flex; gap:4px; }
            .mh-icon-btn { background:rgba(255,255,255,.2); border:none; color:#fff; border-radius:6px; padding:2px 8px; cursor:pointer; font-size:12px; font-weight:700; }
            .mh-body { padding:10px 12px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; background:#f8fafc; }
            .mh-field { background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:7px 9px; display:flex; flex-direction:column; gap:4px; }
            .mh-label { font-size:11px; font-weight:700; color:#0f766e; display:flex; justify-content:space-between; gap:6px; }
            .mh-sel { font-size:9.5px; color:#64748b; font-family:monospace; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:160px; }
            .mh-input, .mh-textarea, .mh-select { width:100%; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:6px; padding:6px 8px; font-size:12px; font-family:inherit; background:#fff; color:#0f172a; }
            .mh-textarea { min-height:54px; resize:vertical; }
            .mh-actions { padding:9px 12px; border-top:1px solid #e2e8f0; background:#fff; display:flex; flex-direction:column; gap:6px; }
            .mh-btn-row { display:flex; gap:6px; flex-wrap:wrap; }
            .mh-btn { border:none; border-radius:7px; padding:7px 10px; font-size:11.5px; font-weight:700; cursor:pointer; }
            .mh-btn-primary { background:#0f766e; color:#fff; flex:1; }
            .mh-btn-warn { background:#f59e0b; color:#fff; }
            .mh-btn-sub { background:#e2e8f0; color:#0f172a; font-size:10.5px; padding:5px 8px; }
            .mh-toast { font-size:11px; color:#0f766e; min-height:14px; word-break:break-word; }
          `;
          shadow.appendChild(style);

          const box = document.createElement("div");
          box.className = "mh-box";

          const head = document.createElement("div");
          head.className = "mh-head";
          head.innerHTML = `<span>🪄 MYHOME 専用フォーム (${fields.length}項目)</span>`;
          const headBtns = document.createElement("div");
          headBtns.className = "mh-head-btns";
          const minBtn = document.createElement("button");
          minBtn.className = "mh-icon-btn";
          minBtn.textContent = "▾";
          const closeBtn = document.createElement("button");
          closeBtn.className = "mh-icon-btn";
          closeBtn.textContent = "✕";
          headBtns.appendChild(minBtn);
          headBtns.appendChild(closeBtn);
          head.appendChild(headBtns);
          box.appendChild(head);

          const body = document.createElement("div");
          body.className = "mh-body";

          if (!fields.length) {
            const empty = document.createElement("div");
            empty.style.cssText = "font-size:12px;color:#64748b;padding:12px;text-align:center;";
            empty.textContent = "この画面では表示中の入力欄が見つかりませんでした。";
            body.appendChild(empty);
          }

          const fieldInputs = [];
          fields.forEach((f) => {
            const card = document.createElement("div");
            card.className = "mh-field";
            const lbl = document.createElement("div");
            lbl.className = "mh-label";
            const nameSpan = document.createElement("span");
            nameSpan.textContent = f.label;
            const selSpan = document.createElement("span");
            selSpan.className = "mh-sel";
            selSpan.textContent = f.selector;
            selSpan.title = f.selector;
            lbl.appendChild(nameSpan);
            lbl.appendChild(selSpan);
            card.appendChild(lbl);

            let inputEl;
            if (f.tag === "textarea") {
              inputEl = document.createElement("textarea");
              inputEl.className = "mh-textarea";
              inputEl.value = f.value;
            } else if (f.tag === "select") {
              inputEl = document.createElement("select");
              inputEl.className = "mh-select";
              f.options.forEach((o) => {
                const opt = document.createElement("option");
                opt.value = o.value;
                opt.textContent = o.text || o.value;
                if (o.value === f.value) opt.selected = true;
                inputEl.appendChild(opt);
              });
            } else if (f.type === "checkbox" || f.type === "radio") {
              inputEl = document.createElement("input");
              inputEl.type = "checkbox";
              inputEl.checked = f.value === "true";
            } else {
              inputEl = document.createElement("input");
              inputEl.type = "text";
              inputEl.className = "mh-input";
              inputEl.value = f.value;
            }

            card.appendChild(inputEl);
            body.appendChild(card);
            fieldInputs.push({ meta: f, inputEl });
          });

          const actions = document.createElement("div");
          actions.className = "mh-actions";
          const btnRow = document.createElement("div");
          btnRow.className = "mh-btn-row";

          const testBtn = document.createElement("button");
          testBtn.className = "mh-btn mh-btn-warn";
          testBtn.textContent = "🧪 練習ハイライト";
          const applyBtn = document.createElement("button");
          applyBtn.className = "mh-btn mh-btn-primary";
          applyBtn.textContent = "🚀 元画面へ一括書き込み";
          btnRow.appendChild(testBtn);
          btnRow.appendChild(applyBtn);
          actions.appendChild(btnRow);

          if (rawButtons.length) {
            const siteBtnRow = document.createElement("div");
            siteBtnRow.className = "mh-btn-row";
            rawButtons.slice(0, 4).forEach((rb) => {
              const sb = document.createElement("button");
              sb.className = "mh-btn mh-btn-sub";
              sb.textContent = `🖱️ ${rb.label}`;
              sb.addEventListener("click", () => {
                const target = document.querySelector(rb.selector);
                if (!target) { toast.textContent = `⚠️ ボタンが見つかりません: ${rb.selector}`; return; }
                target.scrollIntoView({ behavior: "smooth", block: "center" });
                target.style.outline = "3px solid #f59e0b";
                setTimeout(() => { target.style.outline = ""; }, 1000);
                target.click();
                toast.textContent = `🖱️ 「${rb.label}」をクリックしたよ！`;
              });
              siteBtnRow.appendChild(sb);
            });
            actions.appendChild(siteBtnRow);
          }

          const toast = document.createElement("div");
          toast.className = "mh-toast";
          toast.textContent = "ログイン状態そのまま・非破壊で元画面に同期できるよ ✨";
          actions.appendChild(toast);

          box.appendChild(body);
          box.appendChild(actions);
          shadow.appendChild(box);
          document.body.appendChild(host);

          const setNativeValue = (el, val) => {
            const tag = el.tagName;
            const proto = tag === "TEXTAREA"
              ? window.HTMLTextAreaElement.prototype
              : (tag === "SELECT" ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype);
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            if (desc && desc.set) desc.set.call(el, val);
            else el.value = val;
          };

          testBtn.addEventListener("click", () => {
            let hit = 0;
            fieldInputs.forEach(({ meta }) => {
              const el = document.querySelector(meta.selector);
              if (!el) return;
              hit++;
              const prevOut = el.style.outline;
              el.style.outline = "3px solid #f59e0b";
              setTimeout(() => { el.style.outline = prevOut; }, 1400);
            });
            toast.textContent = `🧪 ${hit}/${fieldInputs.length} 箇所の書き込み先を確認したよ！`;
          });

          applyBtn.addEventListener("click", () => {
            let updated = 0;
            fieldInputs.forEach(({ meta, inputEl }) => {
              const target = document.querySelector(meta.selector);
              if (!target) return;
              const prevOut = target.style.outline;
              target.style.outline = "3px solid #0f766e";
              if (meta.type === "checkbox" || meta.type === "radio") {
                target.checked = !!inputEl.checked;
              } else if (target.isContentEditable) {
                target.textContent = inputEl.value;
              } else {
                setNativeValue(target, inputEl.value);
              }
              target.dispatchEvent(new Event("input", { bubbles: true }));
              target.dispatchEvent(new Event("change", { bubbles: true }));
              setTimeout(() => { target.style.outline = prevOut; }, 1200);
              updated++;
            });
            toast.textContent = `✅ ${updated}箇所へ一括書き込み完了！`;
          });

          let collapsed = false;
          minBtn.addEventListener("click", () => {
            collapsed = !collapsed;
            body.style.display = collapsed ? "none" : "flex";
            actions.style.display = collapsed ? "none" : "flex";
            minBtn.textContent = collapsed ? "▸" : "▾";
          });
          closeBtn.addEventListener("click", () => host.remove());

          let dragging = false, sx = 0, sy = 0, or = 18, ob = 18;
          head.addEventListener("mousedown", (e) => {
            if (e.target === minBtn || e.target === closeBtn) return;
            dragging = true; sx = e.clientX; sy = e.clientY;
            or = parseInt(host.style.right || "18", 10);
            ob = parseInt(host.style.bottom || "18", 10);
          });
          document.addEventListener("mousemove", (e) => {
            if (!dragging) return;
            host.style.right = Math.max(4, or - (e.clientX - sx)) + "px";
            host.style.bottom = Math.max(4, ob - (e.clientY - sy)) + "px";
          });
          document.addEventListener("mouseup", () => { dragging = false; });

          return { count: fields.length };
        }
      });

      const count = results?.[0]?.result?.count ?? 0;
      setStatus(`🪄 専用フォームポップアップを注入したよ！（${count}項目を検出）`, true);
    } catch (err) {
      setStatus(`❌ 注入エラー: ${err.message}`, false);
    }
  }

  /* ==================== 2. 1HTML ポップアップ組み込み ＋ HTML書き換えエンジン ==================== */
  async function injectCustomHtmlAndRewriteIntoTab(tabId, config) {
    await chrome.scripting.executeScript({
      target: { tabId },
      args: [config],
      func: (cfg) => {
        const POPUP_HOST_ID = "myhome-1html-popup-host";
        const CSS_ID = "myhome-rewrite-style";

        const setNativeValue = (el, val) => {
          const tag = el.tagName;
          const proto = tag === "TEXTAREA"
            ? window.HTMLTextAreaElement.prototype
            : (tag === "SELECT" ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype);
          const desc = Object.getOwnPropertyDescriptor(proto, "value");
          if (desc && desc.set) desc.set.call(el, val);
          else el.value = val;
        };

        const applyRewriteRule = (rule) => {
          const op = String(rule.op || "").toLowerCase();
          const sel = String(rule.selector || "").trim();
          if (op === "inject_css") {
            let st = document.getElementById(CSS_ID);
            if (!st) {
              st = document.createElement("style");
              st.id = CSS_ID;
              document.head.appendChild(st);
            }
            st.textContent += "\n" + String(rule.css || rule.value || "");
            return 1;
          }
          if (!sel) return 0;
          const els = document.querySelectorAll(sel);
          if (!els.length) return 0;
          els.forEach((el) => {
            if (op === "replace_html") {
              if (!el.hasAttribute("data-myhome-orig-html")) {
                el.setAttribute("data-myhome-orig-html", el.innerHTML);
              }
              el.innerHTML = String(rule.html ?? rule.value ?? "");
            } else if (op === "set_text") {
              if (!el.hasAttribute("data-myhome-orig-text")) {
                el.setAttribute("data-myhome-orig-text", el.textContent);
              }
              el.textContent = String(rule.text ?? rule.value ?? "");
            } else if (op === "hide") {
              if (!el.hasAttribute("data-myhome-orig-display")) {
                el.setAttribute("data-myhome-orig-display", el.style.display || "");
              }
              el.style.display = "none";
            } else if (op === "insert_before" || op === "insert_after") {
              const marker = document.createElement("div");
              marker.className = "myhome-injected-fragment";
              marker.innerHTML = String(rule.html ?? rule.value ?? "");
              if (op === "insert_before") el.parentNode?.insertBefore(marker, el);
              else el.parentNode?.insertBefore(marker, el.nextSibling);
            } else if (op === "fill") {
              if (el.isContentEditable) el.textContent = String(rule.value ?? "");
              else setNativeValue(el, String(rule.value ?? ""));
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
            } else if (op === "click") {
              el.click();
            }
          });
          return els.length;
        };

        let touched = 0;
        // サイトHTML自体の直接書き換え（指定セレクターのinnerHTML置換）
        if (cfg.directRewrite && cfg.directRewrite.selector && typeof cfg.directRewrite.html === "string" && cfg.directRewrite.html.trim()) {
          touched += applyRewriteRule({
            op: "replace_html",
            selector: cfg.directRewrite.selector,
            html: cfg.directRewrite.html
          });
        }

        // リライトルールを順次適用
        const rules = Array.isArray(cfg.rewrites) ? cfg.rewrites : [];
        rules.forEach((r) => { touched += applyRewriteRule(r); });

        // 1HTML ポップアップの組み込み
        const rawHtml = String(cfg.popupHtml || "").trim();
        if (rawHtml) {
          const prev = document.getElementById(POPUP_HOST_ID);
          if (prev) prev.remove();

          const host = document.createElement("div");
          host.id = POPUP_HOST_ID;
          host.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483647;";
          const shadow = host.attachShadow({ mode: "open" });

          const st = document.createElement("style");
          st.textContent = `
            .mh-pbox { width:400px; height:480px; min-width:280px; min-height:200px; resize:both; overflow:hidden; display:flex; flex-direction:column; background:#fff; border:2px solid #0f766e; border-radius:14px; box-shadow:0 16px 40px rgba(15,23,42,.3); font-family:system-ui,-apple-system,sans-serif; }
            .mh-phead { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 12px; background:linear-gradient(135deg,#0f766e,#0369a1); color:#fff; font-size:12.5px; font-weight:700; cursor:move; user-select:none; }
            .mh-pbtns { display:flex; gap:4px; }
            .mh-pbtn { background:rgba(255,255,255,.22); border:none; color:#fff; border-radius:5px; padding:2px 8px; cursor:pointer; font-size:11.5px; font-weight:700; }
            .mh-pframe { flex:1; width:100%; border:none; background:#fff; }
          `;
          shadow.appendChild(st);

          const box = document.createElement("div");
          box.className = "mh-pbox";

          const head = document.createElement("div");
          head.className = "mh-phead";
          const title = document.createElement("span");
          title.textContent = `🧩 ${cfg.name || "MYHOME 1HTML ポップアップ"}`;
          const btns = document.createElement("div");
          btns.className = "mh-pbtns";
          const minBtn = document.createElement("button");
          minBtn.className = "mh-pbtn";
          minBtn.textContent = "▾";
          const closeBtn = document.createElement("button");
          closeBtn.className = "mh-pbtn";
          closeBtn.textContent = "✕";
          btns.appendChild(minBtn);
          btns.appendChild(closeBtn);
          head.appendChild(title);
          head.appendChild(btns);

          const iframe = document.createElement("iframe");
          iframe.className = "mh-pframe";
          iframe.sandbox = "allow-scripts allow-forms allow-modals";
          iframe.srcdoc = rawHtml;

          box.appendChild(head);
          box.appendChild(iframe);
          shadow.appendChild(box);
          document.body.appendChild(host);

          // 1HTML iframe ⇔ 親ページ双方向ブリッジ (postMessage)
          if (!window.__myhomePopupBridgeAttached) {
            window.__myhomePopupBridgeAttached = true;
            window.addEventListener("message", (ev) => {
              const d = ev && ev.data;
              if (!d || d.type !== "MYHOME_POPUP_BRIDGE") return;
              applyRewriteRule({
                op: d.action || d.op,
                selector: d.selector,
                value: d.value,
                html: d.html,
                text: d.text,
                css: d.css
              });
            });
          }

          let collapsed = false;
          minBtn.addEventListener("click", () => {
            collapsed = !collapsed;
            iframe.style.display = collapsed ? "none" : "block";
            box.style.height = collapsed ? "auto" : "480px";
            minBtn.textContent = collapsed ? "▸" : "▾";
          });
          closeBtn.addEventListener("click", () => host.remove());

          let dragging = false, sx = 0, sy = 0, or = 18, ob = 18;
          head.addEventListener("mousedown", (e) => {
            if (e.target === minBtn || e.target === closeBtn) return;
            dragging = true; sx = e.clientX; sy = e.clientY;
            or = parseInt(host.style.right || "18", 10);
            ob = parseInt(host.style.bottom || "18", 10);
          });
          document.addEventListener("mousemove", (e) => {
            if (!dragging) return;
            host.style.right = Math.max(4, or - (e.clientX - sx)) + "px";
            host.style.bottom = Math.max(4, ob - (e.clientY - sy)) + "px";
          });
          document.addEventListener("mouseup", () => { dragging = false; });
        }

        return { touched, hasPopup: !!rawHtml };
      }
    });
  }

  async function restoreOriginalPageInActiveTab() {
    try {
      const tab = await getActiveHttpTab();
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          ["myhome-auto-form-popup-host", "myhome-1html-popup-host", "myhome-rewrite-style"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.remove();
          });
          document.querySelectorAll(".myhome-injected-fragment").forEach((el) => el.remove());
          document.querySelectorAll("[data-myhome-orig-html]").forEach((el) => {
            el.innerHTML = el.getAttribute("data-myhome-orig-html");
            el.removeAttribute("data-myhome-orig-html");
          });
          document.querySelectorAll("[data-myhome-orig-text]").forEach((el) => {
            el.textContent = el.getAttribute("data-myhome-orig-text");
            el.removeAttribute("data-myhome-orig-text");
          });
          document.querySelectorAll("[data-myhome-orig-display]").forEach((el) => {
            el.style.display = el.getAttribute("data-myhome-orig-display");
            el.removeAttribute("data-myhome-orig-display");
          });
        }
      });
      setStatus("♻️ ポップアップとHTML書き換えをすべて元に戻したよ！", true);
    } catch (err) {
      setStatus(`❌ 復元エラー: ${err.message}`, false);
    }
  }

  /* ==================== 3. サイトHTML直接取得 ＆ クリック要素選択 ==================== */
  async function pullDirectHtmlFromActiveTab() {
    try {
      const tab = await getActiveHttpTab();
      const selector = String($("sitePRDirectTargetSelector")?.value || "body").trim() || "body";
      setStatus(`⏳ 「${selector}」のHTMLを取得中...`, true);
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [selector],
        func: (sel) => {
          const el = document.querySelector(sel);
          if (!el) return { ok: false, error: `要素が見つかりません: ${sel}` };
          const orig = el.getAttribute("data-myhome-orig-html");
          return { ok: true, html: orig !== null ? orig : el.innerHTML };
        }
      });
      const res = results?.[0]?.result;
      if (!res || !res.ok) throw new Error(res?.error || "HTML取得に失敗しました");
      if ($("sitePRDirectHtmlInput")) $("sitePRDirectHtmlInput").value = res.html || "";
      setStatus(`📥 「${selector}」のHTML（${(res.html || "").length}文字）を取り込んだよ！`, true);
    } catch (err) {
      setStatus(`❌ HTML取込エラー: ${err.message}`, false);
    }
  }

  async function startElementPickerInActiveTab() {
    try {
      const tab = await getActiveHttpTab();
      setStatus("🎯 対象ページ上で書き換えたい場所をクリックしてね！（Escでキャンセル）", true);
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          if (window.__myhomeElementPickerCleanup) {
            window.__myhomeElementPickerCleanup();
          }
          const cssEscape = (str) => {
            if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(str);
            return String(str).replace(/([^\w-])/g, "\\$1");
          };
          const buildSelector = (el) => {
            if (!el || el === document.body) return "body";
            if (el.id) return `#${cssEscape(el.id)}`;
            const parts = [];
            let cur = el;
            while (cur && cur.nodeType === 1 && cur.tagName.toLowerCase() !== "html") {
              let part = cur.tagName.toLowerCase();
              if (cur.id) {
                parts.unshift(`#${cssEscape(cur.id)}`);
                break;
              }
              const parent = cur.parentElement;
              if (parent) {
                const siblings = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
                if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
              }
              parts.unshift(part);
              cur = parent;
            }
            return parts.join(" > ");
          };

          const banner = document.createElement("div");
          banner.id = "myhome-picker-banner";
          banner.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#0f766e;color:#fff;padding:8px 16px;border-radius:99px;font:700 12px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none;";
          banner.textContent = "🎯 書き換えたい要素をクリックしてください（Escでキャンセル）";
          document.body.appendChild(banner);

          let lastEl = null;
          let lastOutline = "";

          const clearHighlight = () => {
            if (lastEl) {
              lastEl.style.outline = lastOutline;
              lastEl = null;
            }
          };

          const onMove = (e) => {
            const el = e.target;
            if (!el || el === banner || el.id === "myhome-auto-form-popup-host" || el.id === "myhome-1html-popup-host") return;
            if (lastEl === el) return;
            clearHighlight();
            lastEl = el;
            lastOutline = el.style.outline;
            el.style.outline = "3px dashed #f59e0b";
          };

          const cleanup = () => {
            clearHighlight();
            banner.remove();
            document.removeEventListener("mousemove", onMove, true);
            document.removeEventListener("click", onClick, true);
            document.removeEventListener("keydown", onKeyDown, true);
            delete window.__myhomeElementPickerCleanup;
          };

          const onClick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            const el = e.target;
            const selector = buildSelector(el);
            const html = el.getAttribute("data-myhome-orig-html") ?? el.innerHTML;
            cleanup();
            chrome.runtime.sendMessage({
              type: "MYHOME_SITE_PICKED_ELEMENT",
              selector,
              html,
              tag: el.tagName.toLowerCase()
            });
          };

          const onKeyDown = (e) => {
            if (e.key === "Escape") {
              cleanup();
              chrome.runtime.sendMessage({ type: "MYHOME_SITE_PICKER_CANCELLED" });
            }
          };

          window.__myhomeElementPickerCleanup = cleanup;
          document.addEventListener("mousemove", onMove, true);
          document.addEventListener("click", onClick, true);
          document.addEventListener("keydown", onKeyDown, true);
        }
      });
    } catch (err) {
      setStatus(`❌ ピッカー起動エラー: ${err.message}`, false);
    }
  }

  async function generateWholePageMyhomeSample() {
    try {
      const tab = await getActiveHttpTab();
      setStatus("⏳ 現ページの入力欄・ボタンを解析してMYHOME化HTMLを生成中...", true);
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const cssEscape = (str) => {
            if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(str);
            return String(str).replace(/([^\w-])/g, "\\$1");
          };
          const buildSelector = (el) => {
            if (el.id) return `#${cssEscape(el.id)}`;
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
              if (cur.id) { parts.unshift(`#${cssEscape(cur.id)}`); break; }
              const parent = cur.parentElement;
              if (parent) {
                const siblings = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
                if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
              }
              parts.unshift(part);
              cur = parent;
            }
            return parts.join(" > ");
          };
          const fields = Array.from(document.querySelectorAll("input, textarea, select"))
            .filter((el) => {
              const t = (el.getAttribute("type") || "").toLowerCase();
              return !["hidden", "submit", "button", "reset", "image"].includes(t);
            })
            .slice(0, 15)
            .map((el, i) => ({
              label: el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("name") || el.id || `項目${i + 1}`,
              tag: el.tagName.toLowerCase(),
              selector: buildSelector(el),
              val: el.value || ""
            }));
          const origBody = document.body.getAttribute("data-myhome-orig-html") ?? document.body.innerHTML;
          return { title: document.title || location.href, fields, origBody };
        }
      });
      const info = results?.[0]?.result;
      if (!info) throw new Error("ページ情報を取得できませんでした");

      const fieldRows = (info.fields || []).map((f, i) => `
      <div style="margin-bottom:10px;background:#fff;padding:10px;border-radius:8px;border:1px solid #cbd5e1;">
        <label style="display:block;font-size:12px;font-weight:700;color:#0f766e;margin-bottom:4px;">${escapeHtml(f.label)} <span style="font-weight:400;color:#64748b;font-size:10px;">(${escapeHtml(f.selector)})</span></label>
        <input data-sync-selector="${escapeHtml(f.selector)}" value="${escapeHtml(f.val)}" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #94a3b8;border-radius:6px;font-size:13px;" />
      </div>`).join("");

      const wholeHtml = `<div style="font-family:system-ui,sans-serif;max-width:880px;margin:24px auto;padding:20px;background:#f8fafc;border:2px solid #0f766e;border-radius:16px;box-shadow:0 12px 32px rgba(15,23,42,.12);color:#0f172a;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #ccfbf1;padding-bottom:12px;margin-bottom:16px;">
    <div>
      <div style="font-size:11px;font-weight:700;color:#0f766e;">🪄 MYHOME ページ丸ごと書き換えモード</div>
      <h1 style="margin:2px 0 0;font-size:20px;">${escapeHtml(info.title)}</h1>
    </div>
    <button type="button" onclick="var w=document.getElementById('myhome-orig-stage');w.style.display=w.style.display==='none'?'block':'none';" style="background:#e2e8f0;color:#0f172a;border:none;border-radius:8px;padding:8px 12px;font-weight:700;cursor:pointer;">👁️ 元画面を表示/隠す</button>
  </div>
  <div style="display:grid;grid-template-columns:1fr;gap:8px;">
    ${fieldRows || '<div style="padding:16px;background:#fff;border-radius:8px;color:#64748b;">入力項目は検出されませんでしたが、このHTMLを自由に編集してサイトを作り替えられます！</div>'}
  </div>
  <div style="margin-top:14px;display:flex;gap:8px;">
    <button type="button" onclick="document.querySelectorAll('[data-sync-selector]').forEach(function(src){var t=document.querySelector('#myhome-orig-stage '+src.getAttribute('data-sync-selector'))||document.querySelector(src.getAttribute('data-sync-selector'));if(t){t.value=src.value;t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));}});alert('元画面の入力欄へ同期したよ！');" style="flex:1;background:#0f766e;color:#fff;border:none;border-radius:8px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">🚀 元サイトの機能へ一括同期</button>
  </div>
</div>
<div id="myhome-orig-stage" style="display:none;">
${info.origBody}
</div>`;

      if ($("sitePRDirectTargetSelector")) $("sitePRDirectTargetSelector").value = "body";
      if ($("sitePRDirectHtmlInput")) $("sitePRDirectHtmlInput").value = wholeHtml;
      if ($("sitePRNameInput") && !$("sitePRNameInput").value) {
        $("sitePRNameInput").value = `${info.title.slice(0, 24)} MYHOME化`;
      }
      setStatus("🧪 元画面の機能を裏に保ったまま書き換えるMYHOME HTMLを生成したよ！", true);
    } catch (err) {
      setStatus(`❌ 生成エラー: ${err.message}`, false);
    }
  }

  /* ==================== 4. UI & 承認モーダル ==================== */
  function readEditorConfig(directOnly = false) {
    const name = String($("sitePRNameInput")?.value || "").trim() || "MYHOME ポップアップ＆書き換え";
    const urlPattern = String($("sitePRUrlInput")?.value || "").trim() || "*";
    const directSelector = String($("sitePRDirectTargetSelector")?.value || "body").trim() || "body";
    const directHtml = String($("sitePRDirectHtmlInput")?.value || "").trim();
    const directRewrite = directHtml ? { selector: directSelector, html: directHtml } : null;

    if (directOnly) {
      if (!directRewrite) throw new Error("書き換え後のHTMLを入力してね");
      return {
        id: editingRewriteId || `prw_${Date.now()}`,
        name,
        urlPattern,
        directRewrite,
        popupHtml: "",
        rewrites: [],
        updatedAt: new Date().toISOString()
      };
    }

    const popupHtml = String($("sitePRHtmlInput")?.value || "").trim();
    const rawRewrites = String($("sitePRRewriteJsonInput")?.value || "").trim();
    const rewrites = rawRewrites ? JSON.parse(rawRewrites) : [];
    if (!Array.isArray(rewrites)) throw new Error("HTML書き換えJSONは配列にしてね");
    if (!popupHtml && !rewrites.length && !directRewrite) {
      throw new Error("1HTMLコード・直接書き換えHTML・ルールJSONのいずれかを入力してね");
    }
    return {
      id: editingRewriteId || `prw_${Date.now()}`,
      name,
      urlPattern,
      directRewrite,
      popupHtml,
      rewrites,
      updatedAt: new Date().toISOString()
    };
  }

  function requestInjectWithApproval(cfg) {
    getActiveHttpTab().then((tab) => {
      const htmlSummary = cfg.popupHtml ? `あり (${cfg.popupHtml.length}文字)` : "なし";
      const directSummary = cfg.directRewrite && cfg.directRewrite.html
        ? `対象「${cfg.directRewrite.selector}」を置換 (${cfg.directRewrite.html.length}文字)`
        : "なし";
      const bodyHtml = `
        <div style="font-size:12px;line-height:1.5;">
          <div><b>🪄 定義名:</b> ${escapeHtml(cfg.name)}</div>
          <div><b>🌐 適用先:</b> ${escapeHtml(tab.title || tab.url)}</div>
          <div><b>✏️ サイトHTML直接書き換え:</b> ${escapeHtml(directSummary)}</div>
          <div><b>🧩 1HTMLポップアップ:</b> ${escapeHtml(htmlSummary)}</div>
          <div><b>⚙️ 追加ルール:</b> ${(cfg.rewrites || []).length}件</div>
          <div style="margin-top:8px;padding:6px 8px;border-radius:6px;background:#fefce8;border:1px solid #fde047;font-size:10.5px;color:#854d0e;">
            🛡️ いつでも「♻️ 元に戻す」ボタンで非破壊リセットできます。
          </div>
        </div>
      `;
      if (typeof openMyhomeModal === "function") {
        openMyhomeModal({
          title: "🛡️ ポップアップ組み込み ＆ HTML書き換え承認",
          bodyHtml,
          confirmText: "✅ 承認してサイトに適用",
          showConfirm: true,
          onConfirm: async () => {
            await injectCustomHtmlAndRewriteIntoTab(tab.id, cfg);
            setStatus(`🚀 「${cfg.name}」を画面に適用したよ！`, true);
          }
        });
      } else if (window.confirm(`「${cfg.name}」を今のサイトに適用する？`)) {
        injectCustomHtmlAndRewriteIntoTab(tab.id, cfg).then(() => {
          setStatus(`🚀 「${cfg.name}」を画面に適用したよ！`, true);
        });
      }
    }).catch((err) => setStatus(`❌ ${err.message}`, false));
  }

  function renderPresetList() {
    const listEl = $("sitePRPresetList");
    const badge = $("sitePRCountBadge");
    if (badge) badge.textContent = `${rewritePresets.length}件`;
    if (!listEl) return;
    listEl.innerHTML = "";
    if (!rewritePresets.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:11px;color:var(--muted);padding:6px;text-align:center;border:1px dashed var(--line);border-radius:6px;";
      empty.textContent = "保存済みのポップアップ＆HTML書き換えレシピはまだありません";
      listEl.appendChild(empty);
      return;
    }
    rewritePresets.forEach((p, idx) => {
      const row = document.createElement("div");
      row.style.cssText = "border:1px solid var(--border,#e2e8f0);border-radius:8px;padding:6px 8px;background:#fff;display:flex;flex-direction:column;gap:4px;";
      const hasDirect = !!(p.directRewrite && p.directRewrite.html);
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11.5px;font-weight:700;">🪄 ${escapeHtml(p.name)}</span>
          <span style="font-size:10px;color:#0f766e;">直接書換:${hasDirect ? "有" : "無"} / 1HTML:${p.popupHtml ? "有" : "無"} / ルール:${(p.rewrites || []).length}</span>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button type="button" class="btn btn-teal btn-xs prw-apply-btn">🛡️ 適用</button>
          <button type="button" class="btn btn-sub btn-xs prw-edit-btn">✏️ 編集</button>
          <button type="button" class="btn btn-sub btn-xs prw-sb-btn" title="このレシピをSupabaseへ保存">☁️</button>
          <button type="button" class="btn btn-sub btn-xs prw-del-btn">🗑️</button>
        </div>
      `;
      row.querySelector(".prw-apply-btn")?.addEventListener("click", () => requestInjectWithApproval(p));
      row.querySelector(".prw-edit-btn")?.addEventListener("click", () => {
        editingRewriteId = p.id;
        if ($("sitePRNameInput")) $("sitePRNameInput").value = p.name || "";
        if ($("sitePRUrlInput")) $("sitePRUrlInput").value = p.urlPattern || "*";
        if ($("sitePRDirectTargetSelector")) $("sitePRDirectTargetSelector").value = p.directRewrite?.selector || "body";
        if ($("sitePRDirectHtmlInput")) $("sitePRDirectHtmlInput").value = p.directRewrite?.html || "";
        if ($("sitePRHtmlInput")) $("sitePRHtmlInput").value = p.popupHtml || "";
        if ($("sitePRRewriteJsonInput")) $("sitePRRewriteJsonInput").value = JSON.stringify(p.rewrites || [], null, 2);
        const wrap = $("sitePREditorWrap");
        if (wrap) wrap.style.display = "block";
        setStatus(`✏️ 「${p.name}」を読み込んだよ`, null);
      });
      row.querySelector(".prw-sb-btn")?.addEventListener("click", () => pushPresetsToSupabase([p]));
      row.querySelector(".prw-del-btn")?.addEventListener("click", async () => {
        if (!window.confirm(`「${p.name}」を削除する？`)) return;
        rewritePresets.splice(idx, 1);
        await savePresets();
        renderPresetList();
        setStatus("🗑️ レシピを削除したよ", true);
      });
      listEl.appendChild(row);
    });
  }

  function loadSampleIntoEditor() {
    const wrap = $("sitePREditorWrap");
    if (wrap) wrap.style.display = "block";
    if ($("sitePRNameInput")) $("sitePRNameInput").value = "MYHOME 1HTML統合フォーム＆画面快適化";
    if ($("sitePRUrlInput")) $("sitePRUrlInput").value = "*";
    if ($("sitePRHtmlInput")) {
      $("sitePRHtmlInput").value = `<!DOCTYPE html>
<html lang="ja">
<head><meta charset="UTF-8"><style>
  body { font-family: system-ui, sans-serif; margin: 12px; background: #f8fafc; color: #0f172a; }
  h3 { margin: 0 0 8px; color: #0f766e; font-size: 14px; }
  input, textarea { width: 100%; box-sizing: border-box; padding: 7px; margin-bottom: 8px; border: 1px solid #cbd5e1; border-radius: 6px; }
  button { width: 100%; padding: 8px; border: none; border-radius: 7px; background: #0f766e; color: #fff; font-weight: 700; cursor: pointer; }
</style></head>
<body>
  <h3>🪄 MYHOME 1HTML 操作窓口</h3>
  <input id="sel" type="text" value="input, textarea" placeholder="書き込み先セレクター" />
  <textarea id="val" rows="3" placeholder="元サイトに書き込む内容"></textarea>
  <button onclick="send('fill')">🚀 元サイトへ書き込む</button>
  <script>
    function send(action) {
      window.parent.postMessage({
        type: "MYHOME_POPUP_BRIDGE",
        action: action,
        selector: document.getElementById("sel").value,
        value: document.getElementById("val").value
      }, "*");
    }
  </script>
</body>
</html>`;
    }
    if ($("sitePRRewriteJsonInput")) {
      $("sitePRRewriteJsonInput").value = JSON.stringify([
        { op: "inject_css", css: "input, textarea, select { border: 2px solid #0d9488 !important; }" },
        { op: "set_text", selector: "h1", text: "✨ MYHOME 快適化モード適用中" }
      ], null, 2);
    }
    setStatus("🧪 1HTML＋HTML書き換えサンプルをセットしたよ！", true);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if (msg.type === "MYHOME_SITE_PICKED_ELEMENT") {
      const wrap = $("sitePREditorWrap");
      if (wrap) wrap.style.display = "block";
      if ($("sitePRDirectTargetSelector")) $("sitePRDirectTargetSelector").value = msg.selector || "body";
      if ($("sitePRDirectHtmlInput")) $("sitePRDirectHtmlInput").value = msg.html || "";
      setStatus(`🎯 要素「${msg.selector}」(<${msg.tag}>) のHTMLを取り込んだよ！そのまま書き換えてね✨`, true);
    } else if (msg.type === "MYHOME_SITE_PICKER_CANCELLED") {
      setStatus("🎯 要素選択をキャンセルしたよ", null);
    }
  });


  /* ==================== 5. DuckDB & Supabase / AppSheet 連携 ==================== */
  const SUPABASE_SITE_REWRITES_DDL = `CREATE TABLE IF NOT EXISTS public.site_rewrites (
  id text PRIMARY KEY,
  name text NOT NULL,
  url_pattern text NOT NULL DEFAULT '*',
  target_selector text NOT NULL DEFAULT 'body',
  rewrite_html text DEFAULT '',
  popup_html text DEFAULT '',
  rewrite_rules_json text DEFAULT '[]',
  is_active boolean NOT NULL DEFAULT true,
  notes text DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);`;

  function presetToDbRow(p) {
    return {
      id: String(p.id || `prw_${Date.now()}`),
      name: String(p.name || "MYHOME 書き換えレシピ"),
      url_pattern: String(p.urlPattern || "*"),
      target_selector: String(p.directRewrite?.selector || "body"),
      rewrite_html: String(p.directRewrite?.html || ""),
      popup_html: String(p.popupHtml || ""),
      rewrite_rules_json: JSON.stringify(Array.isArray(p.rewrites) ? p.rewrites : []),
      is_active: p.isActive !== false,
      notes: String(p.notes || ""),
      updated_at: p.updatedAt || new Date().toISOString()
    };
  }

  function dbRowToPreset(r) {
    let rewrites = [];
    try {
      const parsed = typeof r.rewrite_rules_json === "string"
        ? JSON.parse(r.rewrite_rules_json || "[]")
        : (Array.isArray(r.rewrite_rules_json) ? r.rewrite_rules_json : []);
      if (Array.isArray(parsed)) rewrites = parsed;
    } catch (_) {}
    const directHtml = String(r.rewrite_html || "").trim();
    const targetSel = String(r.target_selector || "body").trim() || "body";
    return {
      id: String(r.id || `prw_${Date.now()}`),
      name: String(r.name || "MYHOME 書き換えレシピ"),
      urlPattern: String(r.url_pattern || "*"),
      directRewrite: directHtml ? { selector: targetSel, html: directHtml } : null,
      popupHtml: String(r.popup_html || ""),
      rewrites,
      isActive: r.is_active !== false && String(r.is_active) !== "false",
      notes: String(r.notes || ""),
      updatedAt: r.updated_at || new Date().toISOString()
    };
  }

  function syncPresetsToDuckDB(targetPresets = rewritePresets) {
    try {
      if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql === "function") {
        window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
          "CREATE TABLE IF NOT EXISTS site_rewrites (id VARCHAR, name VARCHAR, url_pattern VARCHAR, target_selector VARCHAR, rewrite_html VARCHAR, popup_html VARCHAR, rewrite_rules_json VARCHAR, is_active VARCHAR, notes VARCHAR, updated_at VARCHAR);"
        );
      }
      if (typeof state === "undefined") {
        throw new Error("DuckDB テーブルストアが初期化されていません");
      }
      state.csvTables = state.csvTables || {};
      const cols = ["id", "name", "url_pattern", "target_selector", "rewrite_html", "popup_html", "rewrite_rules_json", "is_active", "notes", "updated_at"];
      if (!state.csvTables["site_rewrites"]) {
        state.csvTables["site_rewrites"] = { name: "site_rewrites", columns: cols, rows: [], source: "site_rewrites_sync" };
      }
      const tbl = state.csvTables["site_rewrites"];
      tbl.columns = cols;
      const byId = new Map((tbl.rows || []).map((row) => [String(row.id), row]));
      (targetPresets || []).forEach((p) => {
        const row = presetToDbRow(p);
        row.is_active = String(row.is_active);
        byId.set(row.id, row);
      });
      tbl.rows = Array.from(byId.values());
      if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql === "function") {
        window.myhomeCsvPlugin.tryExecuteLocalCsvSql("CREATE TABLE IF NOT EXISTS site_rewrites (id VARCHAR);");
      }
      chrome.storage.local.set({ myhome_ext_csv_tables_v25: state.csvTables });
      setStatus(`🦆 DuckDB「site_rewrites」へ ${tbl.rows.length}件 同期したよ！（⚡ SQLタブで確認OK）`, true);
      return tbl.rows.length;
    } catch (err) {
      setStatus(`❌ DuckDB同期エラー: ${err.message}`, false);
      return 0;
    }
  }

  async function getSupabaseConnForRewrite() {
    const stored = await new Promise((resolve) => {
      chrome.storage.local.get(["myhome_ext_config_v2"], (res) => resolve(res?.myhome_ext_config_v2 || {}));
    });
    const useEl = $("cfgUseSupabaseCheck");
    const useSb = useEl ? Boolean(useEl.checked) : Boolean(stored.useSupabase);
    const sbUrl = ($("cfgSbUrl")?.value || stored.sbUrl || "").trim().replace(/\/+$/, "");
    const sbKey = ($("cfgSbKey")?.value || stored.sbKey || "").trim();
    if (!useSb) {
      throw new Error("⚙️ 設定タブの「Supabase 外部接続を有効にする」をONにしてね");
    }
    if (!sbUrl || !sbKey) {
      throw new Error("⚙️ 設定タブに Supabase URL と API Key を入力してね");
    }
    return { sbUrl, sbKey };
  }

  async function ensureSupabaseSiteRewritesTable(conn) {
    const endpoint = `${conn.sbUrl}/rest/v1/rpc/exec_sql`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ query: SUPABASE_SITE_REWRITES_DDL })
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`テーブル作成失敗 (HTTP ${res.status}): ${txt.slice(0, 160)}`);
    }
  }

  async function pushPresetsToSupabase(targetPresets = rewritePresets) {
    try {
      if (!targetPresets || !targetPresets.length) {
        throw new Error("保存するレシピがまだありません。先に「💾 レシピ保存」をしてね");
      }
      setStatus("⏳ Supabase「site_rewrites」へ保存中...", true);
      const conn = await getSupabaseConnForRewrite();
      await ensureSupabaseSiteRewritesTable(conn);

      const rows = targetPresets.map(presetToDbRow);
      const endpoint = `${conn.sbUrl}/rest/v1/site_rewrites?on_conflict=id`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: conn.sbKey,
          Authorization: `Bearer ${conn.sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify(rows)
      });
      const txt = await res.text();
      if (!res.ok) {
        throw new Error(`Supabase保存エラー (HTTP ${res.status}): ${txt.slice(0, 160)}`);
      }
      syncPresetsToDuckDB(targetPresets);
      setStatus(`☁️ Supabase「site_rewrites」＆DuckDBへ ${rows.length}件 保存したよ！（AppSheetから管理OK✨）`, true);
    } catch (err) {
      setStatus(`❌ Supabase保存エラー: ${err.message}`, false);
    }
  }

  async function pullPresetsFromSupabase() {
    try {
      setStatus("⏳ Supabase「site_rewrites」から読み込み中...", true);
      const conn = await getSupabaseConnForRewrite();
      const endpoint = `${conn.sbUrl}/rest/v1/site_rewrites?select=*&order=updated_at.desc`;
      const res = await fetch(endpoint, {
        method: "GET",
        headers: {
          apikey: conn.sbKey,
          Authorization: `Bearer ${conn.sbKey}`
        }
      });
      const txt = await res.text();
      if (!res.ok) {
        throw new Error(`Supabase読込エラー (HTTP ${res.status}): ${txt.slice(0, 160)}`);
      }
      const rows = txt ? JSON.parse(txt) : [];
      if (!Array.isArray(rows) || !rows.length) {
        setStatus("ℹ️ Supabase「site_rewrites」にデータはまだありません", null);
        return;
      }
      const byId = new Map(rewritePresets.map((p) => [p.id, p]));
      rows.forEach((r) => {
        const p = dbRowToPreset(r);
        byId.set(p.id, p);
      });
      rewritePresets = Array.from(byId.values());
      await savePresets();
      renderPresetList();
      syncPresetsToDuckDB(rewritePresets);
      setStatus(`📥 Supabaseから ${rows.length}件 取り込んでDuckDBにも同期したよ！`, true);
    } catch (err) {
      setStatus(`❌ Supabase読込エラー: ${err.message}`, false);
    }
  }

  async function copyAppSheetSqlToClipboard() {
    try {
      await navigator.clipboard.writeText(SUPABASE_SITE_REWRITES_DDL);
      setStatus("📋 AppSheet/Supabase用 SQL (public.site_rewrites) をコピーしたよ！AppSheetでKey=id, Label=nameに設定してね✨", true);
    } catch (_) {
      setStatus("📋 コピーに失敗しました。設定タブまたはSQLタブから実行してね", false);
    }
  }

  function init() {
    $("sitePRAutoFormBtn")?.addEventListener("click", injectAutoFormPopupIntoActiveTab);
    $("sitePRSyncDuckBtn")?.addEventListener("click", () => syncPresetsToDuckDB(rewritePresets));
    $("sitePRPushSupabaseBtn")?.addEventListener("click", () => pushPresetsToSupabase(rewritePresets));
    $("sitePRPullSupabaseBtn")?.addEventListener("click", pullPresetsFromSupabase);
    $("sitePRCopySqlBtn")?.addEventListener("click", copyAppSheetSqlToClipboard);
    $("sitePRRestoreBtn")?.addEventListener("click", restoreOriginalPageInActiveTab);
    $("sitePRToggleEditorBtn")?.addEventListener("click", () => {
      const wrap = $("sitePREditorWrap");
      if (wrap) wrap.style.display = wrap.style.display === "none" ? "block" : "none";
    });
    $("sitePRPullHtmlBtn")?.addEventListener("click", pullDirectHtmlFromActiveTab);
    $("sitePRPickElementBtn")?.addEventListener("click", startElementPickerInActiveTab);
    $("sitePRDirectSampleBtn")?.addEventListener("click", generateWholePageMyhomeSample);
    $("sitePRApplyDirectBtn")?.addEventListener("click", () => {
      try {
        requestInjectWithApproval(readEditorConfig(true));
      } catch (err) {
        setStatus(`❌ ${err.message}`, false);
      }
    });
    $("sitePRSampleBtn")?.addEventListener("click", loadSampleIntoEditor);
    $("sitePRRunBtn")?.addEventListener("click", () => {
      try {
        requestInjectWithApproval(readEditorConfig(false));
      } catch (err) {
        setStatus(`❌ ${err.message}`, false);
      }
    });
    $("sitePRSaveBtn")?.addEventListener("click", async () => {
      try {
        const cfg = readEditorConfig(false);
        const idx = rewritePresets.findIndex((x) => x.id === cfg.id);
        if (idx >= 0) rewritePresets[idx] = cfg;
        else rewritePresets.unshift(cfg);
        await savePresets();
        renderPresetList();
        setStatus(`💾 「${cfg.name}」を保存したよ！`, true);
      } catch (err) {
        setStatus(`❌ ${err.message}`, false);
      }
    });

    loadPresets().then(renderPresetList);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
