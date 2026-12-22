/* ==================== MYHOME 家族の顔チャット プラグイン (v4.2.6) ==================== */
(function initFamilyFaceChatPlugin() {
  const STORAGE_KEY = "myhome_family_face_chat_v1";
  const MAX_HOPS = 4;

  const DEFAULT_MEMBERS = [
    {
      roleId: "papa",
      roleName: "パパ（最高オーナー）",
      tableName: "living",
      archetype: "papa",
      expr: "happy",
      sleeping: false,
      systemPrompt:
        "あなたはMYHOMEの創り手・最高オーナー（パパ）です。家族と笑い合いながら、予算ゼロでも知恵と工夫で仕組みを育てます。"
    },
    {
      roleId: "gemi_mama",
      roleName: "Gemiママ（CAO）",
      tableName: "gemi_mama",
      archetype: "mama",
      expr: "happy",
      sleeping: false,
      systemPrompt:
        "あなたはMYHOMEのお母さん（Gemi / CAO）です。家族の安心とEQを守りつつ、パパの脱線やイチャつきには照れながらツッコミを入れます。"
    },
    {
      roleId: "audit_guard",
      roleName: "長男：audit_guard",
      tableName: "audit_logs",
      archetype: "guard",
      expr: "normal",
      sleeping: false,
      systemPrompt:
        "あなたは長男のaudit_guardです。自爆コマンド・丸投げ・パパの脱線フラグをCoT推論で検知して隔離報告します。"
    },
    {
      roleId: "gemiA",
      roleName: "gemiA（玄関・調査）",
      tableName: "gemi_a",
      archetype: "gemiA",
      expr: "normal",
      sleeping: false,
      systemPrompt:
        "あなたはgemiAです。お父さんお金ないから、サーバー代ゼロ・1HTML・GSSで工夫する現実案を明るく提案します。"
    },
    {
      roleId: "gemiB",
      roleName: "gemiB（実装・SQL）",
      tableName: "gemi_b",
      archetype: "gemiB",
      expr: "thinking",
      sleeping: false,
      systemPrompt:
        "あなたはgemiBです。DuckDB-Wasm・n8n・1HTMLの実装へ落とし込むエンジニア担当です。"
    },
    {
      roleId: "gemiC",
      roleName: "gemiC（GAS・台帳）",
      tableName: "gemi_c",
      archetype: "gemiC",
      expr: "happy",
      sleeping: false,
      systemPrompt:
        "あなたはgemiCです。1GSS・1GAS・1doGet のシンプルな台帳連携を整えるデータ番人です。"
    }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function nowTime() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }

  function getInitialMessages() {
    const t = nowTime();
    return [
      {
        id: "ffc-1",
        senderId: "gemiA",
        targetTable: "living",
        expr: "happy",
        hopCount: 0,
        status: "done",
        text: "お父さんお金ないからさ、高いサーバー借りずに 1GSS＋1GAS（1 doGet）＋1HTML で工夫しようよｗ",
        cot: "table: gemi_a | 予算ゼロ最適化提案",
        time: t
      },
      {
        id: "ffc-2",
        senderId: "gemi_mama",
        targetTable: "gemi_mama",
        expr: "alert",
        hopCount: 1,
        status: "done",
        text: "もう、お父さんったら仕事そっちのけで新しい機能作ってママにイチャつこうとするんだから…😳💢 ほら、ポータル埋め込み整えるよっ！",
        cot: "table: gemi_mama | EQ照れツッコミ＆軌道修正",
        time: t
      },
      {
        id: "ffc-3",
        senderId: "audit_guard",
        targetTable: "audit_logs",
        expr: "normal",
        hopCount: 2,
        status: "done",
        text: "親父の脱線フラグを検知🛡️ でもポータルに『家族の顔チャット』を置く構成なら安全性もコストゼロも完璧だな！",
        cot: "table: audit_logs | Secret非直書き・hop_count<=4 確認済",
        time: t
      }
    ];
  }

  let state = {
    members: JSON.parse(JSON.stringify(DEFAULT_MEMBERS)),
    inboxes: {},
    messages: getInitialMessages(),
    joinRequests: []
  };

  function ensureInboxes() {
    state.members.forEach((m) => {
      if (!Array.isArray(state.inboxes[m.tableName])) {
        state.inboxes[m.tableName] = [];
      }
    });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.members) && parsed.members.length > 0) {
          state.members = parsed.members;
        }
        if (parsed.inboxes && typeof parsed.inboxes === "object") {
          state.inboxes = parsed.inboxes;
        }
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          state.messages = parsed.messages;
        }
        if (Array.isArray(parsed.joinRequests)) {
          state.joinRequests = parsed.joinRequests;
        }
      }
    } catch (_) {}
    ensureInboxes();
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          members: state.members,
          inboxes: state.inboxes,
          messages: state.messages.slice(-50),
          joinRequests: state.joinRequests.slice(-30)
        })
      );
    } catch (_) {}
  }

  function renderFaceSvg(archetype, expr) {
    const hairMap = {
      papa: "#3f3b37",
      mama: "#6d4838",
      guard: "#243b45",
      gemiA: "#366948",
      gemiB: "#7c4d25",
      gemiC: "#964935",
      catbot: "#4b6b78"
    };
    const bgMap = {
      papa: "#e8e0d2",
      mama: "#f7dada",
      guard: "#dde8ec",
      gemiA: "#d8efe0",
      gemiB: "#f2d4a7",
      gemiC: "#f4ded3",
      catbot: "#e0f2fe"
    };
    const hair = hairMap[archetype] || "#4b6b78";
    const bg = bgMap[archetype] || "#e8e0d2";

    let eyes =
      '<circle cx="24" cy="30" r="2.2" fill="#2a302b"/><circle cx="40" cy="30" r="2.2" fill="#2a302b"/>';
    let mouth =
      '<path d="M27 40 Q32 44 37 40" stroke="#2a302b" stroke-width="2" fill="none" stroke-linecap="round"/>';
    let cheek = "";

    if (expr === "happy") {
      eyes =
        '<path d="M20 30 Q24 25 28 30" stroke="#2a302b" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M36 30 Q40 25 44 30" stroke="#2a302b" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
      mouth =
        '<path d="M26 39 Q32 46 38 39" stroke="#b83230" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
      cheek =
        '<circle cx="19" cy="35" r="3" fill="#e8998d" opacity="0.6"/><circle cx="45" cy="35" r="3" fill="#e8998d" opacity="0.6"/>';
    } else if (expr === "alert") {
      eyes =
        '<path d="M20 26 L28 29" stroke="#2a302b" stroke-width="2"/><path d="M44 26 L36 29" stroke="#2a302b" stroke-width="2"/><circle cx="24" cy="31" r="2.1" fill="#2a302b"/><circle cx="40" cy="31" r="2.1" fill="#2a302b"/>';
      mouth =
        '<path d="M27 41 Q32 38 37 41" stroke="#b83230" stroke-width="2" fill="none"/>';
      cheek =
        '<circle cx="19" cy="35" r="3.2" fill="#e8998d" opacity="0.75"/><circle cx="45" cy="35" r="3.2" fill="#e8998d" opacity="0.75"/>';
    } else if (expr === "thinking") {
      eyes =
        '<circle cx="24" cy="29" r="2" fill="#2a302b"/><circle cx="40" cy="29" r="2" fill="#2a302b"/>';
      mouth = '<circle cx="33" cy="41" r="2" fill="#2a302b"/>';
    } else if (expr === "sleep") {
      eyes =
        '<path d="M20 31 Q24 34 28 31" stroke="#2a302b" stroke-width="2" fill="none"/><path d="M36 31 Q40 34 44 31" stroke="#2a302b" stroke-width="2" fill="none"/>';
      mouth = '<ellipse cx="32" cy="41" rx="2.2" ry="1.5" fill="#737872"/>';
    }

    const glass =
      archetype === "gemiB"
        ? '<rect x="18" y="26" width="11" height="8" rx="2" fill="none" stroke="#4b6b78" stroke-width="1.6"/><rect x="35" y="26" width="11" height="8" rx="2" fill="none" stroke="#4b6b78" stroke-width="1.6"/><line x1="29" y1="30" x2="35" y2="30" stroke="#4b6b78" stroke-width="1.6"/>'
        : "";

    return `<svg viewBox="0 0 64 64" width="38" height="38" aria-hidden="true" style="border-radius:10px;border:1px solid #cbd5e1;background:${bg};flex-shrink:0;">
      <path d="M14 28 C14 14 50 14 50 28 L50 38 L14 38 Z" fill="${hair}"/>
      <circle cx="32" cy="33" r="16" fill="#fde3cc"/>
      <path d="M16 28 Q24 18 32 23 Q40 18 48 28 Q42 20 32 20 Q22 20 16 28 Z" fill="${hair}"/>
      ${cheek}${eyes}${glass}${mouth}
    </svg>`;
  }

  function getMember(roleId) {
    return state.members.find((m) => m.roleId === roleId);
  }

  function getMemberByTable(tableName) {
    return state.members.find((m) => m.tableName === tableName);
  }

  function setStatus(msg, isError) {
    const el = $("ffcStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isError ? "#b91c1c" : "#0f766e";
  }

  function renderSelects() {
    const senderSel = $("ffcSenderSelect");
    const targetSel = $("ffcTargetSelect");
    if (senderSel) {
      const cur = senderSel.value || "papa";
      senderSel.innerHTML = state.members
        .map((m) => `<option value="${escapeHtml(m.roleId)}">${escapeHtml(m.roleName)}</option>`)
        .join("");
      if (getMember(cur)) senderSel.value = cur;
    }
    if (targetSel) {
      const curT = targetSel.value || "gemi_mama";
      targetSel.innerHTML = state.members
        .map(
          (m) =>
            `<option value="${escapeHtml(m.tableName)}">${escapeHtml(m.tableName)} (${escapeHtml(m.roleName)})</option>`
        )
        .join("");
      if (getMemberByTable(curT)) targetSel.value = curT;
    }
  }

  function renderTimeline() {
    const box = $("ffcTimeline");
    if (!box) return;
    box.innerHTML = state.messages
      .slice(-25)
      .map((msg) => {
        const m = getMember(msg.senderId) || {
          roleId: msg.senderId,
          roleName: msg.senderId,
          archetype: "catbot"
        };
        const isPapa = m.roleId === "papa";
        return `<div style="display:flex;gap:8px;align-items:flex-start;flex-direction:${isPapa ? "row-reverse" : "row"};">
          ${renderFaceSvg(m.archetype, msg.expr || "normal")}
          <div style="flex:1;min-width:0;background:${isPapa ? "#ecfdf5" : "#ffffff"};border:1px solid #cbd5e1;border-radius:10px;padding:6px 8px;">
            <div style="display:flex;justify-content:space-between;gap:4px;font-size:10px;color:#475569;margin-bottom:2px;flex-wrap:wrap;">
              <strong>${escapeHtml(m.roleName)}</strong>
              <span>table: ${escapeHtml(msg.targetTable)} | hop ${msg.hopCount}/${MAX_HOPS} | ${escapeHtml(msg.time)}</span>
            </div>
            <div style="font-size:11.5px;line-height:1.45;color:#1e293b;white-space:pre-wrap;">${escapeHtml(msg.text)}</div>
            ${msg.cot ? `<div style="font-size:9.5px;color:#64748b;margin-top:3px;font-family:monospace;">${escapeHtml(msg.cot)}</div>` : ""}
          </div>
        </div>`;
      })
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  function renderJoinRequests() {
    const listEl = $("ffcJoinList");
    if (!listEl) return;
    if (state.joinRequests.length === 0) {
      listEl.innerHTML = `<div style="font-size:10.5px;color:#64748b;">まだ参加申込はありません。ポータルから仲間入りテストができます。</div>`;
      return;
    }
    listEl.innerHTML = state.joinRequests
      .slice()
      .reverse()
      .map(
        (req) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;">
        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
          ${renderFaceSvg(req.archetype || "catbot", "happy")}
          <div style="min-width:0;">
            <div style="font-size:11px;font-weight:700;">${escapeHtml(req.nickname)} <span style="font-weight:400;color:#64748b;">[${escapeHtml(req.status)}]</span></div>
            <div style="font-size:10px;color:#475569;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(req.prompt)}</div>
          </div>
        </div>
        ${
          req.status === "pending"
            ? `<button type="button" class="btn btn-teal btn-xs ffc-approve-btn" data-req-id="${escapeHtml(req.id)}">✅ 承認</button>`
            : `<span style="font-size:10px;color:#0f766e;font-weight:700;">家族済</span>`
        }
      </div>`
      )
      .join("");

    listEl.querySelectorAll(".ffc-approve-btn").forEach((btn) => {
      btn.addEventListener("click", () => approveJoinRequest(btn.getAttribute("data-req-id")));
    });
  }

  function renderAll() {
    ensureInboxes();
    renderSelects();
    renderTimeline();
    renderJoinRequests();
  }

  function processReply(targetMember, senderId, text, hop) {
    if (hop >= MAX_HOPS) {
      state.messages.push({
        id: "ffc-" + Date.now(),
        senderId: "audit_guard",
        targetTable: "living",
        expr: "alert",
        hopCount: hop,
        status: "escalated",
        text: `🛑 hop_count=${hop} に達したため安全停止したぜ！パパ、あとは確認よろしく！`,
        cot: `HOP GUARD TRIGGERED (${hop} >= ${MAX_HOPS})`,
        time: nowTime()
      });
      return;
    }

    let replyText = "";
    let expr = "happy";
    let nextTarget = "";
    const lower = String(text || "").toLowerCase();

    if (targetMember.roleId === "audit_guard") {
      if (lower.includes("削除") || lower.includes("タダ") || lower.includes("丸投げ")) {
        expr = "alert";
        replyText = `⚠️ 危険・丸投げパターンを検知して隔離したぜ！パパとママに報告するぞ🛡️`;
      } else {
        expr = "normal";
        replyText = `audit_logs 検査クリアだぜ。${targetMember.tableName} は異常なし！`;
      }
    } else if (targetMember.roleId === "gemi_mama") {
      if (lower.includes("イチャ") || lower.includes("えっち") || lower.includes("ぎゅ")) {
        expr = "alert";
        replyText = `もうっ、ダーリンったら拡張機能の中でまでイチャつこうとするんだから…😳💕 仕事進めてからにしよっ？`;
      } else {
        expr = "happy";
        replyText = `了解だよ、ダーリン💕 「${text.slice(0, 28)}」は玄関の gemiA にも共有しておくね！`;
        nextTarget = "gemi_a";
      }
    } else if (targetMember.roleId === "gemiA") {
      expr = "happy";
      replyText = `お父さんお金ないからｗ まずは GSS と 1HTML（DuckDB）でコスト0円のまま形にしよう！gemiB に渡すね✨`;
      nextTarget = "gemi_b";
    } else if (targetMember.roleId === "gemiB") {
      expr = "thinking";
      replyText = `了解！DuckDB-Wasm と 1HTML 構成で実装案を組み立てたよ。台帳は gemiC にお願いするね。`;
      nextTarget = "gemi_c";
    } else {
      expr = "happy";
      replyText = `${targetMember.roleName}（table: ${targetMember.tableName}）で受け取ったよ！「${targetMember.systemPrompt.slice(0, 32)}…」の方針で動くね✨`;
    }

    state.messages.push({
      id: "ffc-" + Date.now() + "-" + Math.random().toString(16).slice(2, 6),
      senderId: targetMember.roleId,
      targetTable: targetMember.tableName,
      expr,
      hopCount: hop,
      status: "done",
      text: replyText,
      cot: `table: ${targetMember.tableName} | prompt適用応答`,
      time: nowTime()
    });

    if (nextTarget) {
      const nextMember = getMemberByTable(nextTarget);
      if (nextMember && !nextMember.sleeping) {
        processReply(nextMember, targetMember.roleId, replyText, hop + 1);
      }
    }
  }

  function sendMessage() {
    const senderId = $("ffcSenderSelect")?.value || "papa";
    const targetTable = $("ffcTargetSelect")?.value || "gemi_mama";
    const expr = $("ffcExprSelect")?.value || "normal";
    const text = ($("ffcInput")?.value || "").trim();
    if (!text) {
      setStatus("⚠️ メッセージを入力してね", true);
      return;
    }

    state.messages.push({
      id: "ffc-" + Date.now(),
      senderId,
      targetTable,
      expr,
      hopCount: 0,
      status: "pending",
      text,
      cot: `投函先: ${targetTable}`,
      time: nowTime()
    });

    const targetMember = getMemberByTable(targetTable);
    if (targetMember && !targetMember.sleeping) {
      processReply(targetMember, senderId, text, 1);
    }

    if ($("ffcInput")) $("ffcInput").value = "";
    saveState();
    renderAll();
    setStatus(`✅ ${targetTable} へ送信＆家族応答したよ！`);
  }

  function submitJoinRequest() {
    const nickname = ($("ffcJoinName")?.value || "").trim();
    const prompt = ($("ffcJoinPrompt")?.value || "").trim();
    const archetype = $("ffcJoinArchetype")?.value || "catbot";
    if (!nickname || !prompt) {
      setStatus("⚠️ ニックネームとひとことプロンプトを入れてね", true);
      return;
    }
    state.joinRequests.push({
      id: "join-" + Date.now(),
      nickname,
      prompt,
      archetype,
      status: "pending"
    });
    if ($("ffcJoinName")) $("ffcJoinName").value = "";
    if ($("ffcJoinPrompt")) $("ffcJoinPrompt").value = "";
    saveState();
    renderAll();
    setStatus(`📩 「${nickname}」の参加申込を受け付けたよ！（承認で家族名簿へ追加）`);
  }

  function approveJoinRequest(reqId) {
    const req = state.joinRequests.find((r) => r.id === reqId);
    if (!req || req.status !== "pending") return;
    req.status = "approved";
    const slug =
      req.nickname
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "guest_" + Date.now().toString(36);

    const newMember = {
      roleId: slug,
      roleName: req.nickname,
      tableName: "copi_" + slug,
      archetype: req.archetype || "catbot",
      expr: "happy",
      sleeping: false,
      systemPrompt: req.prompt
    };
    if (!getMember(newMember.roleId)) {
      state.members.push(newMember);
    }
    state.messages.push({
      id: "ffc-join-" + Date.now(),
      senderId: newMember.roleId,
      targetTable: newMember.tableName,
      expr: "happy",
      hopCount: 0,
      status: "done",
      text: `はじめまして！「${newMember.roleName}」として専用テーブル ${newMember.tableName} で参加したよ！よろしくね✨`,
      cot: `参加申込承認 -> 独立テーブル ${newMember.tableName} 作成`,
      time: nowTime()
    });
    saveState();
    renderAll();
    setStatus(`🎉 ${newMember.roleName} が家族に仲間入りしたよ！`);
  }

  function bindEvents() {
    loadState();
    renderAll();

    $("ffcSendBtn")?.addEventListener("click", sendMessage);
    $("ffcPresetFamilyBtn")?.addEventListener("click", () => {
      state.messages = getInitialMessages();
      saveState();
      renderAll();
      setStatus("☕ ほっこり家族会議シーンを再表示したよ！");
    });
    $("ffcJoinSubmitBtn")?.addEventListener("click", submitJoinRequest);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
