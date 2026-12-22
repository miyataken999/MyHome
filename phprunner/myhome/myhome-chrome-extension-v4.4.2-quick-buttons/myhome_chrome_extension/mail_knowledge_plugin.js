// v4.0.42: Gmail 検索・取得・ナレッジ化（DuckDB / Drive / チャット連携）プラグイン
(function () {
  "use strict";

  const STORAGE_KEYS = {
    mode: "myhome_mail_mode_v1",
    gasUrl: "myhome_mail_gas_url_v1",
    lastQuery: "myhome_mail_last_query_v1",
    tableName: "myhome_mail_table_name_v1",
    applications: "myhome_mail_applications_v1"
  };

  let fetchedMails = [];
  let currentIntake = null;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function decodeBase64UrlUtf8(b64url) {
    if (!b64url) return "";
    try {
      let b64 = String(b64url).replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      const binStr = atob(b64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    } catch (_) {
      return "";
    }
  }

  function stripHtmlTags(html) {
    if (!html) return "";
    return String(html)
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function extractBodyFromPayload(payload) {
    if (!payload) return "";
    if (payload.body && payload.body.data && (!payload.mimeType || payload.mimeType === "text/plain")) {
      return decodeBase64UrlUtf8(payload.body.data);
    }
    if (Array.isArray(payload.parts)) {
      for (const part of payload.parts) {
        if (part.mimeType === "text/plain" && part.body && part.body.data) {
          return decodeBase64UrlUtf8(part.body.data);
        }
      }
      for (const part of payload.parts) {
        const nested = extractBodyFromPayload(part);
        if (nested) return nested;
      }
    }
    if (payload.body && payload.body.data) {
      const raw = decodeBase64UrlUtf8(payload.body.data);
      return payload.mimeType === "text/html" ? stripHtmlTags(raw) : raw;
    }
    return "";
  }

  function getHeader(headers, name) {
    if (!Array.isArray(headers)) return "";
    const target = name.toLowerCase();
    const hit = headers.find((h) => String(h.name || "").toLowerCase() === target);
    return hit ? String(hit.value || "") : "";
  }

  function setStatus(text, isError = false) {
    const el = document.getElementById("mailBoxStatus");
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "#dc2626" : "var(--teal-dark)";
  }

  function notifyChat(msg) {
    if (typeof window.appendChatBubble === "function") {
      window.appendChatBubble("system", msg);
    }
  }

  async function fetchMailsViaGmailApi(query, maxResults) {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      throw new Error("OAuth設定（設定タブ）が未設定です。別アカウントや未設定の場合は「GAS Webアプリ経由」を使ってください。");
    }
    const token = await window.myhomeGasApi.getAccessToken(false);
    if (!token) {
      throw new Error("アクセストークンを取得できませんでした。GAS Webアプリ経由モードも利用できます。");
    }
    const apiBase = ["https:", "", "gmail.googleapis.com", "gmail", "v1", "users", "me", "messages"].join("/");
    const listUrl = `${apiBase}?maxResults=${encodeURIComponent(maxResults)}&q=${encodeURIComponent(query || "")}`;
    const hdrs = { Authorization: "Bearer " + token };
    const listRes = await fetch(listUrl, { headers: hdrs });
    if (!listRes.ok) {
      const errText = await listRes.text().catch(() => "");
      if (listRes.status === 401 || listRes.status === 403) {
        throw new Error(`Gmail API権限エラー (${listRes.status}): gmail.readonly スコープが無い可能性があります。「GAS Webアプリ経由」に切り替えてください。`);
      }
      throw new Error(`Gmail検索エラー (${listRes.status}): ${errText.slice(0, 200)}`);
    }
    const listData = await listRes.json();
    const msgs = Array.isArray(listData.messages) ? listData.messages : [];
    const results = [];
    for (const m of msgs.slice(0, maxResults)) {
      const dRes = await fetch(`${apiBase}/${encodeURIComponent(m.id)}?format=full`, { headers: hdrs });
      if (!dRes.ok) continue;
      const d = await dRes.json();
      const headers = d.payload ? d.payload.headers : [];
      const bodyText = extractBodyFromPayload(d.payload) || d.snippet || "";
      results.push({
        id: d.id,
        threadId: d.threadId || "",
        date: getHeader(headers, "Date") || (d.internalDate ? new Date(Number(d.internalDate)).toISOString() : ""),
        from: getHeader(headers, "From"),
        to: getHeader(headers, "To"),
        subject: getHeader(headers, "Subject") || "(件名なし)",
        snippet: d.snippet || bodyText.slice(0, 120),
        body: bodyText.slice(0, 4000)
      });
    }
    return results;
  }

  async function fetchMailsViaGasWebApp(gasUrl, query, maxResults) {
    const cleanUrl = String(gasUrl || "").trim();
    if (!cleanUrl.startsWith("https://")) {
      throw new Error("GAS Webアプリ URL (https://.../exec) を入力してください。");
    }
    const sep = cleanUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${cleanUrl}${sep}q=${encodeURIComponent(query || "")}&limit=${encodeURIComponent(maxResults)}`);
    if (!res.ok) throw new Error(`GAS Webアプリ通信エラー (${res.status})`);
    const json = await res.json();
    if (json && json.ok === false) throw new Error(json.error || "GASエラー");
    const rawList = Array.isArray(json) ? json : (Array.isArray(json.data) ? json.data : []);
    return rawList.map((item, idx) => ({
      id: String(item.id || `gas_${idx + 1}`),
      threadId: String(item.threadId || ""),
      date: String(item.date || ""),
      from: String(item.from || ""),
      to: String(item.to || ""),
      subject: String(item.subject || "(件名なし)"),
      snippet: String(item.snippet || String(item.body || "").slice(0, 120)),
      body: String(item.body || item.snippet || "")
    }));
  }

  function csvCell(val) {
    const s = String(val == null ? "" : val).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    return `"${s.replace(/"/g, '""')}"`;
  }

  function mailsToCsv(mails) {
    const header = ["id", "date", "from_addr", "subject", "snippet", "body"].join(",");
    const rows = mails.map((m) =>
      [csvCell(m.id), csvCell(m.date), csvCell(m.from), csvCell(m.subject), csvCell(m.snippet), csvCell(m.body)].join(",")
    );
    return "\uFEFF" + [header, ...rows].join("\n");
  }

  function applicationsToCsv(apps) {
    const header = ["app_id", "mail_id", "received_at", "status", "eq_verdict", "applicant", "title", "budget_condition", "source_url", "summary", "reply_draft"].join(",");
    const rows = apps.map((a) =>
      [
        csvCell(a.app_id), csvCell(a.mail_id), csvCell(a.received_at), csvCell(a.status),
        csvCell(a.eq_verdict), csvCell(a.applicant), csvCell(a.title), csvCell(a.budget_condition),
        csvCell(a.source_url), csvCell(a.summary), csvCell(a.reply_draft)
      ].join(",")
    );
    return "\uFEFF" + [header, ...rows].join("\n");
  }

  function mailsToMarkdown(mails, query) {
    const now = new Date().toISOString();
    const lines = ["# メールナレッジまとめ", `- 抽出日時: ${now}`, `- 検索クエリ: \`${query || "(全件)"}\``, `- 件数: ${mails.length}件`, ""];
    mails.forEach((m, i) => {
      lines.push(`## ${i + 1}. ${m.subject}`, `- **差出人**: ${m.from}`, `- **日時**: ${m.date}`, `- **ID**: \`${m.id}\``, "", m.body || m.snippet || "", "\n---\n");
    });
    return lines.join("\n");
  }

  function getSelectedMails() {
    const checkedIndices = Array.from(document.querySelectorAll(".mail-item-check:checked"))
      .map((el) => Number(el.dataset.idx))
      .filter((n) => !Number.isNaN(n) && fetchedMails[n]);
    return checkedIndices.length > 0 ? checkedIndices.map((idx) => fetchedMails[idx]) : fetchedMails;
  }

  function registerMailsToDuckDb(mails, customTableName) {
    if (!mails || mails.length === 0) return setStatus("登録するメールがありません。", true);
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.registerCsvText !== "function") {
      return setStatus("DuckDB CSVプラグインが読み込まれていません。", true);
    }
    const tableName = (customTableName || "gmail_knowledge").trim().replace(/[^\w]/g, "_") || "gmail_knowledge";
    const tbl = window.myhomeCsvPlugin.registerCsvText(tableName, mailsToCsv(mails), `gmail:${mails.length}件`);
    setStatus(`✅ DuckDBテーブル「${tbl.name}」に ${tbl.rows.length}件 登録したよ！`);
    notifyChat(`🦆 メール ${tbl.rows.length}件 を DuckDBテーブル \`${tbl.name}\` にナレッジ登録したよ！\n例: \`SELECT date, from_addr, subject FROM ${tbl.name} LIMIT 10\` で検索できるよ✨`);
  }

  async function saveMailsToDrive(mails, query) {
    if (!mails || mails.length === 0) return setStatus("保存するメールがありません。", true);
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadTextToDrive !== "function") {
      return setStatus("Google Drive保存プラグインが利用できません。", true);
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const fileName = `mail_knowledge_${stamp}.md`;
    setStatus("☁️ Google Driveへナレッジ保存中...");
    const res = await window.myhomeDriveImagePlugin.uploadTextToDrive(mailsToMarkdown(mails, query), fileName, "text/markdown; charset=utf-8");
    setStatus(`✅ Drive保存完了: ${res.name || fileName}`);
    notifyChat(`☁️ メール ${mails.length}件 を Google Drive にナレッジ保存したよ！\n📄 ${res.name || fileName}${res.webViewLink ? `\n🔗 ${res.webViewLink}` : ""}`);
  }

  function sendMailToChatInput(mail) {
    const chatInput = document.getElementById("chatInput");
    if (!chatInput) return;
    chatInput.value = [
      "【メール内容の相談・返信案作成】",
      `件名: ${mail.subject}`,
      `差出人: ${mail.from}`,
      `日時: ${mail.date}`,
      "--- 本文 ---",
      (mail.body || mail.snippet || "").slice(0, 2000),
      "---",
      "このメールの要点を整理して、適切な返信文（または案件評価）を作って！"
    ].join("\n");
    chatInput.focus();
    setStatus(`💬 チャット入力欄に「${mail.subject.slice(0, 18)}...」をセットしたよ！`);
  }

  function addMailToMemory(mail) {
    const inp = document.getElementById("newMemoryInput");
    const btn = document.getElementById("addMemoryBtn");
    if (!inp || !btn) return;
    inp.value = `【メール知見】${mail.subject} (${mail.from}): ${(mail.snippet || mail.body || "").slice(0, 120)}`;
    btn.click();
    setStatus("📌 確定記憶へ追加したよ！");
  }

  function loadApplicationsStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.applications);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveApplicationsStore(apps) {
    try { localStorage.setItem(STORAGE_KEYS.applications, JSON.stringify(apps)); } catch (_) {}
  }

  function extractLocalApplicationInfo(mail) {
    const body = String(mail.body || mail.snippet || "");
    const subject = String(mail.subject || "(件名なし)");
    const from = String(mail.from || "");
    const urlMatch = body.match(/https?:\/\/[^\s"'<>）)]+/i);
    const budgetMatch = body.match(/(?:単価|予算|報酬|金額|月額)[^\n]{0,20}?(\d[\d,\.]*\s*(?:万円|万|円|\/月|\/h)?)/i) || body.match(/(\d{2,3}\s*万円(?:\/月)?)/);
    const senderName = from.replace(/<[^>]+>/g, "").trim() || from || "お申込者様";

    const eqRisks = [];
    if (/無料|無償|タダ/.test(body)) eqRisks.push("対価不明・無償相談リスク");
    if (/丸投げ|全部やって|今日中|至急/.test(body)) eqRisks.push("要件未定義・短納期リスク");
    const eqVerdict = eqRisks.length > 0 ? `⚠️ 要確認 (${eqRisks.join(" / ")})` : "✅ 安全 (通常受付)";

    const summary = body.replace(/\s+/g, " ").trim().slice(0, 180) || subject;
    const replyDraft = [
      `${senderName} 様`,
      "",
      `「${subject}」についてのお問い合わせ・お申し込みありがとうございます。`,
      "内容を拝見いたしました。以下の点を確認させていただきたく存じます。",
      "",
      "1. ご希望の稼働時期・スケジュール感",
      "2. 具体的な対象業務（スプレッドシート / GAS / 外部API連携などの範囲）",
      budgetMatch ? `3. ご想定条件（${budgetMatch[1]}）の詳細` : "3. ご想定のご予算・契約形態",
      "",
      "差し支えない範囲でお知らせいただけますと幸いです。簡易プロトタイプ（1HTML・DuckDB等）での事前デモも可能ですので、引き続きよろしくお願いいたします。"
    ].join("\n");

    return {
      applicant: senderName,
      title: subject,
      budget_condition: budgetMatch ? budgetMatch[1] : "要確認（メール本文参照）",
      source_url: urlMatch ? urlMatch[0] : "",
      eq_verdict: eqVerdict,
      summary,
      reply_draft: replyDraft
    };
  }

  async function extractApplicationWithAi(mail) {
    const fallback = extractLocalApplicationInfo(mail);
    const api = window.myhomePanelApi;
    if (!api || typeof api.isAiConfigured !== "function" || !api.isAiConfigured() || typeof api.generateRpaFieldText !== "function") {
      return fallback;
    }
    const prompt = [
      "次の受信メールを「新規の申し込み・案件相談」として構造化し、JSONのみを返してください。",
      'キー: {"applicant":"申込者名","title":"案件名・件名","budget_condition":"単価や稼働条件","source_url":"URL","eq_verdict":"✅ 安全 または ⚠️ 要確認(理由)","summary":"100字以内の要約","reply_draft":"丁寧な一次返信文(確認事項3点とデモ提案)"}',
      `件名: ${mail.subject}`,
      `差出人: ${mail.from}`,
      `日時: ${mail.date}`,
      `本文:\n${(mail.body || mail.snippet || "").slice(0, 2200)}`
    ].join("\n");
    try {
      const raw = await api.generateRpaFieldText(prompt);
      const m = String(raw || "").match(/\{[\s\S]*\}/);
      if (!m) return fallback;
      const parsed = JSON.parse(m[0]);
      return {
        applicant: String(parsed.applicant || fallback.applicant),
        title: String(parsed.title || fallback.title),
        budget_condition: String(parsed.budget_condition || fallback.budget_condition),
        source_url: String(parsed.source_url || fallback.source_url),
        eq_verdict: String(parsed.eq_verdict || fallback.eq_verdict),
        summary: String(parsed.summary || fallback.summary),
        reply_draft: String(parsed.reply_draft || fallback.reply_draft)
      };
    } catch (_) {
      return fallback;
    }
  }

  function renderIntakePanel(record, isDuplicate) {
    const panel = document.getElementById("mailIntakePanel");
    const metaEl = document.getElementById("mailIntakeMeta");
    const replyEl = document.getElementById("mailIntakeReplyArea");
    if (!panel || !metaEl || !replyEl) return;
    currentIntake = record;
    metaEl.innerHTML = [
      `<div><strong>🆔 受付ID:</strong> <code>${escapeHtml(record.app_id)}</code> ${isDuplicate ? '<span style="color:#d97706;">(重複検知・既存更新)</span>' : '<span style="color:#059669;">(新規受付)</span>'}</div>`,
      `<div><strong>👤 申込者:</strong> ${escapeHtml(record.applicant)}</div>`,
      `<div><strong>📌 案件名:</strong> ${escapeHtml(record.title)}</div>`,
      `<div><strong>💰 条件:</strong> ${escapeHtml(record.budget_condition)} ｜ <strong>🛡️ EQ:</strong> ${escapeHtml(record.eq_verdict)}</div>`,
      record.source_url ? `<div><strong>🔗 URL:</strong> ${escapeHtml(record.source_url)}</div>` : "",
      `<div style="margin-top:3px; color:#475569;"><strong>📝 要約:</strong> ${escapeHtml(record.summary)}</div>`
    ].filter(Boolean).join("");
    replyEl.value = record.reply_draft || "";
    panel.style.display = "block";
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function startMailApplicationIntake(mail) {
    if (!mail) return;
    setStatus("📩 申込内容を抽出＆EQチェック中...");
    const extracted = await extractApplicationWithAi(mail);
    const apps = loadApplicationsStore();
    const existingIdx = apps.findIndex((a) => a.mail_id === mail.id);
    const isDuplicate = existingIdx >= 0;
    const record = {
      app_id: isDuplicate ? apps[existingIdx].app_id : `APP-${Date.now().toString().slice(-6)}`,
      mail_id: mail.id,
      received_at: mail.date || new Date().toISOString(),
      status: "受付済み",
      ...extracted
    };
    if (isDuplicate) apps[existingIdx] = record;
    else apps.unshift(record);
    saveApplicationsStore(apps);
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.registerCsvText === "function") {
      window.myhomeCsvPlugin.registerCsvText("mail_applications", applicationsToCsv(apps), `intake:${apps.length}件`);
    }
    renderIntakePanel(record, isDuplicate);
    setStatus(`✅ 申込受付完了 (${record.app_id}) → DuckDB「mail_applications」に登録したよ！`);
    notifyChat(`📩 メールから申込受付を起票したよ！\n- 受付ID: \`${record.app_id}\`\n- 件名: ${record.title}\n- EQ判定: ${record.eq_verdict}\n🦆 DuckDB \`mail_applications\` に保存済み。`);
  }

  async function fillActiveFormFromIntake() {
    if (!currentIntake) return setStatus("先にメールから「📩 申込受付」を実行してね。", true);
    const replyText = document.getElementById("mailIntakeReplyArea")?.value || currentIntake.reply_draft || "";
    const payload = { ...currentIntake, reply_draft: replyText };
    try {
      const tab = window.myhomePanelApi && typeof window.myhomePanelApi.getActiveTab === "function"
        ? await window.myhomePanelApi.getActiveTab()
        : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
      if (!tab || !tab.id || /^(chrome|edge|about|chrome-extension):/i.test(tab.url || "")) {
        return setStatus("⚠️ 入力先のWebフォーム（Googleフォーム等）を別タブで開いてから押してね。", true);
      }
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [payload],
        func: (data) => {
          const setVal = (el, val) => {
            if (!el || val == null) return false;
            const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
            if (setter) setter.call(el, val);
            else el.value = val;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            return true;
          };
          const getLabelText = (el) => {
            const gFormItem = el.closest('[role="listitem"]');
            if (gFormItem) {
              const heading = gFormItem.querySelector('[role="heading"], .M7eMe');
              if (heading) return heading.innerText || "";
            }
            if (el.id) {
              const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (lbl) return lbl.innerText || "";
            }
            return el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || "";
          };
          let filledCount = 0;
          const fields = Array.from(document.querySelectorAll('input[type="text"], input[type="url"], input[type="email"], input:not([type]), textarea'))
            .filter((el) => !el.disabled && !el.readOnly && el.offsetParent !== null);
          fields.forEach((el) => {
            const label = getLabelText(el);
            if (/案件名|タイトル|件名|subject|title/i.test(label)) {
              if (setVal(el, data.title)) filledCount++;
            } else if (/url|媒体|リンク/i.test(label)) {
              if (data.source_url && setVal(el, data.source_url)) filledCount++;
            } else if (/単価|予算|稼働|条件|budget/i.test(label)) {
              if (setVal(el, data.budget_condition)) filledCount++;
            } else if (/強み|アピール|要約|内容|summary/i.test(label)) {
              if (setVal(el, `${data.applicant} / ${data.summary}`)) filledCount++;
            } else if (/応募文|返信|メモ|懸念|reply|memo/i.test(label)) {
              if (setVal(el, data.reply_draft)) filledCount++;
            }
          });
          const radios = Array.from(document.querySelectorAll('[role="radio"]'));
          const targetRadio = radios.find((r) => /検討中|受付/.test(r.getAttribute("data-value") || r.getAttribute("aria-label") || r.innerText || ""));
          if (targetRadio && targetRadio.getAttribute("aria-checked") !== "true") {
            targetRadio.click();
            filledCount++;
          }
          return { filledCount, totalFields: fields.length };
        }
      });
      if (result && result.filledCount > 0) {
        setStatus(`✍️ 開いているフォームの ${result.filledCount}箇所 に入力したよ！内容を確認して送信してね✨`);
      } else {
        setStatus("⚠️ 一致する入力欄が見つからなかったよ（Googleフォームを開いた状態で試してね）。", true);
      }
    } catch (err) {
      setStatus(`❌ フォーム入力エラー: ${err.message}`, true);
    }
  }

  function createSampleApplicationMail() {
    const sample = {
      id: `demo_app_${Date.now()}`,
      threadId: "demo_thread_1",
      date: new Date().toISOString(),
      from: "株式会社サンプルDX 担当:佐藤",
      to: "受信トレイ",
      subject: "【新規お申し込み】スプレッドシート×GAS業務自動化とチャット連携のご相談",
      snippet: "Webサイトを拝見し、GASとスプレッドシートを使った日報・案件管理の自動化についてご相談したくご連絡いたしました。",
      body: [
        "ご担当者様",
        "",
        "Webサイトおよびデモを拝見し、スプレッドシートとGASを活用した業務改善について正式にお申し込み・ご相談したくご連絡いたしました。",
        "",
        "■ ご相談内容",
        "・現在、日々の問い合わせメールを手作業でスプレッドシートに転記しており、1日1時間ほどかかっています。",
        "・メール受信を起点に、自動で台帳へ記録し、一次返信の下書きまで作れる仕組みを導入したいです。",
        "",
        "■ ご希望条件",
        "・想定単価/ご予算: 30万円〜50万円（まずは小さくPoCからスタート希望）",
        "・稼働形態: フルリモート",
        "・参考URL: https://example.com/workflow-demo",
        "",
        "まずは簡単な打ち合わせやプロトタイプのご提案をいただけますと幸いです。",
        "よろしくお願いいたします。"
      ].join("\n")
    };
    fetchedMails.unshift(sample);
    renderMailList();
    setStatus("🧪 模擬申込メールを1件追加したよ！「📩 申込受付」ボタンを押してみてね✨");
  }

  function renderMailList() {
    const listEl = document.getElementById("mailResultList");
    const badgeEl = document.getElementById("mailCountBadge");
    if (badgeEl) badgeEl.textContent = `${fetchedMails.length}件`;
    if (!listEl) return;
    if (fetchedMails.length === 0) {
      listEl.innerHTML = `<div style="font-size:11px; color:var(--muted); padding:6px;">検索結果がここに表示されます。</div>`;
      return;
    }
    listEl.innerHTML = fetchedMails.map((m, idx) => `
      <div class="mail-card" style="background:#fff; border:1px solid var(--border); border-radius:8px; padding:6px 8px; margin-top:6px;">
        <div style="display:flex; align-items:flex-start; gap:6px;">
          <input type="checkbox" class="mail-item-check" data-idx="${idx}" style="margin-top:3px;" />
          <div style="flex:1; min-width:0;">
            <div style="font-size:11.5px; font-weight:700; color:var(--text); word-break:break-word;">${escapeHtml(m.subject)}</div>
            <div style="font-size:10px; color:var(--muted); margin-top:2px; word-break:break-all;">👤 ${escapeHtml(m.from)} ｜ 🕒 ${escapeHtml(m.date)}</div>
            <div style="font-size:10.5px; color:#475569; margin-top:4px; line-height:1.35;">${escapeHtml((m.snippet || "").slice(0, 110))}</div>
            <details style="margin-top:4px;">
              <summary style="font-size:10px; color:var(--teal-dark); cursor:pointer;">📄 本文プレビュー</summary>
              <pre style="white-space:pre-wrap; word-break:break-word; font-size:10px; background:#f8fafc; padding:6px; border-radius:6px; border:1px solid #e2e8f0; max-height:140px; overflow-y:auto; margin:4px 0 0 0;">${escapeHtml(m.body || m.snippet || "")}</pre>
            </details>
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:5px;">
              <button type="button" class="btn btn-primary btn-xs mail-act-intake" data-idx="${idx}">📩 申込受付</button>
              <button type="button" class="btn btn-teal btn-xs mail-act-chat" data-idx="${idx}">💬 チャットへ</button>
              <button type="button" class="btn btn-teal btn-xs mail-act-duckdb" data-idx="${idx}">🦆 DuckDBへ</button>
              <button type="button" class="btn btn-sub btn-xs mail-act-drive" data-idx="${idx}">☁️ Drive保存</button>
              <button type="button" class="btn btn-sub btn-xs mail-act-mem" data-idx="${idx}">📌 記憶へ</button>
            </div>
          </div>
        </div>
      </div>`).join("");

    listEl.querySelectorAll(".mail-act-intake").forEach((b) => b.addEventListener("click", () => {
      startMailApplicationIntake(fetchedMails[Number(b.dataset.idx)]).catch((e) => setStatus(`❌ ${e.message}`, true));
    }));
    listEl.querySelectorAll(".mail-act-chat").forEach((b) => b.addEventListener("click", () => sendMailToChatInput(fetchedMails[Number(b.dataset.idx)])));
    listEl.querySelectorAll(".mail-act-duckdb").forEach((b) => b.addEventListener("click", () => {
      registerMailsToDuckDb([fetchedMails[Number(b.dataset.idx)]], document.getElementById("mailDuckTableInput")?.value || "gmail_knowledge");
    }));
    listEl.querySelectorAll(".mail-act-drive").forEach((b) => b.addEventListener("click", () => {
      saveMailsToDrive([fetchedMails[Number(b.dataset.idx)]], document.getElementById("mailQueryInput")?.value || "").catch((e) => setStatus(`❌ ${e.message}`, true));
    }));
    listEl.querySelectorAll(".mail-act-mem").forEach((b) => b.addEventListener("click", () => addMailToMemory(fetchedMails[Number(b.dataset.idx)])));
  }

  const GAS_MAIL_BRIDGE_SNIPPET = [
    "function doGet(e) {",
    "  var q = (e && e.parameter && e.parameter.q) ? e.parameter.q : 'is:unread';",
    "  var limit = Math.min(Number((e && e.parameter && e.parameter.limit) || 10), 30);",
    "  var threads = GmailApp.search(q, 0, limit);",
    "  var results = [];",
    "  threads.forEach(function(thread) {",
    "    var msgs = thread.getMessages();",
    "    var msg = msgs[msgs.length - 1];",
    "    results.push({ id: msg.getId(), threadId: thread.getId(), date: msg.getDate().toISOString(), from: msg.getFrom(), to: msg.getTo(), subject: msg.getSubject(), snippet: msg.getPlainBody().substring(0, 120), body: msg.getPlainBody().substring(0, 4000) });",
    "  });",
    "  return ContentService.createTextOutput(JSON.stringify({ ok: true, data: results })).setMimeType(ContentService.MimeType.JSON);",
    "}"
  ].join("\n");

  function initMailKnowledgePlugin() {
    const openBtn = document.getElementById("openMailBoxBtn");
    const box = document.getElementById("mailBox");
    const modeSel = document.getElementById("mailSourceModeSelect");
    const gasWrap = document.getElementById("mailGasUrlWrap");
    const gasUrlInp = document.getElementById("mailGasWebAppUrlInput");
    const queryInp = document.getElementById("mailQueryInput");
    const limitSel = document.getElementById("mailLimitSelect");
    const tableInp = document.getElementById("mailDuckTableInput");
    const searchBtn = document.getElementById("mailSearchBtn");
    const copyGasBtn = document.getElementById("mailCopyGasCodeBtn");
    const demoAppBtn = document.getElementById("mailLoadDemoAppBtn");
    const intakeCloseBtn = document.getElementById("mailIntakeCloseBtn");
    const intakeFillFormBtn = document.getElementById("mailIntakeFillFormBtn");
    const intakeToChatBtn = document.getElementById("mailIntakeToChatBtn");
    const intakeCopyReplyBtn = document.getElementById("mailIntakeCopyReplyBtn");
    const bulkDuckBtn = document.getElementById("mailBulkDuckDbBtn");
    const bulkDriveBtn = document.getElementById("mailBulkDriveBtn");
    const bulkCsvBtn = document.getElementById("mailBulkCsvDownloadBtn");
    if (!box) return;

    if (openBtn) openBtn.addEventListener("click", () => box.classList.toggle("open"));
    if (modeSel) modeSel.value = localStorage.getItem(STORAGE_KEYS.mode) || "oauth";
    if (gasUrlInp) gasUrlInp.value = localStorage.getItem(STORAGE_KEYS.gasUrl) || "";
    if (queryInp) queryInp.value = localStorage.getItem(STORAGE_KEYS.lastQuery) || "is:unread";
    if (tableInp) tableInp.value = localStorage.getItem(STORAGE_KEYS.tableName) || "gmail_knowledge";

    const syncModeUi = () => {
      const m = modeSel ? modeSel.value : "oauth";
      localStorage.setItem(STORAGE_KEYS.mode, m);
      if (gasWrap) gasWrap.style.display = m === "gas" ? "block" : "none";
    };
    syncModeUi();
    if (modeSel) modeSel.addEventListener("change", syncModeUi);
    if (gasUrlInp) gasUrlInp.addEventListener("input", () => localStorage.setItem(STORAGE_KEYS.gasUrl, gasUrlInp.value.trim()));
    if (queryInp) {
      queryInp.addEventListener("input", () => localStorage.setItem(STORAGE_KEYS.lastQuery, queryInp.value));
      queryInp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); searchBtn?.click(); } });
    }
    if (tableInp) tableInp.addEventListener("input", () => localStorage.setItem(STORAGE_KEYS.tableName, tableInp.value.trim()));

    document.querySelectorAll(".mail-query-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!queryInp) return;
        queryInp.value = chip.dataset.q || "";
        localStorage.setItem(STORAGE_KEYS.lastQuery, queryInp.value);
        searchBtn?.click();
      });
    });

    if (copyGasBtn) {
      copyGasBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(GAS_MAIL_BRIDGE_SNIPPET);
          setStatus("📋 GAS Webアプリ用コードをコピーしたよ！対象アカウントのGASに貼ってデプロイしてね✨");
        } catch (err) { setStatus(`コピー失敗: ${err.message}`, true); }
      });
    }

    if (demoAppBtn) demoAppBtn.addEventListener("click", createSampleApplicationMail);
    if (intakeCloseBtn) {
      intakeCloseBtn.addEventListener("click", () => {
        const pEl = document.getElementById("mailIntakePanel");
        if (pEl) pEl.style.display = "none";
      });
    }
    if (intakeFillFormBtn) intakeFillFormBtn.addEventListener("click", fillActiveFormFromIntake);
    if (intakeToChatBtn) {
      intakeToChatBtn.addEventListener("click", () => {
        const chatInput = document.getElementById("chatInput");
        const replyText = document.getElementById("mailIntakeReplyArea")?.value || "";
        if (!chatInput || !replyText) return;
        chatInput.value = replyText;
        chatInput.focus();
        setStatus("💬 返信案をチャット入力欄へセットしたよ！");
      });
    }
    if (intakeCopyReplyBtn) {
      intakeCopyReplyBtn.addEventListener("click", async () => {
        const replyText = document.getElementById("mailIntakeReplyArea")?.value || "";
        if (!replyText) return;
        try {
          await navigator.clipboard.writeText(replyText);
          setStatus("📋 返信案をクリップボードにコピーしたよ！");
        } catch (err) { setStatus(`コピー失敗: ${err.message}`, true); }
      });
    }

    if (searchBtn) {
      searchBtn.addEventListener("click", async () => {
        const mode = modeSel ? modeSel.value : "oauth";
        const q = queryInp ? queryInp.value.trim() : "";
        const limit = Number(limitSel ? limitSel.value : 10) || 10;
        searchBtn.disabled = true;
        setStatus("🔍 メールを検索中...");
        try {
          fetchedMails = mode === "gas"
            ? await fetchMailsViaGasWebApp(gasUrlInp?.value || "", q, limit)
            : await fetchMailsViaGmailApi(q, limit);
          renderMailList();
          setStatus(`✅ ${fetchedMails.length}件 のメールを取得したよ！`);
        } catch (err) {
          setStatus(`❌ ${err.message}`, true);
        } finally {
          searchBtn.disabled = false;
        }
      });
    }

    if (bulkDuckBtn) bulkDuckBtn.addEventListener("click", () => registerMailsToDuckDb(getSelectedMails(), tableInp ? tableInp.value : "gmail_knowledge"));
    if (bulkDriveBtn) bulkDriveBtn.addEventListener("click", () => saveMailsToDrive(getSelectedMails(), queryInp ? queryInp.value : "").catch((e) => setStatus(`❌ ${e.message}`, true)));
    if (bulkCsvBtn) {
      bulkCsvBtn.addEventListener("click", () => {
        const targets = getSelectedMails();
        if (!targets.length) return setStatus("ダウンロードするメールがありません。", true);
        const blob = new Blob([mailsToCsv(targets)], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `gmail_knowledge_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus(`📥 ${targets.length}件 のCSVをダウンロードしたよ！`);
      });
    }
  }

    const existingApps = loadApplicationsStore();
    if (existingApps.length > 0 && window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.registerCsvText === "function") {
      window.myhomeCsvPlugin.registerCsvText("mail_applications", applicationsToCsv(existingApps), `intake:${existingApps.length}件`);
    }

  window.myhomeMailKnowledge = {
    getApplications: loadApplicationsStore,
    createSampleApplicationMail,
    getFetchedMails: () => [...fetchedMails],
    registerToDuckDb: (mails, tableName) => registerMailsToDuckDb(mails || fetchedMails, tableName)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMailKnowledgePlugin);
  } else {
    initMailKnowledgePlugin();
  }
})();
