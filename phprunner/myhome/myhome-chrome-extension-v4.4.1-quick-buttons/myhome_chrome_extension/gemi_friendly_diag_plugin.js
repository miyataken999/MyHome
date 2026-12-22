/* ==================== v4.0.34: Gemiフレンドリー画面診断 & 必要機能・1HTML自動提案プラグイン ==================== */
(function () {
  let lastDiagResult = null;
  let lastGeneratedHtml = "";
  let isOverlayVisible = false;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setStatus(msg, color = "#64748b") {
    const el = $("gemiDiagStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = color;
  }

  async function getActiveTabSafe() {
    if (window.myhomePanelApi && typeof window.myhomePanelApi.getActiveTab === "function") {
      return await window.myhomePanelApi.getActiveTab();
    }
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs && tabs[0] ? tabs[0] : null;
  }

  function suggestExistingTools(diag) {
    const hints = [];
    if (diag.tableCount > 0) {
      hints.push("📊 ページ内に表(table)あり → 「⚡ SQL / DuckDB」で集計・クレンジング可能");
    }
    if (diag.fieldCount >= 2) {
      hints.push("🎯 入力欄あり → 「🎯 RPA自動入力 ON」や「🔍 入力欄→Gemi」で即アシスト可能");
    }
    if (diag.pseudoButtonCount > 0 || diag.idRate < 70) {
      hints.push("🧩 ID欠損・擬似ボタンあり → 右下の「✨ Gemi向け1HTML生成」で素直な補助画面を作ると安全");
    }
    if (diag.iframeCount > 0) {
      hints.push("🪟 iframe検出 → 内部フレームは別URLで開くとGemiが直接読みやすくなります");
    }
    if (hints.length === 0) {
      hints.push("🌟 素直な構造です！そのまま RPA / gasup / サイドバー連携に乗せられます");
    }
    return hints;
  }

  async function diagnoseActivePage() {
    setStatus("⏳ 現在のタブをGemi視点で診断中...", "#0f766e");
    try {
      const tab = await getActiveTabSafe();
      if (!tab || !tab.id) {
        setStatus("⚠️ アクティブなタブが見つかりません", "#dc2626");
        return null;
      }
      if (/^(chrome|edge|about|chrome-extension):/i.test(tab.url || "")) {
        setStatus("⚠️ ブラウザ内部ページ（chrome:// 等）は診断できません", "#b45309");
        return null;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const isVisible = (el) => {
            if (!el) return false;
            const st = window.getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || st.opacity === "0") return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          };

          const getLabelText = (el) => {
            if (el.id) {
              try {
                const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                if (lbl && lbl.innerText.trim()) return lbl.innerText.trim();
              } catch (_) {}
            }
            const parentLbl = el.closest("label");
            if (parentLbl && parentLbl.innerText.trim()) {
              return parentLbl.innerText.trim().replace(/\s+/g, " ").slice(0, 60);
            }
            const aria = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("title") || "";
            return aria.trim().slice(0, 60);
          };

          const buildSafeSelector = (el) => {
            if (el.id) {
              try {
                const s = `#${CSS.escape(el.id)}`;
                if (document.querySelectorAll(s).length === 1) return s;
              } catch (_) {}
            }
            const tag = el.tagName.toLowerCase();
            const name = el.getAttribute("name");
            if (name) return `${tag}[name="${name.replace(/"/g, '\\"')}"]`;
            return tag;
          };

          const rawFields = Array.from(document.querySelectorAll("input, textarea, select")).filter((el) => {
            if (!isVisible(el)) return false;
            const t = (el.getAttribute("type") || "text").toLowerCase();
            return !["hidden", "submit", "button", "reset", "image"].includes(t);
          });

          const rawButtons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"], a.btn, a.button')).filter(isVisible);
          const pseudoButtons = Array.from(document.querySelectorAll('div[onclick], span[onclick], div[role="button"], span[role="button"]')).filter(isVisible);

          const idCounts = {};
          document.querySelectorAll("[id]").forEach((el) => {
            if (el.id) idCounts[el.id] = (idCounts[el.id] || 0) + 1;
          });

          const inspectItems = [];
          let uniqueIdOk = 0;
          let labelOk = 0;
          const issues = [];

          const allTargets = [
            ...rawFields.map((el) => ({ el, kind: "field" })),
            ...rawButtons.map((el) => ({ el, kind: "button" }))
          ];

          allTargets.forEach(({ el, kind }, idx) => {
            const id = el.id || "";
            const hasUniqueId = Boolean(id && idCounts[id] === 1);
            const label = kind === "field"
              ? getLabelText(el)
              : (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 50);
            const hasLabel = Boolean(label);
            const tag = el.tagName.toLowerCase();
            const isStdTag = ["input", "textarea", "select", "button"].includes(tag);

            if (hasUniqueId) uniqueIdOk++;
            if (hasLabel) labelOk++;

            if (!hasUniqueId && idx < 15) {
              issues.push(`ID未設定/重複: ${tag}${label ? ` (${label})` : ""}`);
            }
            if (!hasLabel && idx < 15) {
              issues.push(`ラベルなし: ${buildSafeSelector(el)}`);
            }
            if (!isStdTag && idx < 15) {
              issues.push(`非標準ボタン(${tag}): ${label || buildSafeSelector(el)}`);
            }

            if (inspectItems.length < 25) {
              inspectItems.push({
                kind,
                tag,
                type: el.getAttribute("type") || tag,
                id,
                hasUniqueId,
                label,
                selector: buildSafeSelector(el),
                isStdTag
              });
            }
          });

          const totalInteractive = allTargets.length;
          const idRate = totalInteractive > 0 ? Math.round((uniqueIdOk / totalInteractive) * 100) : 100;
          const labelRate = totalInteractive > 0 ? Math.round((labelOk / totalInteractive) * 100) : 100;
          const stdCount = allTargets.filter((x) => ["input", "textarea", "select", "button"].includes(x.el.tagName.toLowerCase())).length;
          const stdRate = totalInteractive > 0 ? Math.round((stdCount / totalInteractive) * 100) : 100;

          const domCount = document.querySelectorAll("*").length;
          const slimOk = domCount <= 1800;
          const statusElCount = document.querySelectorAll("[data-status], [data-gemi-role], [aria-live]").length;
          const iframeCount = document.querySelectorAll("iframe").length;
          const tableCount = document.querySelectorAll("table").length;

          // 採点 (100点満点)
          let score = 0;
          score += Math.round(idRate * 0.35);
          score += Math.round(labelRate * 0.30);
          score += Math.round(stdRate * 0.20);
          score += slimOk ? 10 : 4;
          score += statusElCount > 0 ? 5 : (totalInteractive > 0 ? 2 : 5);
          if (iframeCount > 2) score = Math.max(10, score - 10);
          score = Math.min(100, Math.max(0, score));

          return {
            title: document.title || "(無題)",
            url: location.href,
            score,
            idRate,
            labelRate,
            stdRate,
            domCount,
            slimOk,
            fieldCount: rawFields.length,
            buttonCount: rawButtons.length,
            pseudoButtonCount: pseudoButtons.length,
            iframeCount,
            tableCount,
            statusElCount,
            issues: Array.from(new Set(issues)).slice(0, 8),
            items: inspectItems
          };
        }
      });

      const diag = results && results[0] ? results[0].result : null;
      if (!diag) {
        setStatus("⚠️ 診断結果を取得できませんでした", "#dc2626");
        return null;
      }

      lastDiagResult = diag;
      renderDiagResult(diag);
      setStatus(`✅ 診断完了: ${diag.score}点 (${diag.fieldCount}入力 / ${diag.buttonCount}ボタン)`, "#0f766e");
      return diag;
    } catch (err) {
      setStatus(`❌ 診断エラー: ${err.message || err}`, "#dc2626");
      return null;
    }
  }

  function renderDiagResult(diag) {
    const out = $("gemiDiagResultArea");
    if (!out) return;

    let badgeColor = "#16a34a";
    let rankText = "🌟 Gemi最高フレンドリー";
    if (diag.score < 50) {
      badgeColor = "#dc2626";
      rankText = "🔴 認識しづらい (補助1HTML推奨)";
    } else if (diag.score < 80) {
      badgeColor = "#d97706";
      rankText = "🟡 まずまず (一部ID/Label補強推奨)";
    } else if (diag.score < 92) {
      badgeColor = "#0f766e";
      rankText = "🟢 良好 (Gemi即操作OK)";
    }

    const toolHints = suggestExistingTools(diag);
    const issuesHtml = diag.issues.length > 0
      ? `<ul style="margin:4px 0 0 16px; padding:0; color:#b45309;">${diag.issues.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`
      : `<div style="color:#15803d; margin-top:2px;">✅ 大きな認識障害はありません！</div>`;

    const itemsPreview = diag.items.slice(0, 10).map((it) => {
      const idBadge = it.hasUniqueId
        ? `<span style="color:#0f766e; font-weight:700;">#${escapeHtml(it.id)}</span>`
        : `<span style="color:#dc2626;">⚠️ID無</span>`;
      const lbl = it.label ? escapeHtml(it.label) : `<span style="color:#94a3b8;">(ラベルなし)</span>`;
      return `<div style="font-size:10.5px; padding:2px 0; border-bottom:1px dashed #e2e8f0; display:flex; justify-content:space-between; gap:6px;">
        <span>[${escapeHtml(it.tag)}] ${lbl}</span>
        <span>${idBadge}</span>
      </div>`;
    }).join("");

    out.innerHTML = `
      <div style="padding:8px; border-radius:8px; border:1px solid #cbd5e1; background:#ffffff; margin-top:6px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <strong style="font-size:13px; color:${badgeColor};">${diag.score} / 100点</strong>
          <span style="font-size:11px; font-weight:700; color:${badgeColor};">${rankText}</span>
        </div>
        <div style="font-size:10.5px; color:#475569; margin-top:4px; display:flex; gap:8px; flex-wrap:wrap;">
          <span>ID率: <b>${diag.idRate}%</b></span>
          <span>ラベル率: <b>${diag.labelRate}%</b></span>
          <span>標準タグ率: <b>${diag.stdRate}%</b></span>
          <span>DOM数: <b>${diag.domCount}</b></span>
        </div>
        <div style="margin-top:6px; padding:6px; background:#f0fdfa; border-radius:6px; font-size:10.5px; color:#0f766e;">
          <strong>🧭 既存機能・判定アドバイス:</strong>
          <ul style="margin:3px 0 0 16px; padding:0;">${toolHints.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}</ul>
        </div>
        <div style="margin-top:6px; font-size:10.5px;">
          <strong>⚠️ 検出ポイント:</strong>
          ${issuesHtml}
        </div>
        ${itemsPreview ? `<div style="margin-top:6px; max-height:110px; overflow-y:auto;"><strong>📋 検出要素 (先頭10件):</strong>${itemsPreview}</div>` : ""}
      </div>
    `;
    out.style.display = "block";
  }

  async function togglePageHighlight() {
    try {
      const tab = await getActiveTabSafe();
      if (!tab || !tab.id || /^(chrome|edge|about|chrome-extension):/i.test(tab.url || "")) {
        setStatus("⚠️ このページではオーバーレイ表示できません", "#b45309");
        return;
      }
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const existing = document.querySelectorAll(".__myhome_gemi_diag_badge");
          if (existing.length > 0) {
            existing.forEach((el) => el.remove());
            return { visible: false, count: 0 };
          }
          const targets = Array.from(document.querySelectorAll('input, textarea, select, button, [role="button"]'));
          let count = 0;
          targets.forEach((el, idx) => {
            const st = window.getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden") return;
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            const badge = document.createElement("div");
            badge.className = "__myhome_gemi_diag_badge";
            const ok = Boolean(el.id);
            badge.textContent = ok ? `#${el.id}` : `⚠️NoID(${el.tagName.toLowerCase()}#${idx + 1})`;
            badge.style.cssText = `position:fixed; left:${Math.max(2, rect.left)}px; top:${Math.max(2, rect.top - 16)}px; z-index:2147483646; background:${ok ? "#0f766e" : "#dc2626"}; color:#fff; font-size:10px; font-family:monospace; padding:1px 5px; border-radius:4px; pointer-events:none; box-shadow:0 2px 6px rgba(0,0,0,0.25);`;
            document.body.appendChild(badge);
            count++;
          });
          return { visible: true, count };
        }
      });
      const r = results && results[0] ? results[0].result : null;
      isOverlayVisible = Boolean(r?.visible);
      if (isOverlayVisible) {
        setStatus(`🏷️ 画面上に ${r.count} 件の要素ラベルを仮表示中（もう一度押すと解除）`, "#0f766e");
      } else {
        setStatus("🧹 画面上の仮ラベル表示を解除しました", "#64748b");
      }
    } catch (err) {
      setStatus(`❌ オーバーレイ切替エラー: ${err.message || err}`, "#dc2626");
    }
  }

  function buildLocalFriendlyOneHtml(diag) {
    const title = (diag?.title || "Gemiフレンドリー補助画面").replace(/[<>&"]/g, "");
    const fields = (diag?.items || []).filter((x) => x.kind === "field").slice(0, 10);
    const fieldRows = (fields.length > 0
      ? fields
      : [
          { id: "item_id", label: "管理ID", type: "text" },
          { id: "item_name", label: "名称・内容", type: "text" },
          { id: "item_memo", label: "備考メモ", type: "textarea" }
        ]
    ).map((f, idx) => {
      const safeId = (f.id || `gemi_field_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
      const safeLbl = escapeHtml(f.label || `項目 ${idx + 1}`);
      if (f.tag === "textarea" || f.type === "textarea") {
        return `    <div class="field-row">
      <label for="${safeId}">${safeLbl}</label>
      <textarea id="${safeId}" name="${safeId}" rows="3" placeholder="${safeLbl}を入力"></textarea>
    </div>`;
      }
      return `    <div class="field-row">
      <label for="${safeId}">${safeLbl}</label>
      <input id="${safeId}" name="${safeId}" type="${f.type === "number" || f.type === "date" ? f.type : "text"}" placeholder="${safeLbl}を入力" />
    </div>`;
    }).join("\n");

    return `<!DOCTYPE html>
<!--
  【業務内容】${title} 用の Gemiフレンドリー補助 1HTML画面
  【設計規約】全入力欄に一意な id / label / name を付与し、拡張GemiとGAS doGet両方で即動作
-->
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}（Gemiフレンドリー版）</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 20px; }
    .card { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; box-shadow: 0 4px 16px rgba(15,23,42,0.06); }
    h1 { font-size: 18px; margin: 0 0 8px; color: #0f766e; }
    .status-pill { display: inline-block; font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #ccfbf1; color: #0f766e; font-weight: 700; margin-bottom: 14px; }
    .field-row { margin-bottom: 12px; display: flex; flex-direction: column; gap: 4px; }
    label { font-size: 13px; font-weight: 700; color: #334155; }
    input, textarea, select { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; }
    button { padding: 9px 14px; border: none; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }
    #btn-save-local { background: #0f766e; color: #fff; }
    #btn-export-json { background: #e2e8f0; color: #1e293b; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 8px; font-size: 12px; overflow-x: auto; margin-top: 14px; }
  </style>
</head>
<body>
  <main class="card" data-gemi-role="workspace" data-status="ready">
    <h1>🏠 ${title}（Gemiフレンドリー 1HTML）</h1>
    <div id="app-status" class="status-pill" data-status="ready">状態: 入力待機中</div>
    <form id="gemi-friendly-form">
${fieldRows}
      <div class="actions">
        <button id="btn-save-local" type="button">💾 内容確定・JSON反映</button>
        <button id="btn-export-json" type="button">📋 JSONコピー</button>
      </div>
    </form>
    <pre id="gemi-json-preview">{}</pre>
  </main>
  <script>
    (function () {
      const form = document.getElementById("gemi-friendly-form");
      const statusEl = document.getElementById("app-status");
      const previewEl = document.getElementById("gemi-json-preview");
      function collectData() {
        const data = {};
        Array.from(form.querySelectorAll("input, textarea, select")).forEach((el) => {
          if (el.id) data[el.id] = el.value;
        });
        return data;
      }
      document.getElementById("btn-save-local").addEventListener("click", () => {
        const data = collectData();
        previewEl.textContent = JSON.stringify(data, null, 2);
        statusEl.textContent = "状態: 確定済み (" + new Date().toLocaleTimeString() + ")";
        statusEl.setAttribute("data-status", "confirmed");
      });
      document.getElementById("btn-export-json").addEventListener("click", async () => {
        const txt = JSON.stringify(collectData(), null, 2);
        previewEl.textContent = txt;
        try { await navigator.clipboard.writeText(txt); } catch (_) {}
      });
    })();
  </script>
</body>
</html>`;
  }

  async function generateFriendlyOneHtml(preferAi = true) {
    if (!lastDiagResult) {
      await diagnoseActivePage();
    }
    const diag = lastDiagResult || { title: "新規業務フォーム", url: "", score: 100, items: [] };
    let htmlCode = "";

    if (preferAi && window.myhomePanelApi && typeof window.myhomePanelApi.isAiConfigured === "function" && window.myhomePanelApi.isAiConfigured()) {
      setStatus("⏳ Gemiが診断結果をもとに最適な1HTMLを生成中...", "#0f766e");
      try {
        const prompt = [
          "あなたはMyHomeStudioのGemiです。以下の現在開いている画面の診断結果をもとに、拡張機能Gemiが100%迷わず認識・操作できる「Gemiフレンドリーな単一HTML (1HTML)」を1つ生成してください。",
          "【必須ルール】",
          "1. すべての入力欄(input/textarea/select)とボタン(button)に意味のある一意な id と label[for] を必ず付ける。",
          "2. 先頭に <!-- 【業務内容】... --> コメントを入れる（gasup EQゲート対応）。",
          "3. data-status 属性で現在の状態（ready / confirmed等）が読めるようにする。",
          "4. 外部ライブラリに依存しない単一HTML（GAS doGetでもそのまま動く形）にし、```html ... ``` で1つだけ出力する。",
          `【対象ページ】${diag.title} (${diag.url})`,
          `【診断スコア】${diag.score}点 / 課題: ${(diag.issues || []).join(", ") || "なし"}`,
          `【検出項目】${JSON.stringify((diag.items || []).slice(0, 15))}`
        ].join("\n");

        const reply = await window.myhomePanelApi.generateRpaFieldText(prompt);
        const m = String(reply || "").match(/```html\s*\n([\s\S]*?)```/i) || String(reply || "").match(/```\s*\n([\s\S]*?)```/i);
        htmlCode = m ? m[1].trim() : "";
      } catch (err) {
        setStatus(`⚠️ AI生成に失敗したためローカル雛形で生成します (${err.message || err})`, "#b45309");
      }
    }

    if (!htmlCode) {
      htmlCode = buildLocalFriendlyOneHtml(diag);
    }

    lastGeneratedHtml = htmlCode;
    const codeBox = $("gemiDiagHtmlOutput");
    const wrap = $("gemiDiagOutputWrap");
    if (codeBox) codeBox.value = htmlCode;
    if (wrap) wrap.style.display = "block";
    setStatus("✨ Gemiフレンドリー 1HTML を生成しました！", "#16a34a");
    return htmlCode;
  }

  function sendGeneratedToGasUp() {
    const code = ($("gemiDiagHtmlOutput")?.value || lastGeneratedHtml || "").trim();
    if (!code) {
      setStatus("⚠️ 先に 1HTML を生成してね", "#b45309");
      return;
    }
    if (window.myhomeGasUp && typeof window.myhomeGasUp.openGasUpModal === "function") {
      window.myhomeGasUp.openGasUpModal();
      setTimeout(() => {
        const typeSel = $("gasupFileTypeSelect");
        const nameInp = $("gasupFileNameInput");
        const codeInp = $("gasupCodeInput");
        if (typeSel) typeSel.value = "HTML";
        if (nameInp) nameInp.value = "gemi_friendly_panel";
        if (codeInp) {
          codeInp.value = code;
          codeInp.dispatchEvent(new Event("input"));
        }
      }, 40);
    } else {
      setStatus("⚠️ gasupプラグインが読み込まれていません", "#dc2626");
    }
  }

  function openDrawer() {
    const box = $("gemiDiagBox");
    if (!box) return;
    box.style.display = box.style.display === "block" ? "none" : "block";
  }

  function initGemiFriendlyDiag() {
    $("openGemiDiagBtn")?.addEventListener("click", () => {
      const box = $("gemiDiagBox");
      if (!box) return;
      const willOpen = box.style.display !== "block";
      box.style.display = willOpen ? "block" : "none";
      if (willOpen && !lastDiagResult) {
        diagnoseActivePage();
      }
    });
    $("gemiDiagCloseBtn")?.addEventListener("click", () => {
      const box = $("gemiDiagBox");
      if (box) box.style.display = "none";
    });
    $("gemiDiagRunBtn")?.addEventListener("click", () => diagnoseActivePage());
    $("gemiDiagOverlayBtn")?.addEventListener("click", () => togglePageHighlight());
    $("gemiDiagGenAiBtn")?.addEventListener("click", () => generateFriendlyOneHtml(true));
    $("gemiDiagGenLocalBtn")?.addEventListener("click", () => generateFriendlyOneHtml(false));
    $("gemiDiagGasUpBtn")?.addEventListener("click", () => sendGeneratedToGasUp());
    $("gemiDiagPostChatBtn")?.addEventListener("click", () => {
      const code = ($("gemiDiagHtmlOutput")?.value || lastGeneratedHtml || "").trim();
      if (!code) return;
      window.myhomePanelApi?.appendChatBubble?.("assistant", `🩺 [Gemiフレンドリー 1HTML提案]\n\`\`\`html\n${code}\n\`\`\``);
      setStatus("💬 チャットタイムラインへ出力しました", "#0f766e");
    });
    $("gemiDiagCopyBtn")?.addEventListener("click", async () => {
      const code = ($("gemiDiagHtmlOutput")?.value || lastGeneratedHtml || "").trim();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        setStatus("📋 1HTMLをクリップボードにコピーしました", "#0f766e");
      } catch (e) {
        setStatus("⚠️ コピーに失敗しました", "#b45309");
      }
    });
  }

  window.myhomeGemiDiagApi = {
    diagnoseActivePage,
    togglePageHighlight,
    generateFriendlyOneHtml,
    openDrawer
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGemiFriendlyDiag);
  } else {
    initGemiFriendlyDiag();
  }
})();
