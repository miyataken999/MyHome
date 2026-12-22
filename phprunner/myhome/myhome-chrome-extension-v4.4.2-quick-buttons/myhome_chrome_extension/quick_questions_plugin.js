// v4.0.45: よく使う質問（マイプロンプト）の登録・ワンクリック入力/送信プラグイン
(function () {
  "use strict";

  const STORAGE_KEY = "myhome_quick_questions_v1";
  const AUTO_SEND_KEY = "myhome_quick_q_autosend_v1";

  const DEFAULT_QUICK_QUESTIONS = [
    {
      id: "qq_anken_eval",
      label: "💼 この案件を評価",
      prompt: "この案件情報について、自分の強み（Python / GAS / SQL / AI自動化）とのマッチ度・単価感・懸念点（丸投げや仕様曖昧リスク等）を評価して、応募すべきか教えて！"
    },
    {
      id: "qq_reply_draft",
      label: "✉️ 返信・応募文を作成",
      prompt: "この内容（メール・案件）に対する、丁寧で誠実な一次返信案（または応募提案文）を作って！強みのアピールと次の進め方の提案も入れてね。"
    },
    {
      id: "qq_to_gas",
      label: "⚙️ GASコード化",
      prompt: "この処理を Google Apps Script（GAS）のコピペでそのまま動くコードにして！エラー処理とテスト実行の手順もつけてね。"
    },
    {
      id: "qq_duckdb_sql",
      label: "🦆 DuckDB SQL作成",
      prompt: "いま読み込んでいるテーブル構造に合わせて、必要なデータを抽出・集計する DuckDB SQL クエリを作って！"
    },
    {
      id: "qq_3lines",
      label: "📋 3行で要点整理",
      prompt: "この内容を「①結論・要点」「②決めること・確認点」「③次の一歩」の3行でスッキリ整理して！"
    }
  ];

  let questions = [];
  let isManageMode = false;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadQuestions() {
    return new Promise((resolve) => {
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([STORAGE_KEY], (res) => {
            const arr = res && Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : null;
            if (arr && arr.length > 0) return resolve(arr);
            try {
              const ls = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
              if (Array.isArray(ls) && ls.length > 0) return resolve(ls);
            } catch (_) {}
            resolve([...DEFAULT_QUICK_QUESTIONS]);
          });
          return;
        }
      } catch (_) {}
      try {
        const ls = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (Array.isArray(ls) && ls.length > 0) return resolve(ls);
      } catch (_) {}
      resolve([...DEFAULT_QUICK_QUESTIONS]);
    });
  }

  function saveQuestions(list) {
    questions = Array.isArray(list) ? list : [];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
    } catch (_) {}
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: questions });
      }
    } catch (_) {}
  }

  function applyQuestionToChat(item) {
    const chatInput = document.getElementById("chatInput");
    const autoSendCheck = document.getElementById("quickQAutoSendCheck");
    const sendBtn = document.getElementById("chatSendBtn");
    if (!chatInput || !item) return;

    const current = chatInput.value.trim();
    if (!current) {
      chatInput.value = item.prompt;
    } else if (!current.includes(item.prompt)) {
      chatInput.value = `${current}\n\n${item.prompt}`;
    }
    chatInput.focus();
    chatInput.dispatchEvent(new Event("input", { bubbles: true }));

    if (autoSendCheck && autoSendCheck.checked && sendBtn) {
      setTimeout(() => sendBtn.click(), 30);
    }
  }

  function renderQuestions() {
    const wrap = document.getElementById("quickQChips");
    const manageBar = document.getElementById("quickQManageBar");
    if (!wrap) return;

    if (manageBar) {
      manageBar.style.display = isManageMode ? "flex" : "none";
    }

    if (questions.length === 0) {
      wrap.innerHTML = `<span style="font-size:10.5px; color:var(--muted);">まだ登録がありません。「＋ 追加」から登録できます。</span>`;
      return;
    }

    wrap.innerHTML = questions.map((q, idx) => `
      <span class="quick-q-chip-wrap">
        <button type="button" class="quick-q-chip" data-q-idx="${idx}" title="${escapeHtml(q.prompt)}">${escapeHtml(q.label)}</button>
        ${isManageMode ? `<button type="button" class="quick-q-del-btn" data-del-idx="${idx}" title="削除">✕</button>` : ""}
      </span>
    `).join("");

    wrap.querySelectorAll(".quick-q-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.qIdx);
        if (!Number.isNaN(idx) && questions[idx]) {
          applyQuestionToChat(questions[idx]);
        }
      });
    });

    wrap.querySelectorAll(".quick-q-del-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.delIdx);
        if (Number.isNaN(idx)) return;
        const next = questions.filter((_, i) => i !== idx);
        saveQuestions(next);
        renderQuestions();
      });
    });
  }

  function initQuickQuestions() {
    const bar = document.getElementById("quickQuestionsBar");
    if (!bar) return;

    const autoSendCheck = document.getElementById("quickQAutoSendCheck");
    const saveCurrentBtn = document.getElementById("quickQSaveCurrentBtn");
    const toggleAddBtn = document.getElementById("quickQToggleAddBtn");
    const manageBtn = document.getElementById("quickQManageBtn");
    const addForm = document.getElementById("quickQAddForm");
    const labelInp = document.getElementById("quickQLabelInput");
    const promptInp = document.getElementById("quickQPromptInput");
    const addSaveBtn = document.getElementById("quickQAddSaveBtn");
    const addCancelBtn = document.getElementById("quickQAddCancelBtn");
    const resetBtn = document.getElementById("quickQResetBtn");

    if (autoSendCheck) {
      autoSendCheck.checked = localStorage.getItem(AUTO_SEND_KEY) === "1";
      autoSendCheck.addEventListener("change", () => {
        localStorage.setItem(AUTO_SEND_KEY, autoSendCheck.checked ? "1" : "0");
      });
    }

    const openAddForm = (prefillPrompt = "") => {
      if (!addForm) return;
      addForm.style.display = "block";
      if (prefillPrompt && promptInp) {
        promptInp.value = prefillPrompt;
      }
      if (labelInp) {
        if (!labelInp.value.trim() && prefillPrompt) {
          labelInp.value = prefillPrompt.replace(/\s+/g, " ").slice(0, 14);
        }
        labelInp.focus();
      }
    };

    const closeAddForm = () => {
      if (!addForm) return;
      addForm.style.display = "none";
      if (labelInp) labelInp.value = "";
      if (promptInp) promptInp.value = "";
    };

    if (toggleAddBtn) {
      toggleAddBtn.addEventListener("click", () => {
        if (!addForm) return;
        if (addForm.style.display === "none" || !addForm.style.display) {
          openAddForm("");
        } else {
          closeAddForm();
        }
      });
    }

    if (saveCurrentBtn) {
      saveCurrentBtn.addEventListener("click", () => {
        const chatInput = document.getElementById("chatInput");
        const val = chatInput ? chatInput.value.trim() : "";
        openAddForm(val);
      });
    }

    if (addCancelBtn) addCancelBtn.addEventListener("click", closeAddForm);

    if (addSaveBtn) {
      addSaveBtn.addEventListener("click", () => {
        const promptVal = promptInp ? promptInp.value.trim() : "";
        if (!promptVal) {
          promptInp?.focus();
          return;
        }
        const labelVal = (labelInp ? labelInp.value.trim() : "") || promptVal.replace(/\s+/g, " ").slice(0, 14);
        const next = [
          ...questions,
          {
            id: `qq_${Date.now()}`,
            label: labelVal,
            prompt: promptVal
          }
        ];
        saveQuestions(next);
        renderQuestions();
        closeAddForm();
      });
    }

    if (manageBtn) {
      manageBtn.addEventListener("click", () => {
        isManageMode = !isManageMode;
        manageBtn.classList.toggle("btn-primary", isManageMode);
        manageBtn.classList.toggle("btn-sub", !isManageMode);
        renderQuestions();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        saveQuestions([...DEFAULT_QUICK_QUESTIONS]);
        renderQuestions();
      });
    }

    loadQuestions().then((loaded) => {
      questions = loaded;
      renderQuestions();
    });
  }

  window.myhomeQuickQuestions = {
    getAll: () => [...questions],
    add: (label, prompt) => {
      if (!prompt) return;
      const next = [...questions, { id: `qq_${Date.now()}`, label: label || prompt.slice(0, 14), prompt }];
      saveQuestions(next);
      renderQuestions();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initQuickQuestions);
  } else {
    initQuickQuestions();
  }
})();
