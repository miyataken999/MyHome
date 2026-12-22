// v4.4.1: チャット画面「⭐ よく使うボタン」バー＆カスタマイズ管理プラグイン
(function () {
  "use strict";

  const STORAGE_KEY = "myhome_chat_quick_buttons_v1";
  const COLLAPSED_KEY = "myhome_chat_quick_buttons_collapsed_v1";

  const ACTION_CATALOG = [
    { targetId: "addCurrentTabSiteBtn", label: "➕ 今のタブを登録", desc: "現在のタブを site_links に即登録" },
    { targetId: "addAllTabsSiteBtn", label: "📑 全タブ登録＆コピー", desc: "開いている全タブを一括登録＆コピー" },
    { targetId: "chatFetchTabContentBtn", label: "📄 タブ内容取得", desc: "開いているタブの本文・入力欄を取得" },
    { targetId: "chatFetchTabHtmlBtn", label: "🌐 HTMLそのまま取得", desc: "開いているタブの生HTMLを取得" },
    { targetId: "chatPickSelectionToChatBtn", label: "✂️ 選択部分→チャット", desc: "ページ上の選択範囲・要素をチャットへ" },
    { targetId: "chatScanFieldsForGemiBtn", label: "🔍 入力欄→Gemi", desc: "ページの入力欄をスキャンしてGemiへ" },
    { targetId: "quickCaptureAnalyzeBtn", label: "📸 画面撮る", desc: "今のタブをスクショしてチャットへ添付" },
    { targetId: "chatQuickRunRpaBtn", label: "🎬 RPA実行", desc: "保存済みRPAやMermaid図を実行" },
    { targetId: "chatSaveTabDriveBtn", label: "☁️ タブDrive保存", desc: "タブ全文をMarkdownでDrive保存" },
    { targetId: "sendToNotebookChatBtn", label: "📒 Notebookへ入力", desc: "Notebookチャット欄へ安全入力" },
    { targetId: "sendLastReplyToPageBtn", label: "✍️ 今の画面へ入力", desc: "直前返信/入力文をページへ安全入力" },
    { targetId: "sendChatToGchatBtn", label: "💬 GChatへ送信", desc: "Google Chat へ直接送信" },
    { targetId: "askMainGemiViaGchatBtn", label: "📨 本体Gemiへ相談", desc: "今のタブ状況を3行で本体Gemiへ相談" },
    { targetId: "sendToGithubIssueBtn", label: "🐙 Issue作成", desc: "GitHub Issue 作成モーダルを開く" },
    { targetId: "fetchSbWatchNowBtn", label: "📥 SB受信", desc: "Supabase テーブルから新着を取得" },
    { targetId: "openTabSwitcherBtn", label: "🗂 タブ切替", desc: "開いているタブ＆site_links切替を開く" },
    { targetId: "openMediaBoxBtn", label: "📸 画面/カメラ", desc: "画面キャプチャ・カメラドロワーを開く" },
    { targetId: "openMailBoxBtn", label: "📧 メール", desc: "Gmail検索・取得ドロワーを開く" },
    { targetId: "openCsvBoxBtn", label: "📄 CSV読込", desc: "CSV読込ドロワーを開く" },
    { targetId: "openMemoryBoxBtn", label: "📌 記憶管理", desc: "確定記憶ドロワーを開く" },
    { targetId: "openSiteListBtn", label: "🌐 サイト一覧", desc: "サイトタブを開く" },
    { targetId: "chatOpenGasUpBtn", label: "🚀 gasup", desc: "EQゲート検証付きでGAS保存" },
    { targetId: "openGemiDiagBtn", label: "🩺 Gemi画面診断", desc: "今開いている画面の認識しやすさを診断" }
  ];

  const DEFAULT_QUICK_BUTTONS = [
    {
      id: "qb_register_tab",
      label: "➕ 今のタブ登録",
      type: "action",
      targetId: "addCurrentTabSiteBtn",
      value: "",
      autoSend: false,
      enabled: true
    },
    {
      id: "qb_fetch_tab",
      label: "📄 タブ内容取得",
      type: "action",
      targetId: "chatFetchTabContentBtn",
      value: "",
      autoSend: false,
      enabled: true
    },
    {
      id: "qb_capture",
      label: "📸 画面撮る",
      type: "action",
      targetId: "quickCaptureAnalyzeBtn",
      value: "",
      autoSend: false,
      enabled: true
    },
    {
      id: "qb_rpa",
      label: "🎬 RPA実行",
      type: "action",
      targetId: "chatQuickRunRpaBtn",
      value: "",
      autoSend: false,
      enabled: true
    },
    {
      id: "qb_notebook",
      label: "📒 Notebookへ入力",
      type: "action",
      targetId: "sendToNotebookChatBtn",
      value: "",
      autoSend: false,
      enabled: true
    },
    {
      id: "qb_sb_fetch",
      label: "📥 SB受信",
      type: "action",
      targetId: "fetchSbWatchNowBtn",
      value: "",
      autoSend: false,
      enabled: true
    }
  ];

  let buttons = [];
  let isManageOpen = false;
  let isBarCollapsed = false;
  let editingId = null;

  function uid(prefix) {
    return `${prefix || "qb"}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadStorage(key, fallback) {
    return new Promise((resolve) => {
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([key], (res) => {
            if (res && res[key] !== undefined) return resolve(res[key]);
            try {
              const ls = localStorage.getItem(key);
              if (ls !== null) return resolve(JSON.parse(ls));
            } catch (_) {}
            resolve(fallback);
          });
          return;
        }
      } catch (_) {}
      try {
        const ls = localStorage.getItem(key);
        if (ls !== null) return resolve(JSON.parse(ls));
      } catch (_) {}
      resolve(fallback);
    });
  }

  function saveStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [key]: val });
      }
    } catch (_) {}
  }

  function showMiniToast(msg) {
    const statusEl = document.getElementById("qbStatusMsg");
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.style.display = "inline";
    clearTimeout(showMiniToast._t);
    showMiniToast._t = setTimeout(() => {
      statusEl.style.display = "none";
    }, 2200);
  }

  function executeQuickButton(btn) {
    if (!btn) return;

    if (btn.type === "action") {
      const target = document.getElementById(btn.targetId);
      if (!target) {
        showMiniToast(`⚠️ 機能 (${btn.targetId}) が見つかりません`);
        return;
      }
      target.click();
      showMiniToast(`⚡ ${btn.label}`);
      return;
    }

    if (btn.type === "prompt") {
      const chatInput = document.getElementById("chatInput");
      const sendBtn = document.getElementById("chatSendBtn");
      if (!chatInput) return;
      const text = String(btn.value || "").trim();
      if (!text) return;
      const cur = chatInput.value.trim();
      chatInput.value = cur ? `${cur}\n${text}` : text;
      chatInput.focus();
      chatInput.dispatchEvent(new Event("input", { bubbles: true }));
      if (btn.autoSend && sendBtn) {
        setTimeout(() => sendBtn.click(), 30);
        showMiniToast(`🚀 送信: ${btn.label}`);
      } else {
        showMiniToast(`💬 入力欄にセットしました`);
      }
      return;
    }

    if (btn.type === "url") {
      const url = String(btn.value || "").trim();
      if (!url) return;
      try {
        if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url });
        } else {
          window.open(url, "_blank", "noopener");
        }
        showMiniToast(`🌐 開きました`);
      } catch (e) {
        window.open(url, "_blank", "noopener");
      }
    }
  }

  function populateActionSelect() {
    const sel = document.getElementById("qbActionSelect");
    if (!sel) return;
    sel.innerHTML = ACTION_CATALOG.map((item) =>
      `<option value="${escapeHtml(item.targetId)}">${escapeHtml(item.label)} — ${escapeHtml(item.desc)}</option>`
    ).join("");
  }

  function syncFormVisibility() {
    const typeSel = document.getElementById("qbTypeSelect");
    const actionWrap = document.getElementById("qbFieldActionWrap");
    const valueWrap = document.getElementById("qbFieldValueWrap");
    const valueLabel = document.getElementById("qbFieldValueLabel");
    const valueInput = document.getElementById("qbValueInput");
    const autoSendWrap = document.getElementById("qbAutoSendWrap");
    if (!typeSel) return;

    const t = typeSel.value;
    if (actionWrap) actionWrap.style.display = t === "action" ? "block" : "none";
    if (valueWrap) valueWrap.style.display = t === "action" ? "none" : "block";
    if (autoSendWrap) autoSendWrap.style.display = t === "prompt" ? "inline-flex" : "none";

    if (valueLabel && valueInput) {
      if (t === "prompt") {
        valueLabel.textContent = "💬 入力/送信するメッセージ";
        valueInput.placeholder = "例: 今開いているページの内容を3行で要約して！";
      } else if (t === "url") {
        valueLabel.textContent = "🌐 開く URL";
        valueInput.placeholder = "https://...";
      }
    }
  }

  function resetForm() {
    editingId = null;
    const labelEl = document.getElementById("qbLabelInput");
    const typeEl = document.getElementById("qbTypeSelect");
    const actionEl = document.getElementById("qbActionSelect");
    const valEl = document.getElementById("qbValueInput");
    const autoEl = document.getElementById("qbAutoSendInput");
    const saveBtn = document.getElementById("qbFormSaveBtn");

    if (labelEl) labelEl.value = "";
    if (typeEl) typeEl.value = "action";
    if (actionEl && ACTION_CATALOG[0]) actionEl.value = ACTION_CATALOG[0].targetId;
    if (valEl) valEl.value = "";
    if (autoEl) autoEl.checked = false;
    if (saveBtn) saveBtn.textContent = "💾 ボタンを追加";
    syncFormVisibility();
  }

  function startEditButton(btn) {
    if (!btn) return;
    editingId = btn.id;
    const labelEl = document.getElementById("qbLabelInput");
    const typeEl = document.getElementById("qbTypeSelect");
    const actionEl = document.getElementById("qbActionSelect");
    const valEl = document.getElementById("qbValueInput");
    const autoEl = document.getElementById("qbAutoSendInput");
    const saveBtn = document.getElementById("qbFormSaveBtn");

    if (labelEl) labelEl.value = btn.label || "";
    if (typeEl) typeEl.value = btn.type || "action";
    if (actionEl && btn.targetId) actionEl.value = btn.targetId;
    if (valEl) valEl.value = btn.value || "";
    if (autoEl) autoEl.checked = Boolean(btn.autoSend);
    if (saveBtn) saveBtn.textContent = "💾 更新を保存";
    syncFormVisibility();
  }

  function saveFromForm() {
    const labelEl = document.getElementById("qbLabelInput");
    const typeEl = document.getElementById("qbTypeSelect");
    const actionEl = document.getElementById("qbActionSelect");
    const valEl = document.getElementById("qbValueInput");
    const autoEl = document.getElementById("qbAutoSendInput");

    const type = typeEl ? typeEl.value : "action";
    const targetId = actionEl ? actionEl.value : "";
    const value = valEl ? valEl.value.trim() : "";
    const autoSend = autoEl ? Boolean(autoEl.checked) : false;

    let label = labelEl ? labelEl.value.trim() : "";
    if (!label && type === "action") {
      const found = ACTION_CATALOG.find((a) => a.targetId === targetId);
      label = found ? found.label : "⚡ 機能";
    }
    if (!label) {
      showMiniToast("⚠️ ボタン名を入力してね");
      return;
    }
    if ((type === "prompt" || type === "url") && !value) {
      showMiniToast(type === "url" ? "⚠️ URLを入力してね" : "⚠️ メッセージを入力してね");
      return;
    }

    if (editingId) {
      const idx = buttons.findIndex((b) => b.id === editingId);
      if (idx >= 0) {
        buttons[idx] = {
          ...buttons[idx],
          label,
          type,
          targetId: type === "action" ? targetId : "",
          value: type === "action" ? "" : value,
          autoSend: type === "prompt" ? autoSend : false
        };
      }
    } else {
      buttons.push({
        id: uid("qb"),
        label,
        type,
        targetId: type === "action" ? targetId : "",
        value: type === "action" ? "" : value,
        autoSend: type === "prompt" ? autoSend : false,
        enabled: true
      });
    }

    saveStorage(STORAGE_KEY, buttons);
    resetForm();
    render();
    showMiniToast("✅ よく使うボタンを保存しました");
  }

  function render() {
    const chipsEl = document.getElementById("qbChipsWrap");
    const managePanel = document.getElementById("qbManagePanel");
    const manageList = document.getElementById("qbManageList");
    const collapseBtn = document.getElementById("qbCollapseBtn");
    const manageBtn = document.getElementById("qbToggleManageBtn");
    if (!chipsEl) return;

    if (collapseBtn) {
      collapseBtn.textContent = isBarCollapsed ? "▸ 開く" : "▾";
      collapseBtn.title = isBarCollapsed ? "よく使うボタンを開く" : "よく使うボタンを折りたたむ";
    }
    chipsEl.style.display = isBarCollapsed ? "none" : "flex";

    const enabledButtons = buttons.filter((b) => b.enabled !== false);
    if (enabledButtons.length === 0) {
      chipsEl.innerHTML = `<span style="font-size:10px; color:var(--muted);">表示中のボタンがありません（⚙️ 管理 から追加できます）</span>`;
    } else {
      chipsEl.innerHTML = "";
      enabledButtons.forEach((btn) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "cmd-chip qb-chip";
        el.textContent = btn.label;
        if (btn.type === "prompt") {
          el.title = `${btn.autoSend ? "[即送信] " : ""}${btn.value}`;
        } else if (btn.type === "url") {
          el.title = `開く: ${btn.value}`;
        } else {
          const found = ACTION_CATALOG.find((a) => a.targetId === btn.targetId);
          el.title = found ? found.desc : btn.label;
        }
        el.addEventListener("click", () => executeQuickButton(btn));
        chipsEl.appendChild(el);
      });
    }

    if (manageBtn) {
      manageBtn.classList.toggle("btn-teal", isManageOpen);
      manageBtn.classList.toggle("btn-sub", !isManageOpen);
    }
    if (managePanel) {
      managePanel.style.display = isManageOpen ? "block" : "none";
    }

    if (isManageOpen && manageList) {
      manageList.innerHTML = "";
      buttons.forEach((btn, idx) => {
        const row = document.createElement("div");
        row.className = "qb-manage-row";
        const typeTag = btn.type === "prompt"
          ? (btn.autoSend ? "💬即送" : "💬文")
          : btn.type === "url"
            ? "🌐URL"
            : "⚡機能";

        row.innerHTML = `
          <label class="qb-row-toggle" title="チャット画面に表示する">
            <input type="checkbox" ${btn.enabled !== false ? "checked" : ""} />
          </label>
          <span class="qb-type-badge">${typeTag}</span>
          <span class="qb-row-label">${escapeHtml(btn.label)}</span>
          <div class="qb-row-actions">
            <button type="button" class="btn btn-sub btn-xs qb-up" ${idx === 0 ? "disabled" : ""} title="上へ">▲</button>
            <button type="button" class="btn btn-sub btn-xs qb-down" ${idx === buttons.length - 1 ? "disabled" : ""} title="下へ">▼</button>
            <button type="button" class="btn btn-sub btn-xs qb-edit" title="編集">✏️</button>
            <button type="button" class="btn btn-sub btn-xs qb-del" title="削除">🗑</button>
          </div>
        `;

        const chk = row.querySelector("input[type='checkbox']");
        chk.addEventListener("change", () => {
          btn.enabled = chk.checked;
          saveStorage(STORAGE_KEY, buttons);
          render();
        });
        row.querySelector(".qb-up").addEventListener("click", () => {
          if (idx <= 0) return;
          const tmp = buttons[idx - 1];
          buttons[idx - 1] = buttons[idx];
          buttons[idx] = tmp;
          saveStorage(STORAGE_KEY, buttons);
          render();
        });
        row.querySelector(".qb-down").addEventListener("click", () => {
          if (idx >= buttons.length - 1) return;
          const tmp = buttons[idx + 1];
          buttons[idx + 1] = buttons[idx];
          buttons[idx] = tmp;
          saveStorage(STORAGE_KEY, buttons);
          render();
        });
        row.querySelector(".qb-edit").addEventListener("click", () => {
          startEditButton(btn);
          const panel = document.getElementById("qbManagePanel");
          if (panel) panel.scrollTop = 0;
        });
        row.querySelector(".qb-del").addEventListener("click", () => {
          buttons = buttons.filter((b) => b.id !== btn.id);
          if (editingId === btn.id) resetForm();
          saveStorage(STORAGE_KEY, buttons);
          render();
        });

        manageList.appendChild(row);
      });
    }
  }

  async function init() {
    const bar = document.getElementById("chatQuickButtonsBar");
    if (!bar) return;

    populateActionSelect();
    syncFormVisibility();

    const saved = await loadStorage(STORAGE_KEY, null);
    buttons = Array.isArray(saved) && saved.length > 0
      ? saved
      : DEFAULT_QUICK_BUTTONS.map((b) => ({ ...b }));

    isBarCollapsed = Boolean(await loadStorage(COLLAPSED_KEY, false));

    document.getElementById("qbCollapseBtn")?.addEventListener("click", () => {
      isBarCollapsed = !isBarCollapsed;
      saveStorage(COLLAPSED_KEY, isBarCollapsed);
      render();
    });

    document.getElementById("qbQuickAddBtn")?.addEventListener("click", () => {
      isManageOpen = true;
      if (isBarCollapsed) {
        isBarCollapsed = false;
        saveStorage(COLLAPSED_KEY, false);
      }
      resetForm();
      render();
      const panel = document.getElementById("qbManagePanel");
      if (panel) panel.scrollTop = 0;
      const labelInput = document.getElementById("qbLabelInput");
      if (labelInput) labelInput.focus();
    });

    document.getElementById("qbToggleManageBtn")?.addEventListener("click", () => {
      isManageOpen = !isManageOpen;
      if (isManageOpen && isBarCollapsed) {
        isBarCollapsed = false;
        saveStorage(COLLAPSED_KEY, false);
      }
      render();
    });

    document.getElementById("qbManageCloseBtn")?.addEventListener("click", () => {
      isManageOpen = false;
      resetForm();
      render();
    });

    document.getElementById("qbTypeSelect")?.addEventListener("change", () => {
      syncFormVisibility();
      const labelEl = document.getElementById("qbLabelInput");
      const typeEl = document.getElementById("qbTypeSelect");
      const actionEl = document.getElementById("qbActionSelect");
      if (typeEl?.value === "action" && labelEl && !labelEl.value.trim() && actionEl) {
        const found = ACTION_CATALOG.find((a) => a.targetId === actionEl.value);
        if (found) labelEl.placeholder = `空欄なら「${found.label}」`;
      }
    });

    document.getElementById("qbActionSelect")?.addEventListener("change", () => {
      const labelEl = document.getElementById("qbLabelInput");
      const actionEl = document.getElementById("qbActionSelect");
      if (labelEl && !labelEl.value.trim() && actionEl) {
        const found = ACTION_CATALOG.find((a) => a.targetId === actionEl.value);
        if (found) labelEl.placeholder = `空欄なら「${found.label}」`;
      }
    });

    document.getElementById("qbFormSaveBtn")?.addEventListener("click", saveFromForm);
    document.getElementById("qbFormCancelBtn")?.addEventListener("click", resetForm);

    document.getElementById("qbResetDefaultBtn")?.addEventListener("click", () => {
      buttons = DEFAULT_QUICK_BUTTONS.map((b) => ({ ...b }));
      resetForm();
      saveStorage(STORAGE_KEY, buttons);
      render();
      showMiniToast("🔄 初期ボタンに戻しました");
    });

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
