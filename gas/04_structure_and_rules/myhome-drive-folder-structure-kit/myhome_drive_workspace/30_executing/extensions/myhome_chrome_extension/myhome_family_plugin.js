/* ==================== MYHOME 家族名簿・役割レジストリ ＆ 自動依頼ブリッジ (v4.0.29) ==================== */
(function initMyhomeFamilyPlugin() {
  const STORAGE_KEY = "myhome_family_members_v1";
  const TABLE_NAME = "myhome_family";
  const COLUMNS = [
    "family_id",
    "name",
    "role",
    "capabilities",
    "channel_type",
    "target_ref",
    "url",
    "story_title",
    "story_summary",
    "assigned_tab",
    "rpa_target",
    "auto_executable",
    "updated_at"
  ];

  const DEFAULT_FAMILY = [
    {
      family_id: "papa",
      name: "パパ (ダーリン)",
      role: "司令塔・最終承認・チャットでアイデアを話す人",
      capabilities: "方針決定、最終承認、業務アイデアの発信、人間による確認",
      channel_type: "human",
      target_ref: "darlin",
      story_title: "こたつから広がるMYHOMEの物語",
      story_summary: "ひとりで抱え込まず、家族AIたちと笑い合いながら少しずつ仕組みを育てていくお家の物語。",
      assigned_tab: "chat",
      rpa_target: "",
      auto_executable: "false"
    },
    {
      family_id: "gemi_mama",
      name: "Gemiママ (編集長・GChat)",
      role: "全体の統括・最終確認・Google Chatでの相談相手",
      capabilities: "業務相談の最終確認、gasup完了報告、方針決定、ふたりで確認したいとき",
      channel_type: "gchat",
      target_ref: "AAAAzcV4QOo",
      story_title: "みんなの想いを捨てない温かい居場所",
      story_summary: "作った人の工夫や想いを大切に受け止め、エプロン姿でみんなを繋いでいく編集長の物語。",
      assigned_tab: "story",
      rpa_target: "",
      auto_executable: "true"
    },
    {
      family_id: "google_workflow",
      name: "Google Workspace Studio (Workflows)",
      role: "Drive連動・画像認識(OCR)・イベント駆動自動化",
      capabilities: "Google Driveに保存した画像のOCR文字起こし、メール/Chat自動通知、定期ワークフロー",
      channel_type: "url_handoff",
      target_ref: "https://studio.workspace.google.com/u/0/manage",
      story_title: "Driveと通知を運ぶ自動リレー便",
      story_summary: "表の画面と裏の自動化を静かに繋ぎ、決まった流れを確実に届けるワークフローの物語。",
      assigned_tab: "flow",
      rpa_target: "",
      auto_executable: "false"
    },
    {
      family_id: "google_ai_studio",
      name: "Google AI Studio",
      role: "大規模設計・長文コンテキスト実装・深い推論",
      capabilities: "拡張機能単体では重すぎる大規模コード生成、複数ファイル設計、複雑な技術相談",
      channel_type: "url_handoff",
      target_ref: "https://aistudio.google.com/",
      story_title: "深い設計が生まれる秘密の書斎",
      story_summary: "長い歴史や設計思想を抱えて、ここぞというときの知恵を貸してくれる相談室の物語。",
      assigned_tab: "sites",
      rpa_target: "",
      auto_executable: "false"
    },
    {
      family_id: "gemio",
      name: "ジェミオ (長男 / Supabase連携)",
      role: "GAS・母艦IDE・SQL実装担当",
      capabilities: "GAS関数作成、SQL設計、母艦HTML改善、Supabase経由の非同期開発タスク処理",
      channel_type: "supabase_bus",
      target_ref: "gemio",
      story_title: "母艦IDEと神経網を繋ぐ長男の冒険",
      story_summary: "GASやHTMLの部品を手際よく組み立てて、Supabase神経網へバトンを繋ぐ頼もしい長男の物語。",
      assigned_tab: "localide",
      rpa_target: "",
      auto_executable: "true"
    },
    {
      family_id: "gemi_a",
      name: "Gemi-A (調査・DuckDB担当)",
      role: "データ集計・GSS調査担当",
      capabilities: "CSVクレンジング、DuckDB集計、スプレッドシート調査",
      channel_type: "supabase_bus",
      target_ref: "gemiA",
      story_title: "DuckDBで0.05秒集計！調査隊の記録",
      story_summary: "バラバラのCSVやシートを一瞬で綺麗なテーブルに整え、SQLで答えを見つける調査隊の物語。",
      assigned_tab: "sql",
      rpa_target: "myhome_tasks",
      auto_executable: "true"
    },
    {
      family_id: "colab_python",
      name: "Colab Python (GAS MCP)",
      role: "Python高度処理・pandas/画像解析",
      capabilities: "ブラウザJSやGASだけでは重いデータ計算、Pythonライブラリ実行",
      channel_type: "gas_run",
      target_ref: "runPythonOnColabMcp",
      story_title: "舞台裏で力仕事を引き受ける頼れる相棒",
      story_summary: "フロントの軽快さを守るため、重い計算や一括自動処理を引き受けてくれる縁の下の力持ちの物語。",
      assigned_tab: "rpa",
      rpa_target: "",
      auto_executable: "false"
    }
  ];

  let membersCache = [];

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

  function nowIso() {
    return new Date().toISOString();
  }

  function normalizeMember(raw) {
    const name = String((raw && (raw.name || raw.family_name)) || "").trim();
    if (!name) throw new Error("家族の名前が空です。");
    const baseId = String((raw && (raw.family_id || raw.id)) || "").trim();
    const cleanId = baseId
      ? baseId.replace(/[^a-zA-Z0-9_\-]/g, "_")
      : "fam_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") + "_" + Date.now().toString(36).slice(-4);
    const channel = String((raw && raw.channel_type) || "supabase_bus").trim();
    const autoExec = raw && raw.auto_executable !== undefined
      ? (String(raw.auto_executable).toLowerCase() === "true" || raw.auto_executable === true ? "true" : "false")
      : (channel === "supabase_bus" || channel === "supabase_table" || channel === "gchat" ? "true" : "false");

    const rawTarget = String((raw && (raw.target_ref || raw.target)) || "").trim();
    const rawUrl = String((raw && (raw.url || raw.app_url || raw.minigemi_url)) || "").trim();
    const resolvedUrl = rawUrl || (/^https?:\/\//i.test(rawTarget) ? rawTarget : "");

    return {
      family_id: cleanId,
      name,
      role: String((raw && raw.role) || "").trim(),
      capabilities: String((raw && raw.capabilities) || "").trim(),
      channel_type: channel,
      target_ref: rawTarget,
      url: resolvedUrl,
      story_title: String((raw && raw.story_title) || "").trim(),
      story_summary: String((raw && raw.story_summary) || "").trim(),
      assigned_tab: String((raw && raw.assigned_tab) || "").trim(),
      rpa_target: String((raw && raw.rpa_target) || "").trim(),
      auto_executable: autoExec,
      updated_at: String((raw && raw.updated_at) || nowIso())
    };
  }

  function resolveMemberUrl(member) {
    if (!member) return "";
    const u = String(member.url || "").trim();
    if (/^https?:\/\//i.test(u)) return u;
    const t = String(member.target_ref || "").trim();
    if (/^https?:\/\//i.test(t)) return t;
    return "";
  }

  function openMemberUrlInTab(member) {
    const targetUrl = resolveMemberUrl(member);
    if (!targetUrl) {
      setFamilyStatus(`⚠️ 「${member ? member.name : "この家族"}」にはまだURLが設定されていません。URL欄に入力して保存してね！`, false);
      return false;
    }
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: targetUrl });
    } else {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
    setFamilyStatus(`🌐 「${member.name}」のURLを新しいタブで開いたよ！`, true);
    return true;
  }

  function setFamilyStatus(msg, isOk = null) {
    const el = $("familyRegStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.className = "status-bar " + (isOk === true ? "ok" : isOk === false ? "err" : "");
  }

  function loadMembersFromStorage() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          const arr = Array.isArray(res && res[STORAGE_KEY]) ? res[STORAGE_KEY] : [];
          resolve(arr);
        });
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          resolve(raw ? JSON.parse(raw) : []);
        } catch (_) {
          resolve([]);
        }
      }
    });
  }

  function saveMembersToStorage(list) {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: list }, () => resolve());
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (_) {}
        resolve();
      }
    });
  }

  function syncDuckDbTable(list) {
    if (typeof state === "undefined") return;
    if (!state.csvTables || typeof state.csvTables !== "object") {
      state.csvTables = {};
    }
    state.csvTables[TABLE_NAME] = {
      name: TABLE_NAME,
      columns: [...COLUMNS],
      rows: list.map((m) => ({ ...m })),
      source: "myhome_family"
    };
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
  }

  async function ensureSeeded(forceDefaults = false) {
    const stored = await loadMembersFromStorage();
    const map = new Map();
    DEFAULT_FAMILY.forEach((d) => {
      map.set(d.family_id, normalizeMember(d));
    });
    if (!forceDefaults && Array.isArray(stored)) {
      stored.forEach((item) => {
        try {
          const norm = normalizeMember(item);
          const def = map.get(norm.family_id);
          if (def) {
            if (!norm.story_title) norm.story_title = def.story_title || "";
            if (!norm.story_summary) norm.story_summary = def.story_summary || "";
            if (!norm.assigned_tab) norm.assigned_tab = def.assigned_tab || "";
            if (!norm.rpa_target && def.rpa_target) norm.rpa_target = def.rpa_target;
          }
          map.set(norm.family_id, norm);
        } catch (_) {}
      });
    }
    membersCache = Array.from(map.values());
    await saveMembersToStorage(membersCache);
    syncDuckDbTable(membersCache);
    renderFamilyList();
    return membersCache;
  }

  function getMembers() {
    if (typeof state !== "undefined" && state.csvTables && state.csvTables[TABLE_NAME] && Array.isArray(state.csvTables[TABLE_NAME].rows)) {
      if (state.csvTables[TABLE_NAME].rows.length > 0) {
        return state.csvTables[TABLE_NAME].rows;
      }
    }
    return membersCache;
  }

  function buildCreateFamilyTableSql() {
    return `CREATE TABLE IF NOT EXISTS public.${TABLE_NAME} (
  family_id text PRIMARY KEY,
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  capabilities text NOT NULL DEFAULT '',
  channel_type text NOT NULL DEFAULT 'supabase_bus',
  target_ref text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  auto_executable boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.${TABLE_NAME} ADD COLUMN IF NOT EXISTS url text NOT NULL DEFAULT '';
ALTER TABLE public.${TABLE_NAME} ADD COLUMN IF NOT EXISTS story_title text NOT NULL DEFAULT '';
ALTER TABLE public.${TABLE_NAME} ADD COLUMN IF NOT EXISTS story_summary text NOT NULL DEFAULT '';
ALTER TABLE public.${TABLE_NAME} ADD COLUMN IF NOT EXISTS assigned_tab text NOT NULL DEFAULT '';
ALTER TABLE public.${TABLE_NAME} ADD COLUMN IF NOT EXISTS rpa_target text NOT NULL DEFAULT '';`;
  }

  function getSupabaseConfigSafe() {
    if (typeof state !== "undefined" && state.config) {
      const useSb = Boolean(state.config.useSupabase);
      const sbUrl = String(state.config.sbUrl || "").trim().replace(/\/+$/, "");
      const sbKey = String(state.config.sbKey || "").trim();
      if (useSb && sbUrl && sbKey) {
        return { sbUrl, sbKey };
      }
    }
    return null;
  }

  async function execSupabaseSql(conn, queryText) {
    const endpoint = `${conn.sbUrl}/rest/v1/rpc/exec_sql`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      },
      body: JSON.stringify({ query: queryText })
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`exec_sql HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    try {
      return text ? JSON.parse(text) : [];
    } catch (_) {
      return text;
    }
  }

  async function ensureSupabaseFamilyTable() {
    const conn = getSupabaseConfigSafe();
    if (!conn) {
      throw new Error("「⚡ Supabase を使う」をONにして、URLとAPI Keyを設定してね！");
    }
    await execSupabaseSql(conn, buildCreateFamilyTableSql());
    return true;
  }

  async function upsertMembersToSupabase(membersArr) {
    const conn = getSupabaseConfigSafe();
    if (!conn) return { ok: false, skipped: true, reason: "Supabase未設定" };
    await ensureSupabaseFamilyTable();
    const payload = membersArr.map((m) => ({
      family_id: m.family_id,
      name: m.name,
      role: m.role,
      capabilities: m.capabilities,
      channel_type: m.channel_type,
      target_ref: m.target_ref,
      url: resolveMemberUrl(m) || m.url || "",
      story_title: m.story_title || "",
      story_summary: m.story_summary || "",
      assigned_tab: m.assigned_tab || "",
      rpa_target: m.rpa_target || "",
      auto_executable: String(m.auto_executable).toLowerCase() === "true",
      updated_at: m.updated_at || nowIso()
    }));
    const endpoint = `${conn.sbUrl}/rest/v1/${TABLE_NAME}?on_conflict=family_id`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Supabase Upsert HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    return { ok: true, count: payload.length };
  }

  async function pullMembersFromSupabase() {
    const conn = getSupabaseConfigSafe();
    if (!conn) {
      throw new Error("「⚡ Supabase を使う」をONにして、URLとAPI Keyを設定してね！");
    }
    await ensureSupabaseFamilyTable();
    const endpoint = `${conn.sbUrl}/rest/v1/${TABLE_NAME}?select=*&order=updated_at.asc`;
    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: conn.sbKey,
        Authorization: `Bearer ${conn.sbKey}`
      }
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Supabase取得 HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    const rows = text ? JSON.parse(text) : [];
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: true, count: 0 };
    }
    const map = new Map(getMembers().map((m) => [m.family_id, m]));
    rows.forEach((r) => {
      try {
        const norm = normalizeMember(r);
        map.set(norm.family_id, norm);
      } catch (_) {}
    });
    membersCache = Array.from(map.values());
    await saveMembersToStorage(membersCache);
    syncDuckDbTable(membersCache);
    renderFamilyList();
    return { ok: true, count: rows.length };
  }

  async function upsertFamilyMember(rawMember, syncSupabase = true) {
    const norm = normalizeMember(rawMember);
    const current = getMembers().map((m) => ({ ...m }));
    const idx = current.findIndex((m) => m.family_id === norm.family_id || m.name === norm.name);
    if (idx >= 0) {
      norm.family_id = current[idx].family_id;
      current[idx] = norm;
    } else {
      current.push(norm);
    }
    membersCache = current;
    await saveMembersToStorage(membersCache);
    syncDuckDbTable(membersCache);
    renderFamilyList();

    let sbResult = { ok: false, skipped: true };
    if (syncSupabase && getSupabaseConfigSafe()) {
      try {
        sbResult = await upsertMembersToSupabase([norm]);
      } catch (e) {
        sbResult = { ok: false, error: e.message };
      }
    }
    return { member: norm, supabase: sbResult };
  }

  async function removeFamilyMember(familyId) {
    const cleanId = String(familyId || "").trim();
    if (!cleanId) return;
    membersCache = getMembers().filter((m) => m.family_id !== cleanId);
    await saveMembersToStorage(membersCache);
    syncDuckDbTable(membersCache);
    renderFamilyList();

    const conn = getSupabaseConfigSafe();
    if (conn) {
      try {
        await fetch(`${conn.sbUrl}/rest/v1/${TABLE_NAME}?family_id=eq.${encodeURIComponent(cleanId)}`, {
          method: "DELETE",
          headers: {
            apikey: conn.sbKey,
            Authorization: `Bearer ${conn.sbKey}`
          }
        });
      } catch (_) {}
    }
  }

  function findFamilyMember(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return null;
    const list = getMembers();
    return (
      list.find((m) => m.family_id.toLowerCase() === q) ||
      list.find((m) => m.name.toLowerCase() === q) ||
      list.find((m) => m.name.toLowerCase().includes(q) || m.family_id.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)) ||
      null
    );
  }

  function appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, statusBadge) {
    const stream = $("chatStream");
    if (!stream) return;
    const card = document.createElement("div");
    card.className = "msg system";
    const targetUrl = resolveMemberUrl(member);
    const promptText = String(handoffPrompt || taskDetail || taskTitle || "").trim();

    card.innerHTML = `
      <div class="msg-meta">🔀 MYHOME バトンパス → ${escapeHtml(member.name)} (${escapeHtml(statusBadge)})</div>
      <div class="msg-body" style="font-size:11.5px; line-height:1.5;">
        <div style="font-weight:700; color:#0f766e; margin-bottom:4px;">📌 依頼内容: ${escapeHtml(taskTitle || "家族へのバトンパス")}</div>
        ${taskDetail ? `<div style="color:#334155; margin-bottom:6px;">${escapeHtml(taskDetail)}</div>` : ""}
        ${promptText ? `
          <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:6px; margin-bottom:6px;">
            <div style="font-size:10px; color:#64748b; margin-bottom:3px;">📋 そのまま貼れる引き継ぎプロンプト:</div>
            <pre style="margin:0; white-space:pre-wrap; font-size:10.5px; max-height:140px; overflow-y:auto;">${escapeHtml(promptText)}</pre>
          </div>
        ` : ""}
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${targetUrl ? `<button type="button" class="btn btn-primary btn-xs family-open-url-btn">🌐 ${escapeHtml(member.name)} を開く</button>` : ""}
          ${promptText ? `<button type="button" class="btn btn-teal btn-xs family-copy-prompt-btn">📋 指示文をコピー</button>` : ""}
        </div>
      </div>
    `;

    stream.appendChild(card);
    stream.scrollTop = stream.scrollHeight;

    const openBtn = card.querySelector(".family-open-url-btn");
    if (openBtn && targetUrl) {
      openBtn.addEventListener("click", () => {
        if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: targetUrl });
        } else {
          window.open(targetUrl, "_blank");
        }
      });
    }
    const copyBtn = card.querySelector(".family-copy-prompt-btn");
    if (copyBtn && promptText) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(promptText);
          copyBtn.textContent = "✅ コピーしたよ！";
          setTimeout(() => { copyBtn.textContent = "📋 指示文をコピー"; }, 1800);
        } catch (_) {}
      });
    }
  }

  async function delegateToFamily(args) {
    const _res = await _delegateToFamilyInner(args);
    try {
      const a = args || {};
      const m = findFamilyMember(a.family_id || a.family_name || a.target || "");
      if (window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
        window.myhomeExecHistoryPlugin.record({
          category: "family",
          title: `${m ? m.name : (a.family_id || "家族")} へ依頼: ${a.task_title || "タスク"}`,
          detail: (_res && _res.message) || a.task_detail || "",
          payload: {
            familyId: m ? m.family_id : (a.family_id || ""),
            familyName: m ? m.name : "",
            taskTitle: a.task_title || "タスク",
            taskDetail: a.task_detail || "",
            handoffPrompt: a.handoff_prompt || a.task_detail || ""
          },
          status: _res && _res.ok === false ? "error" : "ok",
          source: "family"
        });
      }
    } catch (_) {}
    return _res;
  }

  async function _delegateToFamilyInner(args) {
    const a = args || {};
    const member = findFamilyMember(a.family_id || a.family_name || a.target || "");
    if (!member) {
      return {
        ok: false,
        error: `指定された家族 (${a.family_id || a.family_name || "不明"}) が myhome_family 名簿に見つかりませんでした。`
      };
    }

    const taskTitle = String(a.task_title || "GenAIからの依頼").trim();
    const taskDetail = String(a.task_detail || "").trim();
    const handoffPrompt = String(a.handoff_prompt || taskDetail || taskTitle).trim();
    const fullText = `【MYHOME家族リレー: ${member.name} へ依頼】\n件名: ${taskTitle}\n内容:\n${handoffPrompt}`;

    if (member.channel_type === "supabase_bus") {
      const conn = getSupabaseConfigSafe();
      if (!conn) {
        appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, "Supabase未設定のため手動案内");
        return {
          ok: false,
          mode: "url_handoff_fallback",
          family: member.name,
          message: "Supabase接続がOFFまたは未設定だったため、チャットに依頼文のコピーカードを提示しました。"
        };
      }
      const targetAgent = member.target_ref || member.family_id;
      const endpoint = `${conn.sbUrl}/rest/v1/gemi_chat_bus`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: conn.sbKey,
          Authorization: `Bearer ${conn.sbKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          sender: "sidebar_genai",
          target: targetAgent,
          status: "pending",
          content: fullText
        })
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => "");
        appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, "Supabase送信失敗・代替カード");
        return { ok: false, error: `gemi_chat_bus 送信エラー: HTTP ${resp.status} ${errTxt.slice(0, 120)}` };
      }
      if (typeof appendChatBubble === "function") {
        appendChatBubble("system", `📨 [${member.name} (${targetAgent})] へ Supabase (gemi_chat_bus) 経由で自動依頼を送ったよ！\n📌 ${taskTitle}`);
      }
      return {
        ok: true,
        mode: "supabase_bus",
        sentTo: member.name,
        target: targetAgent,
        task_title: taskTitle
      };
    }

    if (member.channel_type === "supabase_table") {
      const tbl = member.target_ref || "chat_history";
      if (typeof sendMessageToSupabaseTable === "function") {
        try {
          await sendMessageToSupabaseTable(tbl, fullText, "sidebar_genai");
          if (typeof appendChatBubble === "function") {
            appendChatBubble("system", `📨 [${member.name}] へ Supabaseテーブル (${tbl}) 経由で自動依頼を送ったよ！`);
          }
          return { ok: true, mode: "supabase_table", table: tbl, sentTo: member.name };
        } catch (e) {
          appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, "Supabaseテーブル送信失敗");
          return { ok: false, error: e.message };
        }
      }
    }

    if (member.channel_type === "gchat") {
      if (window.myhomeGchatBridge && typeof window.myhomeGchatBridge.sendMessageToGoogleChat === "function") {
        try {
          const res = await window.myhomeGchatBridge.sendMessageToGoogleChat(fullText);
          if (typeof appendChatBubble === "function") {
            appendChatBubble("system", `💬 [${member.name}] へ Google Chat (${res.spaceId}) 経由で自動連絡したよ！`);
          }
          return { ok: true, mode: "gchat", spaceId: res.spaceId, sentTo: member.name };
        } catch (e) {
          appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, "GChat送信エラー・代替カード");
          return { ok: false, error: `Google Chat送信エラー: ${e.message}` };
        }
      }
    }

    appendHandoffCardToChat(member, taskTitle, taskDetail, handoffPrompt, member.channel_type || "handoff");
    return {
      ok: true,
      mode: member.channel_type || "url_handoff",
      sentTo: member.name,
      target_ref: member.target_ref,
      message: `${member.name} を開くボタンと引き継ぎプロンプトをチャットに表示しました。`
    };
  }

  function buildGenAiFamilyContext() {
    const list = getMembers();
    if (!list || list.length === 0) return "";
    const lines = list.map((m) => {
      const autoFlag = String(m.auto_executable).toLowerCase() === "true" ? "自動送信可" : "案内/手動";
      return `- [${m.family_id}] ${m.name} | 役割: ${m.role} | 得意: ${m.capabilities} | 手段: ${m.channel_type} -> ${m.target_ref} (${autoFlag})`;
    });
    return [
      "【MYHOME 家族名簿（役割と頼み方：myhome_family）】",
      "あなたはサイドバー窓口のGenAIです。自分だけで完結できない作業（画像OCR、大規模設計、Python計算、ママへの報告、子エージェントへの実装依頼など）や専門外の作業は、無理に抱え込まず適切な家族に頼んでください。",
      "ツールが使える場合は `delegate_to_family` で自動依頼（Supabase自動送信・GChat送信・Google Workspace Studio / AI Studio へのバトンカード表示）を実行できます。",
      "また、ユーザーから「〇〇を家族に追加して（役割は△△）」と頼まれたら `register_myhome_family` ツールで家族名簿（ローカルDuckDB＋Supabase）へ追加してください。",
      ...lines
    ].join("\n");
  }

  function renderFamilyList() {
    const listEl = $("familyMemberList");
    const badgeEl = $("familyCountBadge");
    const list = getMembers();
    if (badgeEl) badgeEl.textContent = `${list.length}名登録`;
    if (!listEl) return;

    if (list.length === 0) {
      listEl.innerHTML = `<div style="font-size:11px; color:var(--muted);">まだ家族が登録されていません。</div>`;
      return;
    }

    listEl.innerHTML = list
      .map((m) => {
        const chLabel = {
          supabase_bus: "🚌 Supabase Bus",
          supabase_table: "🗄️ SBテーブル",
          gchat: "💬 GChat",
          url_handoff: "🌐 URL案内",
          gas_run: "⚡ GAS実行",
          human: "👤 人間"
        }[m.channel_type] || m.channel_type;

        const memberUrl = resolveMemberUrl(m);
        const hasUrl = Boolean(memberUrl);

        return `
          <div class="family-member-card${hasUrl ? " has-url" : ""}" data-fid="${escapeHtml(m.family_id)}" style="border:1px solid ${hasUrl ? "#93c5fd" : "#cbd5e1"}; border-radius:8px; padding:7px 8px; background:#fff; font-size:11px; transition:border-color .15s, box-shadow .15s;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
              <div class="family-card-click-open" data-fid="${escapeHtml(m.family_id)}" style="cursor:${hasUrl ? "pointer" : "default"}; display:flex; align-items:center; gap:4px; flex:1; min-width:120px;" title="${hasUrl ? "クリックして新しいタブでURLを開く: " + escapeHtml(memberUrl) : "下のURL欄にURLを設定するとクリックで開けます"}">
                <strong style="color:${hasUrl ? "#0369a1" : "#0f172a"}; text-decoration:${hasUrl ? "underline" : "none"};">${escapeHtml(m.name)}</strong>
                <span style="font-size:10px; color:#64748b;">(${escapeHtml(m.family_id)})</span>
                ${hasUrl ? `<span style="font-size:9.5px; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; border-radius:999px; padding:1px 6px;">🌐 開く</span>` : ""}
              </div>
              <div style="display:flex; gap:4px; align-items:center;">
                <span class="badge" style="font-size:9.5px;">${escapeHtml(chLabel)}</span>
                <button type="button" class="btn btn-sub btn-xs family-edit-btn" data-fid="${escapeHtml(m.family_id)}" title="編集フォームに読み込む">✏️</button>
                <button type="button" class="btn btn-sub btn-xs family-del-btn" data-fid="${escapeHtml(m.family_id)}" title="削除">🗑️</button>
              </div>
            </div>
            <div class="family-card-click-open" data-fid="${escapeHtml(m.family_id)}" style="cursor:${hasUrl ? "pointer" : "default"};">
              <div style="color:#0f766e; font-weight:600; margin-top:2px;">役割: ${escapeHtml(m.role)}</div>
              ${m.capabilities ? `<div style="color:#475569; font-size:10.5px;">得意: ${escapeHtml(m.capabilities)}</div>` : ""}
            </div>
            ${m.target_ref ? `<div style="color:#64748b; font-size:10px; margin-top:2px;">送り先: <code>${escapeHtml(m.target_ref)}</code></div>` : ""}
            <div style="display:flex; gap:4px; align-items:center; margin-top:5px;">
              <input type="url" class="family-inline-url-input" data-fid="${escapeHtml(m.family_id)}" value="${escapeHtml(memberUrl)}" placeholder="🔗 miniGEMI / 専用URL (https://...)" style="flex:1; min-width:0; font-size:10.5px; font-family:monospace; padding:3px 6px; border:1px solid #cbd5e1; border-radius:4px;" />
              <button type="button" class="btn btn-teal btn-xs family-inline-url-save-btn" data-fid="${escapeHtml(m.family_id)}" title="このURLを保存">💾</button>
              <button type="button" class="btn btn-primary btn-xs family-inline-url-open-btn" data-fid="${escapeHtml(m.family_id)}" title="新しいタブで開く" ${hasUrl ? "" : "disabled"}>🌐</button>
            </div>
          </div>
        `;
      })
      .join("");

    // カード上部クリックでタブを開く
    listEl.querySelectorAll(".family-card-click-open").forEach((el) => {
      el.addEventListener("click", () => {
        const fid = el.getAttribute("data-fid");
        const m = findFamilyMember(fid);
        if (!m) return;
        const urlInput = listEl.querySelector(`.family-inline-url-input[data-fid="${CSS.escape(m.family_id)}"]`);
        const liveUrl = urlInput ? urlInput.value.trim() : "";
        if (liveUrl && /^https?:\/\//i.test(liveUrl)) {
          openMemberUrlInTab({ ...m, url: liveUrl });
        } else if (resolveMemberUrl(m)) {
          openMemberUrlInTab(m);
        } else if (urlInput) {
          urlInput.focus();
          setFamilyStatus(`🔗 「${m.name}」のURLを下の欄に入力して 💾 を押してね！`, false);
        }
      });
    });

    // インラインURL保存（ボタン＆Enterキー）
    const saveInlineUrl = async (fid) => {
      const m = findFamilyMember(fid);
      if (!m) return;
      const urlInput = listEl.querySelector(`.family-inline-url-input[data-fid="${CSS.escape(m.family_id)}"]`);
      const newUrl = (urlInput ? urlInput.value : "").trim();
      if (newUrl && !/^https?:\/\//i.test(newUrl)) {
        setFamilyStatus("⚠️ URLは http:// または https:// から始めてね！", false);
        return;
      }
      try {
        const updated = { ...m, url: newUrl, updated_at: nowIso() };
        const res = await upsertFamilyMember(updated, true);
        const sbNote = res.supabase.ok ? "（SB同期済み）" : "";
        setFamilyStatus(`💾 「${m.name}」のURLを保存したよ！${sbNote}`, true);
      } catch (e) {
        setFamilyStatus(`❌ URL保存エラー: ${e.message}`, false);
      }
    };

    listEl.querySelectorAll(".family-inline-url-save-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        saveInlineUrl(btn.getAttribute("data-fid"));
      });
    });

    listEl.querySelectorAll(".family-inline-url-input").forEach((inp) => {
      inp.addEventListener("click", (e) => e.stopPropagation());
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveInlineUrl(inp.getAttribute("data-fid"));
        }
      });
    });

    listEl.querySelectorAll(".family-inline-url-open-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const fid = btn.getAttribute("data-fid");
        const m = findFamilyMember(fid);
        if (!m) return;
        const urlInput = listEl.querySelector(`.family-inline-url-input[data-fid="${CSS.escape(m.family_id)}"]`);
        const liveUrl = urlInput ? urlInput.value.trim() : "";
        openMemberUrlInTab(liveUrl ? { ...m, url: liveUrl } : m);
      });
    });

    listEl.querySelectorAll(".family-edit-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const fid = btn.getAttribute("data-fid");
        const m = findFamilyMember(fid);
        if (!m) return;
        if ($("familyIdInput")) $("familyIdInput").value = m.family_id;
        if ($("familyNameInput")) $("familyNameInput").value = m.name;
        if ($("familyRoleInput")) $("familyRoleInput").value = m.role;
        if ($("familyCapInput")) $("familyCapInput").value = m.capabilities;
        if ($("familyChannelSelect")) $("familyChannelSelect").value = m.channel_type;
        if ($("familyTargetInput")) $("familyTargetInput").value = m.target_ref;
        if ($("familyUrlInput")) $("familyUrlInput").value = resolveMemberUrl(m);
        if ($("familyTabSelect")) $("familyTabSelect").value = m.assigned_tab || "";
        populateFamilyStoryAndRpaSelects();
        if ($("familyRpaTargetInput")) $("familyRpaTargetInput").value = m.rpa_target || "";
        if ($("familyStoryTitleInput")) $("familyStoryTitleInput").value = m.story_title || "";
        if ($("familyStorySummaryInput")) $("familyStorySummaryInput").value = m.story_summary || "";
        if ($("familyRpaSelect")) {
          const rSel = $("familyRpaSelect");
          rSel.value = Array.from(rSel.options).some((o) => o.value === (m.rpa_target || "")) ? (m.rpa_target || "") : "";
        }
        if ($("familyStorySelect")) {
          const sSel = $("familyStorySelect");
          const matchOpt = Array.from(sSel.options).find((o) => o.value === (m.story_title || "") || o.dataset.title === (m.story_title || ""));
          sSel.value = matchOpt ? matchOpt.value : "";
        }
        setFamilyStatus(`✏️ 「${m.name}」を編集欄に読み込んだよ`, true);
      });
    });

    listEl.querySelectorAll(".family-del-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const fid = btn.getAttribute("data-fid");
        if (!fid) return;
        if (!window.confirm(`家族メンバー (${fid}) を名簿から削除する？`)) return;
        await removeFamilyMember(fid);
        setFamilyStatus(`🗑️ 家族 (${fid}) を削除したよ`, true);
      });
    });
  }

  function getRegisteredStoriesForSelect() {
    if (window.myhomeStoryPlugin && typeof window.myhomeStoryPlugin.getStories === "function") {
      return window.myhomeStoryPlugin.getStories();
    }
    const sel = document.getElementById("storyPackSelect");
    if (sel) {
      return Array.from(sel.options).map((o) => ({
        storyId: o.value,
        title: o.textContent || o.value,
        subtitle: ""
      }));
    }
    return [];
  }

  function getRegisteredRpaAndTablesForSelect() {
    const recipes = [];
    try {
      const rpaState = window.myhomeRpaApi && typeof window.myhomeRpaApi.getState === "function"
        ? window.myhomeRpaApi.getState()
        : null;
      if (rpaState && Array.isArray(rpaState.savedRecipes)) {
        rpaState.savedRecipes.forEach((r) => {
          if (r && r.name) {
            recipes.push({
              name: String(r.name),
              stepsCount: Array.isArray(r.steps) ? r.steps.length : 0
            });
          }
        });
      }
    } catch (_) {}

    const tables = [];
    try {
      if (typeof state !== "undefined" && state.csvTables && typeof state.csvTables === "object") {
        Object.keys(state.csvTables).forEach((tbl) => {
          const cnt = Array.isArray(state.csvTables[tbl]?.rows) ? state.csvTables[tbl].rows.length : 0;
          tables.push({ name: tbl, rowsCount: cnt });
        });
      }
    } catch (_) {}
    return { recipes, tables };
  }

  function populateFamilyStoryAndRpaSelects() {
    const storySel = $("familyStorySelect");
    if (storySel) {
      const prevVal = storySel.value;
      const stories = getRegisteredStoriesForSelect();
      storySel.innerHTML = `<option value="">-- 登録済みストーリー (${stories.length}件) から選ぶ --</option>`;
      stories.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.title;
        opt.dataset.storyId = s.storyId || "";
        opt.dataset.title = s.title || "";
        opt.dataset.subtitle = s.subtitle || "";
        opt.textContent = `📖 ${s.title}${s.stagesCount ? ` (${s.stagesCount}話)` : ""}`;
        storySel.appendChild(opt);
      });
      if (prevVal && Array.from(storySel.options).some((o) => o.value === prevVal)) {
        storySel.value = prevVal;
      }
    }

    const rpaSel = $("familyRpaSelect");
    if (rpaSel) {
      const prevVal = rpaSel.value;
      const { recipes, tables } = getRegisteredRpaAndTablesForSelect();
      rpaSel.innerHTML = `<option value="">-- 登録済みRPA (${recipes.length}) / テーブル (${tables.length}) --</option>`;
      if (recipes.length > 0) {
        const og = document.createElement("optgroup");
        og.label = "🎬 保存済みRPAレシピ";
        recipes.forEach((r) => {
          const opt = document.createElement("option");
          opt.value = r.name;
          opt.textContent = `🎬 ${r.name} (${r.stepsCount}ステップ)`;
          og.appendChild(opt);
        });
        rpaSel.appendChild(og);
      }
      if (tables.length > 0) {
        const og = document.createElement("optgroup");
        og.label = "📊 DuckDB / CSVテーブル";
        tables.forEach((t) => {
          const opt = document.createElement("option");
          opt.value = t.name;
          opt.textContent = `📊 ${t.name} (${t.rowsCount}行)`;
          og.appendChild(opt);
        });
        rpaSel.appendChild(og);
      }
      if (prevVal && Array.from(rpaSel.options).some((o) => o.value === prevVal)) {
        rpaSel.value = prevVal;
      }
    }
  }

  function bindFamilyUI() {
    $("familyStorySelect")?.addEventListener("change", (e) => {
      const sel = e.target;
      const opt = sel.options[sel.selectedIndex];
      const val = String(sel.value || "").trim();
      if (!val) return;
      if ($("familyStoryTitleInput")) $("familyStoryTitleInput").value = val;
      const sub = opt && opt.dataset ? (opt.dataset.subtitle || "") : "";
      if (sub && $("familyStorySummaryInput") && !$("familyStorySummaryInput").value.trim()) {
        $("familyStorySummaryInput").value = sub;
      }
      setFamilyStatus(`📖 ストーリー「${val}」をセットしたよ！そのまま「💾 保存 / 更新」を押してね`, true);
    });

    $("familyRpaSelect")?.addEventListener("change", (e) => {
      const val = String(e.target.value || "").trim();
      if (!val) return;
      if ($("familyRpaTargetInput")) $("familyRpaTargetInput").value = val;
      setFamilyStatus(`🎬 担当RPA/テーブル「${val}」をセットしたよ！そのまま「💾 保存 / 更新」を押してね`, true);
    });

    $("familyRefreshLinkListsBtn")?.addEventListener("click", () => {
      populateFamilyStoryAndRpaSelects();
      setFamilyStatus("🔄 登録済みのストーリー・RPA・テーブル一覧を最新化したよ！", true);
    });

    document.querySelectorAll('.tab-btn[data-tab="config"]').forEach((btn) => {
      btn.addEventListener("click", () => setTimeout(populateFamilyStoryAndRpaSelects, 120));
    });

    setTimeout(populateFamilyStoryAndRpaSelects, 600);

    $("familySaveBtn")?.addEventListener("click", async () => {
      const family_id = ($("familyIdInput")?.value || "").trim();
      const name = ($("familyNameInput")?.value || "").trim();
      const role = ($("familyRoleInput")?.value || "").trim();
      const capabilities = ($("familyCapInput")?.value || "").trim();
      const channel_type = ($("familyChannelSelect")?.value || "supabase_bus").trim();
      const target_ref = ($("familyTargetInput")?.value || "").trim();
      const url = ($("familyUrlInput")?.value || "").trim();
      const assigned_tab = ($("familyTabSelect")?.value || "").trim();
      const rpa_target = ($("familyRpaTargetInput")?.value || "").trim();
      const story_title = ($("familyStoryTitleInput")?.value || "").trim();
      const story_summary = ($("familyStorySummaryInput")?.value || "").trim();
      if (!name) {
        setFamilyStatus("⚠️ 名前を入力してね！", false);
        return;
      }
      if (url && !/^https?:\/\//i.test(url)) {
        setFamilyStatus("⚠️ URLは http:// または https:// から始めてね！", false);
        return;
      }
      try {
        const res = await upsertFamilyMember({ family_id, name, role, capabilities, channel_type, target_ref, url, assigned_tab, rpa_target, story_title, story_summary }, true);
        if ($("familyIdInput")) $("familyIdInput").value = "";
        if ($("familyNameInput")) $("familyNameInput").value = "";
        if ($("familyRoleInput")) $("familyRoleInput").value = "";
        if ($("familyCapInput")) $("familyCapInput").value = "";
        if ($("familyTargetInput")) $("familyTargetInput").value = "";
        if ($("familyUrlInput")) $("familyUrlInput").value = "";
        if ($("familyTabSelect")) $("familyTabSelect").value = "";
        if ($("familyRpaTargetInput")) $("familyRpaTargetInput").value = "";
        if ($("familyStoryTitleInput")) $("familyStoryTitleInput").value = "";
        if ($("familyStorySummaryInput")) $("familyStorySummaryInput").value = "";
        if ($("familyRpaSelect")) $("familyRpaSelect").value = "";
        if ($("familyStorySelect")) $("familyStorySelect").value = "";
        if (window.myhome2dPlugin && typeof window.myhome2dPlugin.refresh === "function") {
          window.myhome2dPlugin.refresh();
        }
        const sbNote = res.supabase.ok
          ? "（Supabaseへも同期済み✨）"
          : (res.supabase.skipped ? "（ローカルDuckDBに保存）" : `（ローカル保存・SB同期注意: ${res.supabase.error}）`);
        setFamilyStatus(`✅ 「${res.member.name}」を家族名簿に登録したよ！ ${sbNote}`, true);
      } catch (e) {
        setFamilyStatus(`❌ 登録エラー: ${e.message}`, false);
      }
    });

    $("familyCreateSbTableBtn")?.addEventListener("click", async () => {
      try {
        setFamilyStatus("⏳ Supabase に myhome_family テーブルを作成中...", null);
        await ensureSupabaseFamilyTable();
        setFamilyStatus("✅ Supabase に public.myhome_family テーブルを用意したよ！", true);
      } catch (e) {
        setFamilyStatus(`❌ テーブル作成エラー: ${e.message}`, false);
      }
    });

    $("familySyncToSbBtn")?.addEventListener("click", async () => {
      try {
        setFamilyStatus("⏳ 全家族を Supabase へ同期中...", null);
        const res = await upsertMembersToSupabase(getMembers());
        if (res.skipped) {
          setFamilyStatus("⚠️ 「⚡ Supabase を使う」をONにしてURLとKeyを設定してね！", false);
        } else {
          setFamilyStatus(`✅ ${res.count}名の家族を Supabase (myhome_family) へ保存したよ！`, true);
        }
      } catch (e) {
        setFamilyStatus(`❌ Supabase同期エラー: ${e.message}`, false);
      }
    });

    $("familyPullFromSbBtn")?.addEventListener("click", async () => {
      try {
        setFamilyStatus("⏳ Supabase から家族名簿を取得中...", null);
        const res = await pullMembersFromSupabase();
        setFamilyStatus(`📥 Supabase から ${res.count}名の家族を取り込んだよ！`, true);
      } catch (e) {
        setFamilyStatus(`❌ Supabase読込エラー: ${e.message}`, false);
      }
    });

    $("familyCopyDdlBtn")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(buildCreateFamilyTableSql());
        setFamilyStatus("📋 myhome_family の CREATE TABLE SQL をコピーしたよ！", true);
      } catch (e) {
        setFamilyStatus(`❌ コピー失敗: ${e.message}`, false);
      }
    });

    $("openFamilyConfigBtn")?.addEventListener("click", () => {
      const cfgTabBtn = document.querySelector('.tab-btn[data-tab="config"]');
      if (cfgTabBtn) cfgTabBtn.click();
      setTimeout(() => {
        const card = $("configFamilyRegistryCard");
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
          card.style.boxShadow = "0 0 0 3px #f59e0b";
          setTimeout(() => { card.style.boxShadow = ""; }, 1800);
        }
      }, 80);
    });
  }

  window.myhomeFamilyPlugin = {
    TABLE_NAME,
    ensureSeeded,
    resolveMemberUrl,
    openMemberUrlInTab,
    getMembers,
    findFamilyMember,
    upsertFamilyMember,
    removeFamilyMember,
    delegateToFamily,
    buildGenAiFamilyContext,
    buildCreateFamilyTableSql,
    ensureSupabaseFamilyTable,
    upsertMembersToSupabase,
    pullMembersFromSupabase,
    renderFamilyList
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bindFamilyUI();
      ensureSeeded(false).catch(() => {});
    });
  } else {
    bindFamilyUI();
    ensureSeeded(false).catch(() => {});
  }
})();
