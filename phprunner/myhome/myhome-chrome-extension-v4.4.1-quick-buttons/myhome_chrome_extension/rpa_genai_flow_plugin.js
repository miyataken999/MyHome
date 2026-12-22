/* ==================== v4.0.22: GenAI 業務フロー作成・保存・自動実行スタジオ (rpa_genai_flow_plugin.js) ==================== */
(function () {
  const BUILTIN_BUSINESS_FLOWS = [
    {
      id: "builtin_ec_image_to_appsheet",
      name: "🛍️ EC商品画像加工 → AI抽出 → AppSheet転記",
      desc: "画像を1000×1000白余白に整形し、AIで商品名・特徴を抽出してAppSheet追加フォームへ転記します",
      steps: [
        { type: "switch_tab", label: "画像タブを開く", target: "image", value: "", waitMs: 300 },
        { type: "image_ec", label: "EC正方形 1000x1000 白余白整形", target: "1000,1000,contain", value: "", waitMs: 400 },
        { type: "image_recognize", label: "GeminiでEC商品情報抽出", target: "gemini", value: "この商品の【商品名】【カテゴリ】【特徴・仕様】【想定価格帯】【EC用キャッチコピー】【検索キーワード】を日本語で箇条書き抽出してください。", waitMs: 800 },
        { type: "image_to_appsheet", label: "AppSheet新規追加フォームへ転記", target: "", value: "", waitMs: 400 }
      ]
    },
    {
      id: "builtin_page_scan_to_n8n_sb",
      name: "🚀 現画面情報 → n8n Webhook送信 → Supabase記録",
      desc: "今開いているタブの情報をn8nへ送信し、Supabaseにも履歴を記録します",
      steps: [
        { type: "send_n8n", label: "n8nへ業務データを送信", target: "", value: "MyHome RPA業務フローからの自動連携", waitMs: 600 },
        { type: "send_supabase", label: "Supabaseへ完了ログ記録", target: "chat_history", value: "✅ RPA業務フロー実行完了", waitMs: 400 }
      ]
    },
    {
      id: "builtin_ai_summary_and_log",
      name: "🤖 GenAIで現画面の業務要約 → Supabase保存",
      desc: "開いているページの要点をGenAIに整理させ、結果をチャット＆Supabaseへ残します",
      steps: [
        { type: "ai_prompt", label: "GenAIで業務要点整理", target: "", value: "現在開いている画面の内容や入力項目を踏まえて、次にやるべき業務アクションを3行で整理して！", waitMs: 500 },
        { type: "send_supabase", label: "Supabaseへ要約を保存", target: "chat_history", value: "🤖 GenAI業務要約を実行しました", waitMs: 400 }
      ]
    }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setGenAiStatus(msg, isOk = true) {
    const el = $("rpaGenAiStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isOk ? "#0f766e" : "#b91c1c";
  }

  function setGenAiLog(text) {
    const el = $("rpaGenAiLogBox");
    if (!el) return;
    el.value = String(text || "");
  }

  function extractJsonBlock(rawText) {
    const str = String(rawText || "").trim();
    const fence = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fence ? fence[1].trim() : str;
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    return JSON.parse(candidate);
  }

  async function gatherActivePageSummary() {
    let pageInfo = { title: "", url: "", inputs: [], buttons: [] };
    try {
      if (typeof window.scanCurrentTabFormControls === "function") {
        pageInfo = await window.scanCurrentTabFormControls();
      }
    } catch (_) {}
    return pageInfo;
  }

  async function generateFlowWithGenAi() {
    const promptInp = $("rpaGenAiPromptInput");
    const userGoal = (promptInp?.value || "").trim();
    if (!userGoal) {
      setGenAiStatus("⚠️ やりたい業務フローの内容を入力してね！", false);
      promptInp?.focus();
      return null;
    }
    if (!window.myhomePanelApi || !window.myhomePanelApi.isAiConfigured()) {
      setGenAiStatus("⚠️ 先に「⚙️ 設定」タブで Gemini API Key またはローカルLLM URL を設定してね！", false);
      return null;
    }

    const genBtn = $("rpaGenAiGenerateBtn");
    if (genBtn) {
      genBtn.disabled = true;
      genBtn.textContent = "⏳ AI設計中...";
    }
    setGenAiStatus("🤖 GenAIが画面構造と業務目的からRPAフローを設計中...", true);

    try {
      const pageInfo = await gatherActivePageSummary();
      const inputDesc = (pageInfo.inputs || []).slice(0, 15).map((f) => `- ${f.selector} (${f.label} / ${f.type})`).join("\n");
      const btnDesc = (pageInfo.buttons || []).slice(0, 8).map((b) => `- ${b.selector} (${b.label})`).join("\n");

      const systemPrompt = [
        "あなたはMyHome Chrome拡張のRPA業務フロー設計AIです。",
        "ユーザーの要望と現在開いている画面情報をもとに、そのまま自動実行できるRPAレシピJSONだけを出力してください。",
        "",
        "【使用できる step.type 一覧】",
        "- open_url: target=URL",
        "- fill: target=CSSセレクター, value=入力値",
        "- click: target=CSSセレクター",
        "- wait: value=待機ミリ秒 (例: 1000)",
        "- send_n8n: target=空またはWebhookURL, value=送信メッセージ",
        "- send_supabase: target=テーブル名(例: chat_history), value=メッセージ",
        "- switch_tab: target=拡張機能タブ名(chat/image/appsheet/sql/rpa)",
        "- image_ec: target=\"1000,1000,contain\" または \"800,800,contain\"",
        "- image_recognize: target=\"gemini\" または \"hf\", value=画像認識プロンプト",
        "- image_to_appsheet: 画像認識結果をAppSheet新規追加フォームへ転記",
        "- ai_prompt: value=GenAIへ渡す指示文",
        "",
        "【現在開いているタブ】",
        `タイトル: ${pageInfo.title || "(なし)"}`,
        `URL: ${pageInfo.url || "(なし)"}`,
        inputDesc ? `入力欄:\n${inputDesc}` : "入力欄: なし",
        btnDesc ? `ボタン:\n${btnDesc}` : "ボタン: なし",
        "",
        "【出力フォーマット (JSONのみ・解説不要)】",
        "{",
        '  "name": "わかりやすい業務フロー名",',
        '  "steps": [',
        '    { "type": "...", "label": "短い手順名", "target": "...", "value": "...", "waitMs": 600 }',
        "  ]",
        "}",
        "",
        `【ユーザーの要望】\n${userGoal}`
      ].join("\n");

      const aiText = await window.myhomePanelApi.generateRpaFieldText(systemPrompt);
      setGenAiLog(aiText);

      const parsed = extractJsonBlock(aiText);
      if (!parsed || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
        throw new Error("有効な steps 配列が生成されませんでした");
      }

      if (window.myhomeRpaApi && typeof window.myhomeRpaApi.setFlow === "function") {
        window.myhomeRpaApi.setFlow({
          name: parsed.name || userGoal.slice(0, 28),
          steps: parsed.steps
        });
      }
      renderSavedFlowCards();
      setGenAiStatus(`✨ 「${parsed.name || "新規フロー"}」(${parsed.steps.length}手) を生成したよ！練習/保存/実行できるよ`, true);
      return parsed;
    } catch (err) {
      setGenAiStatus(`❌ フロー生成エラー: ${err.message}`, false);
      return null;
    } finally {
      if (genBtn) {
        genBtn.disabled = false;
        genBtn.textContent = "✨ GenAIでフロー作成";
      }
    }
  }

  function renderSavedFlowCards() {
    const wrap = $("rpaSavedFlowCards");
    if (!wrap || !window.myhomeRpaApi) return;

    const saved = window.myhomeRpaApi.getState()?.savedRecipes || [];
    const cards = [];

    saved.forEach((r) => {
      cards.push({
        ...r,
        isBuiltin: false,
        desc: `${(r.steps || []).length}ステップ • 保存済レシピ`
      });
    });

    BUILTIN_BUSINESS_FLOWS.forEach((b) => {
      cards.push({
        ...b,
        isBuiltin: true
      });
    });

    wrap.innerHTML = cards
      .map((item) => {
        const badge = item.isBuiltin
          ? `<span style="font-size:9.5px; background:#e0f2fe; color:#0369a1; padding:1px 5px; border-radius:999px; font-weight:700;">標準</span>`
          : `<span style="font-size:9.5px; background:#dcfce7; color:#15803d; padding:1px 5px; border-radius:999px; font-weight:700;">保存済</span>`;
        const delBtn = item.isBuiltin
          ? ""
          : `<button type="button" class="btn btn-sub btn-xs" data-flow-del="${escHtml(item.id)}" title="削除">🗑</button>`;
        return `
          <div class="rpa-saved-flow-card" style="border:1px solid #cbd5e1; border-radius:8px; padding:6px 8px; background:#ffffff;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <div style="font-size:11px; font-weight:700; color:#0f172a; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${badge} ${escHtml(item.name)}
              </div>
              <div style="display:flex; gap:3px; flex-shrink:0;">
                <button type="button" class="btn btn-sub btn-xs" data-flow-load="${escHtml(item.id)}">📂 読込</button>
                <button type="button" class="btn btn-teal btn-xs" data-flow-practice="${escHtml(item.id)}">🧪 練習</button>
                <button type="button" class="btn btn-primary btn-xs" data-flow-run="${escHtml(item.id)}">▶️ 実行</button>
                ${delBtn}
              </div>
            </div>
            <div style="font-size:10px; color:#64748b; margin-top:3px;">${escHtml(item.desc || `${(item.steps || []).length}ステップ`)}</div>
          </div>
        `;
      })
      .join("");

    const findFlow = (id) => {
      return saved.find((r) => r.id === id) || BUILTIN_BUSINESS_FLOWS.find((b) => b.id === id) || null;
    };

    wrap.querySelectorAll("[data-flow-load]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const flow = findFlow(btn.dataset.flowLoad);
        if (!flow || !window.myhomeRpaApi) return;
        window.myhomeRpaApi.setFlow(flow);
        setGenAiStatus(`📂 「${flow.name}」を読み込んだよ！`, true);
      });
    });

    wrap.querySelectorAll("[data-flow-practice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const flow = findFlow(btn.dataset.flowPractice);
        if (!flow || !window.myhomeRpaApi) return;
        window.myhomeRpaApi.setFlow(flow);
        window.myhomeRpaApi.runAllRpaSteps(true);
      });
    });

    wrap.querySelectorAll("[data-flow-run]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const flow = findFlow(btn.dataset.flowRun);
        if (!flow || !window.myhomeRpaApi) return;
        window.myhomeRpaApi.setFlow(flow);
        window.myhomeRpaApi.runAllRpaSteps(false);
      });
    });

    wrap.querySelectorAll("[data-flow-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!window.myhomeRpaApi) return;
        window.myhomeRpaApi.deleteRecipeById(btn.dataset.flowDel);
        renderSavedFlowCards();
      });
    });
  }

  function initGenAiRpaStudio() {
    if (!$("rpaGenAiStudioCard")) return;

    document.querySelectorAll("[data-rpa-genai-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inp = $("rpaGenAiPromptInput");
        if (inp) inp.value = btn.dataset.rpaGenaiPreset || "";
      });
    });

    $("rpaGenAiGenerateBtn")?.addEventListener("click", () => {
      generateFlowWithGenAi();
    });

    $("rpaGenAiSaveBtn")?.addEventListener("click", () => {
      if (!window.myhomeRpaApi) return;
      const nameInp = $("rpaRecipeNameInput");
      const promptInp = $("rpaGenAiPromptInput");
      if (nameInp && !nameInp.value.trim() && promptInp?.value.trim()) {
        nameInp.value = promptInp.value.trim().slice(0, 28);
      }
      window.myhomeRpaApi.saveCurrentRecipe();
      renderSavedFlowCards();
      setGenAiStatus("💾 現在の業務フローを保存したよ！", true);
    });

    $("rpaGenAiRunBtn")?.addEventListener("click", async () => {
      if (!window.myhomeRpaApi) return;
      const st = window.myhomeRpaApi.getState();
      if ((!st.steps || st.steps.length === 0) && $("rpaGenAiPromptInput")?.value.trim()) {
        const created = await generateFlowWithGenAi();
        if (!created) return;
      }
      window.myhomeRpaApi.runAllRpaSteps(false);
    });

    // Initial render after rpa_mermaid loads storage
    setTimeout(renderSavedFlowCards, 250);
  }

  window.myhomeRpaGenAiStudio = {
    renderSavedFlowCards,
    setGenAiLog,
    setGenAiStatus
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGenAiRpaStudio);
  } else {
    initGenAiRpaStudio();
  }
})();
