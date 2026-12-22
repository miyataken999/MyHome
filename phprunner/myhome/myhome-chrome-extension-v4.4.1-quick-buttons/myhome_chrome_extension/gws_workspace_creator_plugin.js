/* ==================== MyHome Google Workspace (GSS / Docs / Slides / Bound GAS) API 作成プラグイン (v4.0.11) ==================== */
(function () {
  const HISTORY_KEY = "myhome_gws_created_history_v1";
  const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
  const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
  const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
  const SLIDES_API = "https://slides.googleapis.com/v1/presentations";
  const SCRIPT_API = "https://script.googleapis.com/v1/projects";
  const FORMS_API = "https://forms.googleapis.com/v1/forms";
  const ANKEN_FORM_PRESET_TITLE = "【MYHOME】案件エントリー・応募管理フォーム";
  const ANKEN_FORM_PRESET_CONTENT = [
    "案件名・タイトル *",
    "媒体・募集URL",
    "ステータス * [選択: 検討中, 応募文作成中, 応募済み, 面談調整, 見送り]",
    "想定単価・稼働条件（例: 月99万 / フルリモート）",
    "マッチする強み・アピール要点 [長文]",
    "応募文 / メモ・懸念点 [長文]"
  ].join("\n");

  const BOUND_GAS_STARTER_CODE = `/**
 * 1タスク = 1GSS + 1GAS 最小コンテナ雛形 (Code.gs)
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MyHome連携')
    .addItem('📥 CSVをシートに取込', 'openCsvImportDialog')
    .addSeparator()
    .addItem('⚙️ AppSheet API設定', 'configureAppSheetProps')
    .addItem('🔄 AppSheetから取得テスト (Find)', 'testPullFromAppSheet')
    .addToUi();
}

function doGet() {
  return jsonOut_({ ok: true, service: 'MyHome 1Task-1GSS-1GAS Bridge', timestamp: new Date().toISOString() });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const tableName = String(body.tableName || '').trim();
    const action = String(body.action || 'Find').trim();
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const selector = String(body.selector || '').trim();
    if (!tableName) return jsonOut_({ ok: false, error: 'tableName が指定されていません' });
    return jsonOut_(callAppSheetApi_({ tableName, action, rows, selector, appId: body.appId, accessKey: body.accessKey, region: body.region }));
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

function callAppSheetApi_(params) {
  const props = PropertiesService.getScriptProperties();
  const appId = String(params.appId || props.getProperty('APPSHEET_APP_ID') || '').trim();
  const accessKey = String(params.accessKey || props.getProperty('APPSHEET_ACCESS_KEY') || '').trim();
  const region = String(params.region || props.getProperty('APPSHEET_REGION') || 'www').trim();
  if (!appId || !accessKey) return { ok: false, error: 'APPSHEET_APP_ID / APPSHEET_ACCESS_KEY が未設定です' };

  const url = 'https://' + region + '.appsheet.com/api/v2/apps/' + encodeURIComponent(appId) + '/tables/' + encodeURIComponent(params.tableName) + '/Action';
  const apiProps = { Locale: 'ja-JP', Timezone: 'Asia/Tokyo' };
  if (params.selector) apiProps.Selector = params.selector;

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { applicationAccessKey: accessKey },
    payload: JSON.stringify({ Action: params.action || 'Find', Properties: apiProps, Rows: Array.isArray(params.rows) ? params.rows : [] }),
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  const text = response.getContentText() || '';
  if (code < 200 || code >= 300) return { ok: false, status: code, error: text };
  return { ok: true, data: text.trim() ? JSON.parse(text) : { status: 'OK' } };
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
`;

  function setStatus(msg, ok = null) {
    const el = document.getElementById("gwsCreateStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  async function getToken() {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      throw new Error("OAuth2認証（gas_api_plugin）が未初期化です。先にOAuth2設定を確認してください。");
    }
    return await window.myhomeGasApi.getAccessToken(false);
  }

  function getSelectedFolderId() {
    const input = document.getElementById("cfgDriveImageFolderId");
    const select = document.getElementById("cfgDriveFolderSelect");
    const v1 = input ? String(input.value || "").trim() : "";
    const v2 = select ? String(select.value || "").trim() : "";
    return v1 || v2 || "";
  }

  async function driveMultipartCreate(token, metadata, mediaMime, mediaText) {
    const boundary = "myhome_gws_boundary_" + Date.now();
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mediaMime}; charset=UTF-8\r\n\r\n` +
      `${mediaText}\r\n` +
      `--${boundary}--`;

    const resp = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,webViewLink`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
    }
    return data;
  }

  async function driveCreateEmpty(token, name, mimeType, folderId) {
    const metadata = { name, mimeType };
    if (folderId) metadata.parents = [folderId];

    const resp = await fetch(`${DRIVE_FILES_API}?fields=id,name,mimeType,webViewLink`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(metadata)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
    }
    return data;
  }

  async function moveFileToFolder(token, fileId, folderId) {
    if (!folderId || !fileId) return;
    try {
      const getResp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?fields=parents`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const meta = await getResp.json().catch(() => ({}));
      const prevParents = Array.isArray(meta.parents) ? meta.parents.join(",") : "";
      const qs = new URLSearchParams({ addParents: folderId, fields: "id,parents" });
      if (prevParents) qs.set("removeParents", prevParents);
      await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?${qs.toString()}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (_) {}
  }

  function parseCsvSimple(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;
    const s = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQuotes) {
        if (ch === '"') {
          if (s[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
  }

  async function createBoundGasForSpreadsheet(token, title, spreadsheetId) {
    const createResp = await fetch(SCRIPT_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title: `${title}_GAS`,
        parentId: spreadsheetId
      })
    });
    const proj = await createResp.json().catch(() => ({}));
    if (!createResp.ok || !proj.scriptId) {
      throw new Error(proj.error ? `${proj.error.code}: ${proj.error.message}` : `GAS作成失敗 HTTP ${createResp.status}`);
    }

    const manifestJson = JSON.stringify({
      timeZone: "Asia/Tokyo",
      dependencies: {},
      exceptionLogging: "STACKDRIVER",
      runtimeVersion: "V8"
    }, null, 2);

    const putResp = await fetch(`${SCRIPT_API}/${encodeURIComponent(proj.scriptId)}/content`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        files: [
          { name: "appsscript", type: "JSON", source: manifestJson },
          { name: "Code", type: "SERVER_JS", source: BOUND_GAS_STARTER_CODE }
        ]
      })
    });
    if (!putResp.ok) {
      const errData = await putResp.json().catch(() => ({}));
      throw new Error(errData.error ? `${errData.error.code}: ${errData.error.message}` : `GASコード注入失敗 HTTP ${putResp.status}`);
    }
    return proj.scriptId;
  }

  async function createSpreadsheet(token, title, contentText, folderId, withBoundGas) {
    let created = null;
    const hasCsv = Boolean(contentText && contentText.trim());

    if (hasCsv) {
      const metadata = {
        name: title,
        mimeType: "application/vnd.google-apps.spreadsheet"
      };
      if (folderId) metadata.parents = [folderId];
      created = await driveMultipartCreate(token, metadata, "text/csv", contentText);
    } else {
      created = await driveCreateEmpty(token, title, "application/vnd.google-apps.spreadsheet", folderId);
    }

    let boundScriptId = "";
    if (withBoundGas && created && created.id) {
      boundScriptId = await createBoundGasForSpreadsheet(token, title, created.id);
    }

    return {
      kind: "GSS",
      id: created.id,
      name: created.name || title,
      url: created.webViewLink || `https://docs.google.com/spreadsheets/d/${created.id}/edit`,
      boundScriptId
    };
  }

  async function createDocument(token, title, contentText, folderId) {
    const hasBody = Boolean(contentText && contentText.trim());
    let created = null;
    if (hasBody) {
      const metadata = {
        name: title,
        mimeType: "application/vnd.google-apps.document"
      };
      if (folderId) metadata.parents = [folderId];
      created = await driveMultipartCreate(token, metadata, "text/plain", contentText);
    } else {
      created = await driveCreateEmpty(token, title, "application/vnd.google-apps.document", folderId);
    }

    return {
      kind: "Docs",
      id: created.id,
      name: created.name || title,
      url: created.webViewLink || `https://docs.google.com/document/d/${created.id}/edit`
    };
  }

  function parseSlideSections(rawText, fallbackTitle) {
    const text = String(rawText || "").trim();
    if (!text) return [];
    const blocks = text.split(/\n---+\n/).map((b) => b.trim()).filter(Boolean);
    return blocks.map((block, idx) => {
      const lines = block.split("\n");
      const first = lines[0].replace(/^#+\s*/, "").trim();
      const body = lines.slice(1).join("\n").trim();
      return {
        title: first || `${fallbackTitle} (${idx + 1})`,
        body
      };
    });
  }

  async function createPresentation(token, title, contentText, folderId) {
    const sections = parseSlideSections(contentText, title);
    let presentationId = "";
    let usedFallback = false;

    try {
      const resp = await fetch(SLIDES_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ title })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.presentationId) {
        throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
      }
      presentationId = data.presentationId;
      if (folderId) {
        await moveFileToFolder(token, presentationId, folderId);
      }

      if (sections.length > 0) {
        const requests = [];
        sections.forEach((sec, idx) => {
          const slideObjId = `myhome_slide_${idx}_${Date.now()}`;
          const titleObjId = `myhome_title_${idx}_${Date.now()}`;
          const bodyObjId = `myhome_body_${idx}_${Date.now()}`;
          requests.push({
            createSlide: {
              objectId: slideObjId,
              slideLayoutReference: { predefinedLayout: "TITLE_AND_BODY" },
              placeholderIdMappings: [
                { layoutPlaceholder: { type: "TITLE", index: 0 }, objectId: titleObjId },
                { layoutPlaceholder: { type: "BODY", index: 0 }, objectId: bodyObjId }
              ]
            }
          });
          if (sec.title) {
            requests.push({ insertText: { objectId: titleObjId, insertionIndex: 0, text: sec.title } });
          }
          if (sec.body) {
            requests.push({ insertText: { objectId: bodyObjId, insertionIndex: 0, text: sec.body } });
          }
        });

        await fetch(`${SLIDES_API}/${encodeURIComponent(presentationId)}:batchUpdate`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ requests })
        });
      }
    } catch (slidesErr) {
      // Slides API が GCP 側で未有効化 (403等) の場合は Drive API で空スライドを作成
      usedFallback = true;
      const created = await driveCreateEmpty(token, title, "application/vnd.google-apps.presentation", folderId);
      presentationId = created.id;
    }

    return {
      kind: "Slides",
      id: presentationId,
      name: title,
      url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
      note: usedFallback && sections.length > 0 ? "Slides API未有効化のため空スライドとして作成しました" : ""
    };
  }

  function parseFormItems(rawText) {
    const lines = String(rawText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
    return lines.map((line) => {
      let rest = line;
      let kind = "text";
      let options = [];

      const choiceMatch = rest.match(/[[(（]選択[:：]\s*([^\])）]+)[\])）]/);
      if (choiceMatch) {
        kind = "radio";
        options = choiceMatch[1].split(/[,、/]/).map((s) => s.trim()).filter(Boolean);
        rest = rest.replace(choiceMatch[0], "").trim();
      } else if (/[[(（]長文[\])）]/.test(rest)) {
        kind = "paragraph";
        rest = rest.replace(/[[(（]長文[\])）]/g, "").trim();
      }

      let required = false;
      if (/\*\s*$/.test(rest)) {
        required = true;
        rest = rest.replace(/\*\s*$/, "").trim();
      }
      return { title: rest || "項目", required, kind, options };
    });
  }

  function buildFormGasCode(title, items) {
    const safeTitle = JSON.stringify(title || "MyHomeフォーム");
    const lines = [
      "function createMyHomeForm() {",
      `  const form = FormApp.create(${safeTitle});`
    ];
    items.forEach((it) => {
      const t = JSON.stringify(it.title);
      if (it.kind === "radio" && it.options.length > 0) {
        lines.push(`  form.addMultipleChoiceItem().setTitle(${t}).setChoiceValues(${JSON.stringify(it.options)}).setRequired(${Boolean(it.required)});`);
      } else if (it.kind === "paragraph") {
        lines.push(`  form.addParagraphTextItem().setTitle(${t}).setRequired(${Boolean(it.required)});`);
      } else {
        lines.push(`  form.addTextItem().setTitle(${t}).setRequired(${Boolean(it.required)});`);
      }
    });
    lines.push(
      `  const ss = SpreadsheetApp.create(${JSON.stringify((title || "MyHomeフォーム") + "（回答）")});`,
      "  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());",
      "  Logger.log('入力URL: ' + form.getPublishedUrl());",
      "  Logger.log('台帳GSS: ' + ss.getUrl());",
      "  return { formUrl: form.getPublishedUrl(), editUrl: form.getEditUrl(), sheetUrl: ss.getUrl() };",
      "}"
    );
    return lines.join("\n");
  }

  async function createForm(token, title, contentText, folderId) {
    const items = parseFormItems(contentText);
    let formId = "";
    let responderUri = "";
    let editUrl = "";
    let note = "";

    try {
      const createResp = await fetch(FORMS_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ info: { title, documentTitle: title } })
      });
      const data = await createResp.json().catch(() => ({}));
      if (!createResp.ok || !data.formId) {
        throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${createResp.status}`);
      }
      formId = data.formId;
      responderUri = data.responderUri || `https://docs.google.com/forms/d/${formId}/viewform`;
      editUrl = `https://docs.google.com/forms/d/${formId}/edit`;
      if (folderId) await moveFileToFolder(token, formId, folderId);

      if (items.length > 0) {
        const requests = items.map((it, idx) => {
          const question = { required: Boolean(it.required) };
          if (it.kind === "radio" && it.options.length > 0) {
            question.choiceQuestion = { type: "RADIO", options: it.options.map((v) => ({ value: v })) };
          } else {
            question.textQuestion = { paragraph: it.kind === "paragraph" };
          }
          return {
            createItem: {
              item: { title: it.title, questionItem: { question } },
              location: { index: idx }
            }
          };
        });
        const batchResp = await fetch(`${FORMS_API}/${encodeURIComponent(formId)}:batchUpdate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ requests })
        });
        if (!batchResp.ok) {
          const bErr = await batchResp.json().catch(() => ({}));
          note = `フォーム本体は作成済み（項目追加スキップ: ${bErr.error ? bErr.error.message : "HTTP " + batchResp.status}）`;
        } else {
          note = `${items.length}項目を追加済み`;
        }
      }
    } catch (formsErr) {
      const created = await driveCreateEmpty(token, title, "application/vnd.google-apps.form", folderId);
      formId = created.id;
      editUrl = created.webViewLink || `https://docs.google.com/forms/d/${formId}/edit`;
      responderUri = `https://docs.google.com/forms/d/${formId}/viewform`;
      note = "Drive APIで空フォーム作成（Forms API未有効のため項目はGASで追加可）";
      if (items.length > 0 && window.myhomePanelApi && typeof window.myhomePanelApi.appendChatBubble === "function") {
        window.myhomePanelApi.appendChatBubble(
          "assistant",
          `📝 Forms API が無効または権限不足のため、Drive API で空フォーム「${title}」を作成したよ！\n項目（${items.length}件）と回答先GSSを一括生成するGASコードも作ったから、必要ならGASへ貼って実行してね👇\n\n\`\`\`javascript\n${buildFormGasCode(title, items)}\n\`\`\``
        );
      }
    }

    return { kind: "Form", id: formId, name: title, url: responderUri, editUrl, note };
  }

  function loadHistory() {
    return new Promise((resolve) => {
      chrome.storage.local.get([HISTORY_KEY], (res) => {
        resolve(Array.isArray(res && res[HISTORY_KEY]) ? res[HISTORY_KEY] : []);
      });
    });
  }

  async function saveHistoryItem(item) {
    const list = await loadHistory();
    list.unshift({ ...item, createdAt: new Date().toISOString() });
    const trimmed = list.slice(0, 20);
    await new Promise((resolve) => chrome.storage.local.set({ [HISTORY_KEY]: trimmed }, resolve));
    renderHistory(trimmed);
  }

  function renderHistory(list) {
    const box = document.getElementById("gwsCreatedList");
    if (!box) return;
    if (!Array.isArray(list) || list.length === 0) {
      box.innerHTML = `<div style="font-size:11px; color:var(--muted);">まだ作成履歴はありません。</div>`;
      return;
    }
    box.innerHTML = "";
    list.forEach((item) => {
      const row = document.createElement("div");
      row.style.cssText = "padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; display:flex; flex-direction:column; gap:4px;";

      const icon = item.kind === "GSS" ? "📊" : item.kind === "Docs" ? "📄" : item.kind === "Form" ? "📋" : "📽️";
      const top = document.createElement("div");
      top.style.cssText = "display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:11px;";
      top.innerHTML = `<strong style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${icon} [${item.kind}] ${escapeHtml(item.name)}</strong><span style="font-size:10px; color:#64748b; flex-shrink:0;">${(item.createdAt || "").slice(11, 16)}</span>`;
      row.appendChild(top);

      if (item.boundScriptId) {
        const gasInfo = document.createElement("div");
        gasInfo.style.cssText = "font-size:10px; color:#0f766e;";
        gasInfo.textContent = `⚡ コンテナGAS: ${item.boundScriptId}`;
        row.appendChild(gasInfo);
      }

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex; gap:4px; flex-wrap:wrap;";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-primary btn-xs";
      openBtn.textContent = item.kind === "Form" ? "🔗 入力画面" : "🔗 開く";
      openBtn.addEventListener("click", () => chrome.tabs.create({ url: item.url }));
      actions.appendChild(openBtn);

      if (item.editUrl) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-sub btn-xs";
        editBtn.textContent = "✏️ 編集";
        editBtn.addEventListener("click", () => chrome.tabs.create({ url: item.editUrl }));
        actions.appendChild(editBtn);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-sub btn-xs";
      copyBtn.textContent = "📋 URL";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(item.url);
          setStatus(`📋 URLをコピーしました: ${item.name}`, true);
        } catch (_) {}
      });
      actions.appendChild(copyBtn);

      if (item.boundScriptId) {
        const setGasBtn = document.createElement("button");
        setGasBtn.type = "button";
        setGasBtn.className = "btn btn-teal btn-xs";
        setGasBtn.textContent = "⚡ GAS欄へセット";
        setGasBtn.addEventListener("click", () => {
          const el = document.getElementById("cfgGasScriptId");
          if (el) {
            el.value = item.boundScriptId;
            setStatus(`⚡ Script ID (${item.boundScriptId}) をGAS欄にセットしました！上の「📥 コード取得」で編集できます。`, true);
          }
        });
        actions.appendChild(setGasBtn);
      }

      row.appendChild(actions);
      box.appendChild(row);
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function handleCreate(kind) {
    const titleEl = document.getElementById("gwsDocTitle");
    const contentEl = document.getElementById("gwsDocContent");
    const boundGasEl = document.getElementById("gwsCreateWithBoundGas");

    const nowLabel = new Date().toISOString().slice(0, 10);
    const defaultTitle = kind === "GSS" ? `MyHome_Sheet_${nowLabel}` : kind === "Docs" ? `MyHome_Doc_${nowLabel}` : kind === "Form" ? `MyHome_Form_${nowLabel}` : `MyHome_Slide_${nowLabel}`;
    const title = String((titleEl && titleEl.value) || "").trim() || defaultTitle;
    const contentText = String((contentEl && contentEl.value) || "");
    const folderId = getSelectedFolderId();
    const withBoundGas = Boolean(boundGasEl && boundGasEl.checked);

    setStatus(`⏳ ${kind} を Google API で作成中...`, null);
    try {
      const token = await getToken();
      let result = null;
      if (kind === "GSS") {
        result = await createSpreadsheet(token, title, contentText, folderId, withBoundGas);
      } else if (kind === "Docs") {
        result = await createDocument(token, title, contentText, folderId);
      } else if (kind === "Slides") {
        result = await createPresentation(token, title, contentText, folderId);
      } else if (kind === "Form") {
        result = await createForm(token, title, contentText, folderId);
      }

      if (result && result.boundScriptId) {
        const idInput = document.getElementById("cfgGasScriptId");
        if (idInput) idInput.value = result.boundScriptId;
      }

      await saveHistoryItem(result);
      const extraNote = result.note ? ` (${result.note})` : "";
      const gasNote = result.boundScriptId ? ` ＋ コンテナGAS (${result.boundScriptId}) 注入済み` : "";
      setStatus(`✅ ${kind}「${result.name}」を作成しました！${gasNote}${extraNote}`, true);
    } catch (err) {
      setStatus(`❌ 作成失敗: ${err.message}`, false);
    }
  }

  function bindEvents() {
    const gssBtn = document.getElementById("gwsCreateGssBtn");
    const docsBtn = document.getElementById("gwsCreateDocsBtn");
    const slidesBtn = document.getElementById("gwsCreateSlidesBtn");
    const formBtn = document.getElementById("gwsCreateFormBtn");
    const presetFormBtn = document.getElementById("gwsPresetAnkenFormBtn");
    const csvFileInput = document.getElementById("gwsCsvFileInput");
    const loadCsvBtn = document.getElementById("gwsLoadCsvFileBtn");

    if (gssBtn) gssBtn.addEventListener("click", () => handleCreate("GSS"));
    if (docsBtn) docsBtn.addEventListener("click", () => handleCreate("Docs"));
    if (slidesBtn) slidesBtn.addEventListener("click", () => handleCreate("Slides"));
    if (formBtn) formBtn.addEventListener("click", () => handleCreate("Form"));
    if (presetFormBtn) {
      presetFormBtn.addEventListener("click", () => {
        const titleEl = document.getElementById("gwsDocTitle");
        const contentEl = document.getElementById("gwsDocContent");
        if (titleEl) titleEl.value = ANKEN_FORM_PRESET_TITLE;
        if (contentEl) contentEl.value = ANKEN_FORM_PRESET_CONTENT;
        setStatus("📋 案件フォーム雛形をセットしたよ！「📝 Form作成」を押してね✨", true);
      });
    }

    if (loadCsvBtn && csvFileInput) {
      loadCsvBtn.addEventListener("click", () => csvFileInput.click());
      csvFileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const contentEl = document.getElementById("gwsDocContent");
          const titleEl = document.getElementById("gwsDocTitle");
          if (contentEl) contentEl.value = String(ev.target.result || "");
          if (titleEl && !titleEl.value.trim()) {
            titleEl.value = file.name.replace(/\.[^.]+$/, "");
          }
          setStatus(`📄 ${file.name} を読み込みました。このまま「📊 GSS作成」を押すとシート化されます！`, true);
        };
        reader.readAsText(file, "UTF-8");
        csvFileInput.value = "";
      });
    }

    loadHistory().then(renderHistory).catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
