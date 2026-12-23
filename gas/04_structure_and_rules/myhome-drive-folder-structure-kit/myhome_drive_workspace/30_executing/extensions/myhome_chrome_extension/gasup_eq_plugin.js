/* ==================== MyHome gasup EQゲート & GAS(.gs/.html/onOpen) 保存・DuckDB登録・GChat報告 (v4.0.28) ==================== */
(function () {
  const GASUP_LAST_SCRIPT_KEY = "myhome_gasup_last_script_id_v1";

  function $(id) { return document.getElementById(id); }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeSqlString(raw) {
    return String(raw || "").replace(/'/g, "''");
  }

  function getDefaultScriptId() {
    try {
      const inp = $("cfgGasScriptId");
      if (inp && inp.value.trim() && !inp.value.trim().startsWith("AKfycb")) return inp.value.trim();
      const sel = $("gasProjectSelect");
      if (sel && sel.value.trim() && !sel.value.trim().startsWith("AKfycb")) return sel.value.trim();
      const saved = localStorage.getItem(GASUP_LAST_SCRIPT_KEY) || "";
      if (saved.trim() && !saved.trim().startsWith("AKfycb")) return saved.trim();
    } catch (_) {}
    return "";
  }

  function saveLastScriptId(scriptId) {
    try {
      if (scriptId) localStorage.setItem(GASUP_LAST_SCRIPT_KEY, String(scriptId).trim());
    } catch (_) {}
  }

  /**
   * チャット履歴 / DOM から直近のコードブロック (gs / js / html) を抽出する
   */
  function extractLatestCodeFromChat() {
    const stream = $("chatStream");
    if (!stream) return null;
    const bubbles = Array.from(stream.querySelectorAll(".msg.assistant, .msg.user")).reverse();
    for (const b of bubbles) {
      const raw = String(b.innerText || b.textContent || "");
      const codeMatches = Array.from(raw.matchAll(/```(html|htm|javascript|js|gs|appsscript)?\s*\n([\s\S]*?)```/gi));
      if (codeMatches.length > 0) {
        // 最後の有効なコードブロックを採用（sql/mermaid等は除外）
        for (let i = codeMatches.length - 1; i >= 0; i--) {
          const lang = String(codeMatches[i][1] || "").toLowerCase();
          const body = String(codeMatches[i][2] || "").trim();
          if (!body) continue;
          if (lang === "sql" || lang === "mermaid" || lang === "json") continue;
          const isHtml = lang === "html" || lang === "htm" || /^\s*<!doctype\s+html|<html|<div|<script|<style/i.test(body);
          return {
            fileType: isHtml ? "HTML" : "SERVER_JS",
            fileName: isHtml ? "myhome_panel" : "myhome_feature",
            code: body
          };
        }
      }
    }
    return null;
  }

  /**
   * EQゲート: .gs の JSDoc 品質、および .html の業務内容コメント品質を検証する
   * @param {string} code - 検証するソースコード
   * @param {string} fileType - "SERVER_JS" または "HTML"
   * @param {string} fileName - ファイル名
   * @returns {{ok: boolean, summary: string, issues: string[], functions: Array, adviceText: string}}
   */
  function evaluateGasUpEq(code, fileType, fileName) {
    const src = String(code || "").trim();
    const issues = [];
    const functions = [];
    let summary = "";

    if (!src || src.length < 15) {
      issues.push("コードの中身が空または短すぎます。");
    }

    if (fileType === "HTML") {
      const headChunk = src.split(/\r?\n/).slice(0, 35).join("\n");
      const commentMatches = Array.from(headChunk.matchAll(/<!--([\s\S]*?)-->/g));
      const cleanComment = commentMatches
        .map((m) => m[1].replace(/\*/g, "").trim())
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (!cleanComment) {
        issues.push("HTMLの先頭付近に <!-- 業務内容: 誰が何のために使う画面か --> の説明コメントがありません。");
      } else if (cleanComment.length < 15) {
        issues.push(`HTMLの業務説明が短すぎます（現在 ${cleanComment.length}文字）。「誰が・どんな業務で使うか」を15文字以上で書いてね。`);
      } else {
        summary = cleanComment.slice(0, 140);
      }

      if (/(?:<script|onclick=)/i.test(src) === false && src.length < 60) {
        issues.push("画面要素が少なすぎるため、他の人が用途を判断しづらい状態です。");
      }
    } else {
      // SERVER_JS (.gs)
      const fnRegex = /(?:\/\*\*([\s\S]*?)\*\/\s*)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)/g;
      let match;
      while ((match = fnRegex.exec(src)) !== null) {
        const jsdocRaw = match[1] || "";
        const fnName = match[2];
        const paramsRaw = String(match[3] || "").trim();
        const paramNames = paramsRaw
          ? paramsRaw.split(",").map((p) => p.split("=")[0].trim().replace(/^\.\.\./, "")).filter(Boolean)
          : [];

        // 説明文抽出
        const jsdocLines = jsdocRaw
          .split(/\r?\n/)
          .map((l) => l.replace(/^\s*\*\s?/, "").trim())
          .filter(Boolean);
        const descLines = jsdocLines.filter((l) => !l.startsWith("@"));
        const desc = descLines.join(" ").trim();

        const fnIssues = [];
        if (!jsdocRaw.trim()) {
          fnIssues.push(`関数 \`${fnName}\` の直前に /** ... */ の JSDoc がありません。`);
        } else {
          if (!desc || desc.length < 8) {
            fnIssues.push(`関数 \`${fnName}\` の JSDoc に「何をする関数か」の1行説明が足りません。`);
          }
          if (/\bfunction\s+[A-Za-z_$]/.test(desc)) {
            fnIssues.push(`関数 \`${fnName}\` の JSDoc 説明文に別コードが混入しています。`);
          }
          for (const pName of paramNames) {
            const pRe = new RegExp(`@param\\s+(?:\\{[^}]+\\}\\s+)?${pName}\\b`);
            if (!pRe.test(jsdocRaw)) {
              fnIssues.push(`関数 \`${fnName}\` の引数 \`${pName}\` に対する \`@param {型} ${pName} - 説明\` が抜けています。`);
            }
          }
          if (!/@returns?\b/i.test(jsdocRaw)) {
            fnIssues.push(`関数 \`${fnName}\` に \`@return {型} 戻り値の説明\` が書かれていません（戻り値なしなら @return {void}）。`);
          }
        }

        functions.push({ name: fnName, params: paramNames, desc, hasJsdoc: Boolean(jsdocRaw.trim()) });
        issues.push(...fnIssues);
      }

      if (functions.length === 0) {
        issues.push("`function 関数名(...)` が見つかりません。GAS関数として定義してね。");
      } else {
        summary = functions
          .map((f) => `${f.name}: ${f.desc || "説明なし"}`)
          .join(" / ")
          .slice(0, 160);
      }
    }

    const ok = issues.length === 0;
    const adviceText = ok
      ? `✅ EQゲート合格！業務内容・JSDocがしっかり書かれていて、お家のAIも次の人も迷わず使えるよ✨`
      : [
          `☕ あわわっ、その${fileType === "HTML" ? "HTML業務説明" : "JSDoc"}の書き方だと、お家の他のAIたちや次の人が「わからないよー💦」って迷子になっちゃうかも！`,
          `みんながすぐ使える素敵な資産にするために、ここだけ直してから保存しよう👇`,
          ...issues.map((it, idx) => `・${idx + 1}. ${it}`)
        ].join("\n");

    return { ok, summary: summary || fileName, issues, functions, adviceText };
  }

  /**
   * GenAI に EQ 修正をお願いするプロンプトを組み立てる
   */
  function buildEqFixPrompt(code, fileType, fileName, issues) {
    const rule = fileType === "HTML"
      ? "先頭に `<!-- 業務内容: 誰が・何のために使う画面かと主な操作手順 -->` を15文字以上で明記した単一HTMLに直して。"
      : "すべての `function` の直前に `/** 1行の業務要約 @param {型} 引数 - 説明 @return {型} 説明 */` の形式の完全なJSDocを付けて直して。";
    return [
      `以下の ${fileName} (${fileType}) を EQゲート合格レベルに修正して、修正後の完全なコードブロックだけを返して！`,
      `【ルール】${rule}`,
      `【指摘事項】\n${issues.map((s) => `- ${s}`).join("\n")}`,
      `\n\`\`\`${fileType === "HTML" ? "html" : "javascript"}\n${code}\n\`\`\``
    ].join("\n");
  }

  /**
   * スプレッドシートの onOpen メニューから HTML / 関数を起動できるコードをマージする
   */
  function buildOnOpenLauncherCode(targetBaseName, targetType, menuTitle) {
    const safeLabel = String(menuTitle || targetBaseName || "MyHome機能").replace(/['"\\]/g, "");
    const launcherFnName = "open_" + String(targetBaseName || "myhome").replace(/[^A-Za-z0-9_]/g, "_");
    if (targetType === "HTML") {
      return [
        `/**`,
        ` * スプレッドシート起動時に「🏠 MYHOME」メニューを追加する`,
        ` * @return {void}`,
        ` */`,
        `function onOpen() {`,
        `  SpreadsheetApp.getUi()`,
        `    .createMenu('🏠 MYHOME')`,
        `    .addItem('📱 ${safeLabel} を開く', '${launcherFnName}')`,
        `    .addToUi();`,
        `}`,
        ``,
        `/**`,
        ` * 「${safeLabel}」HTML画面をスプレッドシートのサイドバーに表示する`,
        ` * @return {void}`,
        ` */`,
        `function ${launcherFnName}() {`,
        `  const html = HtmlService.createHtmlOutputFromFile('${targetBaseName}')`,
        `    .setTitle('🏠 ${safeLabel}');`,
        `  SpreadsheetApp.getUi().showSidebar(html);`,
        `}`
      ].join("\n");
    }
    return [
      `/**`,
      ` * スプレッドシート起動時に「🏠 MYHOME」メニューを追加する`,
      ` * @return {void}`,
      ` */`,
      `function onOpen() {`,
      `  SpreadsheetApp.getUi()`,
      `    .createMenu('🏠 MYHOME')`,
      `    .addItem('⚡ ${safeLabel} を実行', '${targetBaseName}')`,
      `    .addToUi();`,
      `}`
    ].join("\n");
  }

  /**
   * 保存した GAS 関数 / HTML 業務画面をローカル DuckDB (gas_knowledge_catalog) へ即時登録する
   */
  function registerToDuckDbCatalog({ scriptId, fileName, fileType, eqResult }) {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
      return false;
    }
    const nowIso = new Date().toISOString();
    try {
      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `CREATE TABLE IF NOT EXISTS gas_knowledge_catalog (script_id VARCHAR, file_name VARCHAR, file_type VARCHAR, item_name VARCHAR, summary VARCHAR, params_info VARCHAR, updated_at VARCHAR);`
      );
      if (fileType === "HTML") {
        window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
          `INSERT INTO gas_knowledge_catalog (script_id, file_name, file_type, item_name, summary, params_info, updated_at) VALUES ('${escapeSqlString(scriptId)}', '${escapeSqlString(fileName)}', 'HTML', '${escapeSqlString(fileName)}', '${escapeSqlString(eqResult.summary)}', 'HTML画面(onOpen/doGet対応)', '${escapeSqlString(nowIso)}');`
        );
      } else {
        const funcs = eqResult.functions.length > 0 ? eqResult.functions : [{ name: fileName, desc: eqResult.summary, params: [] }];
        for (const fn of funcs) {
          window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
            `INSERT INTO gas_knowledge_catalog (script_id, file_name, file_type, item_name, summary, params_info, updated_at) VALUES ('${escapeSqlString(scriptId)}', '${escapeSqlString(fileName)}', 'SERVER_JS', '${escapeSqlString(fn.name)}', '${escapeSqlString(fn.desc || eqResult.summary)}', '${escapeSqlString((fn.params || []).join(", "))}', '${escapeSqlString(nowIso)}');`
          );
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * gasup 確認 ＆ EQゲート モーダルを開く
   */
  function openGasUpModal(options = {}) {
    const extracted = !options.code ? extractLatestCodeFromChat() : null;
    const initCode = options.code || (extracted ? extracted.code : "");
    const initType = options.fileType || (extracted ? extracted.fileType : "SERVER_JS");
    const initName = options.fileName || (extracted ? extracted.fileName : (initType === "HTML" ? "myhome_panel" : "myhome_feature"));
    const initScriptId = options.scriptId || getDefaultScriptId();

    if (typeof window.openMyhomeModal !== "function") {
      alert("モーダル基盤が利用できません");
      return;
    }

    window.openMyhomeModal({
      title: "🚀 gasup — EQゲート × GAS保存 × Google Chat報告",
      confirmText: "🚀 GASへ保存＆GChat報告",
      bodyHtml: `
        <div style="display:flex; flex-direction:column; gap:6px; font-size:11.5px;">
          <div style="display:flex; flex-direction:column; gap:3px;">
            <label for="gasupScriptIdInput" style="font-weight:700; margin:0;">Script ID（編集対象のGASプロジェクト）</label>
            <input id="gasupScriptIdInput" type="text" value="${escapeHtml(initScriptId)}" placeholder="GAS プロジェクトの Script ID（母艦タブで選択中のID）" style="width:100%; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:11px;" />
          </div>
          <div style="display:flex; flex-direction:column; gap:3px;">
            <label for="gasupFileNameInput" style="font-weight:700; margin:0;">登録ファイル名 ＆ 種別</label>
            <div style="display:flex; gap:6px; align-items:center;">
              <input id="gasupFileNameInput" type="text" value="${escapeHtml(initName)}" placeholder="拡張子なし (例: myhome_panel)" style="flex:1; min-width:0; width:auto; box-sizing:border-box; padding:5px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:11px;" />
              <select id="gasupFileTypeSelect" style="width:auto; flex-shrink:0; padding:5px 6px; border:1px solid #cbd5e1; border-radius:6px; font-size:11px;">
                <option value="SERVER_JS" ${initType === "SERVER_JS" ? "selected" : ""}>.gs (GAS関数)</option>
                <option value="HTML" ${initType === "HTML" ? "selected" : ""}>.html (業務画面)</option>
              </select>
            </div>
          </div>
          <textarea id="gasupCodeInput" rows="6" placeholder="ここにGAS関数（JSDoc付き）またはHTML（先頭に業務内容コメント付き）を貼り付けてね" style="width:100%; font-family:monospace; font-size:11px; padding:6px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;">${escapeHtml(initCode)}</textarea>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <button id="gasupRunEqBtn" type="button" class="btn btn-teal btn-xs">🛡️ EQチェック</button>
            <button id="gasupAskAiFixBtn" type="button" class="btn btn-sub btn-xs" style="display:none;">✨ GemiにEQ修正を頼む</button>
            <button id="gasupInlineSaveBtn" type="button" class="btn btn-primary btn-xs">🚀 GASへ保存</button>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <label style="display:inline-flex; align-items:center; gap:4px; font-size:11px; cursor:pointer; margin:0;">
              <input id="gasupAddOnOpenCheck" type="checkbox" ${initType === "HTML" ? "checked" : ""} style="width:auto;" />
              📋 onOpen() メニューも追加
            </label>
            <label style="display:inline-flex; align-items:center; gap:4px; font-size:11px; cursor:pointer; margin:0;">
              <input id="gasupNotifyGchatCheck" type="checkbox" checked style="width:auto;" />
              💬 保存後にGChatへ報告
            </label>
          </div>
          <div id="gasupEqResultBox" style="padding:7px 9px; border-radius:6px; background:#f8fafc; border:1px solid #e2e8f0; font-size:11px; white-space:pre-wrap; line-height:1.45;"></div>
        </div>
      `,
      onConfirm: async () => {
        const scriptId = ($("gasupScriptIdInput")?.value || "").trim();
        const rawName = ($("gasupFileNameInput")?.value || "").trim().replace(/\.(gs|html|htm)$/i, "");
        const fileType = $("gasupFileTypeSelect")?.value || "SERVER_JS";
        const code = ($("gasupCodeInput")?.value || "").trim();
        const addOnOpen = Boolean($("gasupAddOnOpenCheck")?.checked);
        const notifyGchat = Boolean($("gasupNotifyGchatCheck")?.checked);

        if (!scriptId) {
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("system", "⚠️ Script ID を入力してね！");
          }
          return;
        }
        if (!rawName) {
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("system", "⚠️ ファイル名を入力してね！");
          }
          return;
        }

        const eq = evaluateGasUpEq(code, fileType, rawName);
        if (!eq.ok) {
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("assistant", eq.adviceText);
          }
          return;
        }

        if (!window.myhomeGasApi || typeof window.myhomeGasApi.getContent !== "function" || typeof window.myhomeGasApi.saveFiles !== "function") {
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("system", "❌ GAS APIプラグイン（gas_api_plugin）が準備できていません。");
          }
          return;
        }

        saveLastScriptId(scriptId);
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", `⏳ EQゲート合格！GAS (${scriptId}) へ「${rawName}」を保存中...`);
        }

        try {
          const project = await window.myhomeGasApi.getContent(scriptId);
          const rawFiles = Array.isArray(project) ? project : (Array.isArray(project?.files) ? project.files : []);
          const files = rawFiles.map((f) => ({ ...f }));
          const existingIdx = files.findIndex((f) => f.name === rawName && f.type === fileType);
          if (existingIdx >= 0) {
            files[existingIdx].source = code;
          } else {
            files.push({ name: rawName, type: fileType, source: code });
          }

          if (addOnOpen) {
            const onOpenName = "myhome_onopen_menu";
            const onOpenSource = buildOnOpenLauncherCode(rawName, fileType, eq.summary.slice(0, 24));
            const onOpenIdx = files.findIndex((f) => f.name === onOpenName && f.type === "SERVER_JS");
            if (onOpenIdx >= 0) {
              files[onOpenIdx].source = onOpenSource;
            } else {
              files.push({ name: onOpenName, type: "SERVER_JS", source: onOpenSource });
            }
          }

          await window.myhomeGasApi.saveFiles(scriptId, files);
          const duckOk = registerToDuckDbCatalog({ scriptId, fileName: rawName, fileType, eqResult: eq });

          let gchatStatusMsg = "";
          if (notifyGchat && window.myhomeGchatBridge && typeof window.myhomeGchatBridge.sendMessageToGoogleChat === "function") {
            try {
              const reportText = [
                `📦 [gasup 完了報告] ふたりで確認しよう✨`,
                `・ファイル: ${rawName} (${fileType === "HTML" ? ".html 画面" : ".gs 関数"})`,
                `・Script ID: ${scriptId}`,
                `・業務内容: ${eq.summary}`,
                addOnOpen ? `・onOpenメニュー: 追加済み (🏠 MYHOME)` : `・onOpenメニュー: なし`
              ].join("\n");
              await window.myhomeGchatBridge.sendMessageToGoogleChat(reportText);
              gchatStatusMsg = "\n💬 Google Chat にも報告を送ったよ！ふたりで確認しようね💕";
            } catch (gErr) {
              gchatStatusMsg = `\n⚠️ Google Chat報告はスキップしたよ (${gErr.message})`;
            }
          }

          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble(
              "assistant",
              `✅ GAS保存完了！「${rawName}」をプロジェクト (${scriptId}) に反映したよ！\n` +
              `📝 業務内容: ${eq.summary}\n` +
              (duckOk ? `🦆 DuckDB（gas_knowledge_catalog）にも即登録したから、もう検索できるよ！` : "") +
              gchatStatusMsg
            );
          }
        } catch (err) {
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("system", `❌ gasup 保存エラー: ${err.message}`);
          }
        }
      }
    });

    setTimeout(() => {
      const codeEl = $("gasupCodeInput");
      const typeEl = $("gasupFileTypeSelect");
      const nameEl = $("gasupFileNameInput");
      const boxEl = $("gasupEqResultBox");
      const fixBtn = $("gasupAskAiFixBtn");
      const confirmBtn = $("myhomeModalConfirmBtn");

      function refreshEqCheck() {
        if (!codeEl || !boxEl) return;
        const fName = nameEl ? nameEl.value.trim() : "";
        const res = evaluateGasUpEq(codeEl.value, typeEl ? typeEl.value : "SERVER_JS", fName);
        if (!fName) {
          res.ok = false;
          res.issues.unshift("登録するファイル名（拡張子なし）を入力してね。");
          res.adviceText = "⚠️ 登録する「ファイル名」を入力してね！\n" + res.adviceText;
        }
        boxEl.textContent = res.adviceText;
        boxEl.style.background = res.ok ? "#ecfdf5" : "#fff7ed";
        boxEl.style.borderColor = res.ok ? "#6ee7b7" : "#fdba74";
        boxEl.style.color = res.ok ? "#065f46" : "#9a3412";
        if (fixBtn) fixBtn.style.display = res.ok ? "none" : "inline-flex";
        if (confirmBtn) {
          confirmBtn.disabled = false;
          confirmBtn.style.display = "inline-flex";
        }
        return res;
      }

      $("gasupRunEqBtn")?.addEventListener("click", refreshEqCheck);
      $("gasupInlineSaveBtn")?.addEventListener("click", () => {
        if (confirmBtn) confirmBtn.click();
      });
      codeEl?.addEventListener("input", refreshEqCheck);
      nameEl?.addEventListener("input", refreshEqCheck);
      typeEl?.addEventListener("change", refreshEqCheck);

      fixBtn?.addEventListener("click", () => {
        const res = refreshEqCheck();
        const prompt = buildEqFixPrompt(
          codeEl ? codeEl.value : "",
          typeEl ? typeEl.value : "SERVER_JS",
          nameEl ? nameEl.value : "myhome_feature",
          res ? res.issues : []
        );
        const chatInput = $("chatInput");
        if (chatInput) {
          chatInput.value = prompt;
          chatInput.focus();
        }
        document.getElementById("myhomeModalBackdrop")?.classList.remove("open");
      });

      refreshEqCheck();
    }, 10);
  }

  function initGasUpPlugin() {
    $("chatOpenGasUpBtn")?.addEventListener("click", () => {
      openGasUpModal();
    });
  }

  window.myhomeGasUp = {
    evaluateEq: evaluateGasUpEq,
    extractLatestCodeFromChat,
    openGasUpModal,
    registerToDuckDbCatalog
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGasUpPlugin);
  } else {
    initGasUpPlugin();
  }
})();
