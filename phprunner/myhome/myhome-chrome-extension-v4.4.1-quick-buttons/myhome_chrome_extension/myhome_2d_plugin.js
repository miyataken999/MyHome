/* ==================== 🏠 MYHOME 2D お家マップ ＆ 家族連動プラグイン (v4.0.60) ==================== */
(function initMyhome2dPlugin() {
  const WORLD_W = 800;
  const WORLD_H = 500;
  const POS_STORAGE_KEY = "myhome_2d_player_pos_v1";

  // 部屋（ゾーン）の定義
  const ZONES = [
    {
      id: "living",
      title: "🛋️ リビング（こたつ）",
      subtitle: "パパ＆Gemiママ・団らん",
      x: 16, y: 16, w: 376, h: 224,
      floor: "#fef3c7",
      border: "#f59e0b",
      accent: "#d97706",
      tab: "chat"
    },
    {
      id: "study",
      title: "📚 書斎（DuckDB / SQL）",
      subtitle: "データ分析・記憶アーカイブ",
      x: 408, y: 16, w: 376, h: 224,
      floor: "#e0f2fe",
      border: "#0ea5e9",
      accent: "#0284c7",
      tab: "sql"
    },
    {
      id: "kitchen",
      title: "⚡ 台所・作業室（GAS / IDE）",
      subtitle: "GAS・ローカル・Drive開発",
      x: 16, y: 256, w: 376, h: 228,
      floor: "#dcfce7",
      border: "#10b981",
      accent: "#059669",
      tab: "localide"
    },
    {
      id: "kids",
      title: "🚪 子ども部屋＆仲間デスク",
      subtitle: "自律エージェントたちの部屋",
      x: 408, y: 256, w: 376, h: 228,
      floor: "#f3e8ff",
      border: "#a855f7",
      accent: "#7e22ce",
      tab: "config"
    }
  ];

  // インタラクティブ家具・設備（クリックで移動＆アクション）
  const OBJECTS = [
    {
      id: "kotatsu",
      label: "🍊 こたつ",
      desc: "みんなの作戦会議＆チャットへ",
      x: 190, y: 132, w: 96, h: 66,
      targetTab: "chat",
      icon: "🍊"
    },
    {
      id: "story_shelf",
      label: "📖 ストーリー本棚",
      desc: "みんなのストーリー・物語を開く",
      x: 34, y: 66, w: 102, h: 46,
      targetTab: "story",
      icon: "📖"
    },
    {
      id: "bookshelf",
      label: "🗄️ DuckDB書庫",
      desc: "SQLタブを開いてデータ検索・集計",
      x: 684, y: 66, w: 78, h: 48,
      targetTab: "sql",
      icon: "⚡"
    },
    {
      id: "gas_bench",
      label: "🛠️ GAS/IDE机",
      desc: "ローカル / Drive / GAS IDE を開く",
      x: 78, y: 396, w: 112, h: 52,
      targetTab: "localide",
      icon: "📁"
    },
    {
      id: "flow_board",
      label: "🧭 BPMSボード",
      desc: "業務フロー＆BPMNを確認する",
      x: 266, y: 396, w: 96, h: 52,
      targetTab: "flow",
      icon: "🧭"
    },
    {
      id: "work_desk",
      label: "💼 仕事デスク",
      desc: "仕事タブを開いて応募・進捗・ごはん管理",
      x: 152, y: 308, w: 118, h: 48,
      targetTab: "jobs",
      icon: "💼"
    }
  ];

  // 家族メンバーごとの固定・自動配置スロット
  const FIXED_MEMBER_SPOTS = {
    papa: { x: 136, y: 136, color: "#2563eb", emoji: "🧑", zone: "living" },
    gemi_mama: { x: 248, y: 136, color: "#ec4899", emoji: "🌸", zone: "living" },
    gemio: { x: 470, y: 332, color: "#0d9488", emoji: "⚡", zone: "kids" },
    gemi_a: { x: 586, y: 332, color: "#0284c7", emoji: "🦆", zone: "study" },
    colab_python: { x: 702, y: 332, color: "#ca8a04", emoji: "🐍", zone: "kids" },
    google_workflow: { x: 470, y: 422, color: "#7c3aed", emoji: "🔄", zone: "kids" },
    google_ai_studio: { x: 586, y: 422, color: "#4f46e5", emoji: "🧠", zone: "study" }
  };

  const EXTRA_SPOTS = [
    { x: 702, y: 422 },
    { x: 486, y: 130 },
    { x: 600, y: 130 },
    { x: 320, y: 120 },
    { x: 130, y: 330 },
    { x: 250, y: 330 }
  ];

  const EXTRA_COLORS = ["#f97316", "#14b8a6", "#e11d48", "#8b5cf6", "#059669", "#0ea5e9"];
  const EXTRA_EMOJIS = ["🤖", "✨", "🚀", "💡", "🛠️", "🌟"];

  let player = { x: 136, y: 175, targetX: 136, targetY: 175, facing: 1, moving: false };
  let actors = []; // [{ member, x, y, color, emoji, shortName }]
  let selectedMemberId = "gemi_mama";
  let pendingAction = null; // 到着後に開くアクションなど
  let animTick = 0;
  let rafId = null;
  let keysDown = new Set();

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

  function loadPlayerPos() {
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.x === "number" && typeof parsed.y === "number") {
          player.x = player.targetX = Math.max(30, Math.min(WORLD_W - 30, parsed.x));
          player.y = player.targetY = Math.max(30, Math.min(WORLD_H - 30, parsed.y));
        }
      }
    } catch (_) {}
  }

  function savePlayerPos() {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify({ x: Math.round(player.x), y: Math.round(player.y) }));
    } catch (_) {}
  }

  function getFamilyMembersSafe() {
    if (window.myhomeFamilyPlugin && typeof window.myhomeFamilyPlugin.getMembers === "function") {
      const list = window.myhomeFamilyPlugin.getMembers();
      if (Array.isArray(list) && list.length > 0) return list;
    }
    return [
      { family_id: "papa", name: "パパ (ダーリン)", role: "司令塔・最終承認", capabilities: "方針決定", channel_type: "human", target_ref: "darlin" },
      { family_id: "gemi_mama", name: "Gemiママ (編集長・GChat)", role: "全体の統括・相談相手", capabilities: "業務相談・確認", channel_type: "gchat", target_ref: "AAAAzcV4QOo" },
      { family_id: "gemio", name: "ジェミオ (長男 / Supabase連携)", role: "GAS・母艦IDE・SQL", capabilities: "GAS・SQL実装", channel_type: "supabase_bus", target_ref: "gemio" }
    ];
  }

  function rebuildActors() {
    const members = getFamilyMembersSafe();
    let extraIdx = 0;
    actors = members.map((m, idx) => {
      const fid = String(m.family_id || `fam_${idx}`);
      const fixed = FIXED_MEMBER_SPOTS[fid];
      let spot;
      let color;
      let emoji;
      if (fixed) {
        spot = { x: fixed.x, y: fixed.y };
        color = fixed.color;
        emoji = fixed.emoji;
      } else {
        const slot = EXTRA_SPOTS[extraIdx % EXTRA_SPOTS.length];
        const ringOffset = Math.floor(extraIdx / EXTRA_SPOTS.length) * 26;
        spot = { x: Math.min(WORLD_W - 44, slot.x + ringOffset), y: Math.min(WORLD_H - 44, slot.y) };
        color = EXTRA_COLORS[extraIdx % EXTRA_COLORS.length];
        emoji = EXTRA_EMOJIS[extraIdx % EXTRA_EMOJIS.length];
        extraIdx++;
      }
      const rawName = String(m.name || fid);
      const shortName = rawName.split(/[\s(（]/)[0].slice(0, 10);
      return { member: m, x: spot.x, y: spot.y, color, emoji, shortName };
    });

    if (!actors.some((a) => a.member.family_id === selectedMemberId) && actors[0]) {
      selectedMemberId = actors[0].member.family_id;
    }
    renderMemberQuickChips();
    renderObjectQuickChips();
    renderSelectedMemberCard();
  }

  function walkToObjectAndOpen(obj) {
    if (!obj) return;
    player.targetX = obj.x + obj.w / 2;
    player.targetY = obj.y + obj.h + 24;
    set2dStatus(`🚶 ${obj.label} へ移動中...（到着で ${obj.desc}）`);
    pendingAction = () => {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab(obj.targetTab);
      }
    };
  }

  function renderObjectQuickChips() {
    const wrap = $("myhome2dObjectChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    const jobsSummary = (window.myhomeJobsPlugin && typeof window.myhomeJobsPlugin.getSummary === "function")
      ? window.myhomeJobsPlugin.getSummary()
      : null;

    OBJECTS.forEach((obj) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-xs btn-sub";
      btn.style.fontSize = "10.5px";
      btn.style.padding = "2px 7px";
      btn.style.borderColor = obj.id === "work_desk" ? "#f59e0b" : "#cbd5e1";
      btn.style.background = obj.id === "work_desk" ? "#fffbeb" : "";
      let badge = "";
      if (obj.id === "work_desk" && jobsSummary) {
        if (jobsSummary.won > 0) badge = ` (🎉${jobsSummary.won})`;
        else if (jobsSummary.active > 0) badge = ` (🔥${jobsSummary.active})`;
        else if (jobsSummary.total > 0) badge = ` (${jobsSummary.total}件)`;
      }
      btn.textContent = `${obj.label}${badge}`;
      btn.title = `歩いて移動 → ${obj.desc}`;
      btn.addEventListener("click", () => {
        walkToObjectAndOpen(obj);
      });
      wrap.appendChild(btn);
    });
  }

  function renderMemberQuickChips() {
    const wrap = $("myhome2dQuickChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    actors.forEach((a) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSel = a.member.family_id === selectedMemberId;
      btn.className = `btn btn-xs ${isSel ? "btn-primary" : "btn-sub"}`;
      btn.style.fontSize = "10.5px";
      btn.style.padding = "2px 7px";
      btn.textContent = `${a.emoji} ${a.shortName}`;
      btn.title = `${a.member.name} のところへ移動`;
      btn.addEventListener("click", () => {
        selectAndWalkToActor(a);
      });
      wrap.appendChild(btn);
    });
  }

  function selectAndWalkToActor(actor) {
    selectedMemberId = actor.member.family_id;
    player.targetX = Math.max(32, Math.min(WORLD_W - 32, actor.x));
    player.targetY = Math.max(32, Math.min(WORLD_H - 32, actor.y + 34));
    pendingAction = null;
    renderMemberQuickChips();
    renderSelectedMemberCard();
    set2dStatus(`🚶 ${actor.member.name} のところへ向かっています...`);
  }

  const TAB_LABELS = {
    chat: "💬 チャット",
    myhome2d: "🏠 2Dお家",
    story: "💕 ストーリー",
    rpa: "🎬 RPA",
    sql: "⚡ SQL (DuckDB)",
    jobs: "💼 仕事",
    appsheet: "📱 AppSheet",
    flow: "🧭 フロー",
    sites: "🌐 サイト",
    localide: "📁 ローカル/Drive IDE",
    hub: "🧩 母艦",
    image: "🖼️ 画像",
    preview: "📺 プレビュー",
    console: "🖥️ コンソール",
    config: "⚙️ 設定"
  };

  function openMemberStoryModal(actor) {
    const m = actor.member;
    const title = m.story_title || `${actor.shortName} のストーリー`;
    const summary = m.story_summary || m.role || "まだ詳しいストーリーは設定されていません。設定タブの家族名簿からいつでも書き足せるよ！";
    const tabLabel = TAB_LABELS[m.assigned_tab] || m.assigned_tab || "未設定";
    if (typeof openMyhomeModal === "function") {
      openMyhomeModal({
        title: `📖 ${title}`,
        bodyHtml: `
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px; padding:8px 10px; background:#fffbeb; border:1px solid #fde68a; border-radius:8px;">
            <div style="width:38px; height:38px; border-radius:50%; background:${escapeHtml(actor.color)}; color:#fff; display:flex; align-items:center; justify-content:center; font-size:20px;">${actor.emoji}</div>
            <div>
              <div style="font-weight:700; font-size:13px; color:#1e293b;">${escapeHtml(m.name)}</div>
              <div style="font-size:11px; color:#64748b;">担当画面: ${escapeHtml(tabLabel)}${m.rpa_target ? ` / 🎬 ${escapeHtml(m.rpa_target)}` : ""}</div>
            </div>
          </div>
          <p style="font-size:12.5px; line-height:1.65; color:#334155; background:#f8fafc; padding:10px 12px; border-radius:8px; border:1px solid #e2e8f0; margin:0 0 8px;">${escapeHtml(summary)}</p>
          ${m.capabilities ? `<div style="font-size:11px; color:#475569;">✨ できること: ${escapeHtml(m.capabilities)}</div>` : ""}
        `,
        confirmText: "💕 ストーリー画面へ行く",
        onConfirm: () => {
          if (window.myhomeStoryPlugin && typeof window.myhomeStoryPlugin.selectStory === "function" && m.story_title) {
            window.myhomeStoryPlugin.selectStory(m.story_title);
          }
          if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
            window.myhomePanelApi.switchTab("story");
          }
        }
      });
    } else if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
      window.myhomePanelApi.switchTab("story");
    }
  }

  function jumpToMemberWorkspace(actor) {
    const m = actor.member;
    const tab = m.assigned_tab || (m.rpa_target ? "rpa" : "");
    if (!tab) {
      set2dStatus(`ℹ️ ${actor.shortName} には担当画面がまだ未設定です（⚙️ 設定タブの家族名簿で選べるよ）`, false);
      return;
    }
    if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
      window.myhomePanelApi.switchTab(tab);
      set2dStatus(`🚪 ${actor.shortName} の担当画面「${TAB_LABELS[tab] || tab}」を開いたよ！`, true);
    }
    if (m.rpa_target) {
      setTimeout(() => {
        const tblSel = $("rpaMapTableSelect");
        if (tblSel && Array.from(tblSel.options).some((o) => o.value === m.rpa_target)) {
          tblSel.value = m.rpa_target;
          tblSel.dispatchEvent(new Event("change"));
        }
      }, 120);
    }
  }

  function runMemberRpaAction(actor) {
    const m = actor.member;
    const rpaApi = window.myhomeRpaApi;
    if (!rpaApi) {
      set2dStatus("⚠️ RPAエンジンがまだ準備できていません。", false);
      return;
    }
    const rpaStateObj = typeof rpaApi.getState === "function" ? rpaApi.getState() : null;
    const savedRecipes = (rpaStateObj && Array.isArray(rpaStateObj.savedRecipes)) ? rpaStateObj.savedRecipes : [];
    const targetName = String(m.rpa_target || "").trim();

    // 1. 保存済みレシピに一致するものがあるか
    const matchedRecipe = targetName
      ? savedRecipes.find((r) => r && (r.id === targetName || r.name === targetName || String(r.name || "").includes(targetName)))
      : null;

    // 2. ローカルDuckDBテーブルに一致するものがあるか
    const tables = (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.listTables === "function")
      ? (window.myhomeCsvPlugin.listTables() || [])
      : [];
    const matchedTable = targetName
      ? tables.find((t) => t && t.name === targetName)
      : null;

    if (matchedRecipe) {
      if (typeof openMyhomeModal === "function") {
        openMyhomeModal({
          title: `🎬 ${actor.shortName} のRPAを実行`,
          bodyHtml: `
            <p style="margin-top:0; font-size:12px;">レシピ <strong>「${escapeHtml(matchedRecipe.name)}」</strong>（${(matchedRecipe.steps || []).length}ステップ）をセットして実行します。</p>
            <label style="display:flex; align-items:center; gap:6px; font-size:11.5px; cursor:pointer;">
              <input type="checkbox" id="myhome2dRpaPracticeCheck" checked />
              <span>🧪 まずは練習モード（ハイライト確認のみ）で実行する</span>
            </label>
          `,
          confirmText: "▶️ 実行する",
          onConfirm: () => {
            const practice = Boolean($("myhome2dRpaPracticeCheck")?.checked);
            rpaApi.setFlow({ name: matchedRecipe.name, steps: matchedRecipe.steps, id: matchedRecipe.id });
            if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
              window.myhomePanelApi.switchTab("rpa");
            }
            setTimeout(() => rpaApi.runAllRpaSteps(practice), 120);
          }
        });
      }
      return;
    }

    if (matchedTable) {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("rpa");
      }
      setTimeout(() => {
        const tblSel = $("rpaMapTableSelect");
        if (tblSel) {
          tblSel.value = matchedTable.name;
          tblSel.dispatchEvent(new Event("change"));
        }
        set2dStatus(`🗺️ ${actor.shortName} の担当テーブル「${matchedTable.name}」をRPAタブにセットしたよ！`, true);
      }, 100);
      return;
    }

    // 3. まだ指定がない場合：保存済みレシピや現在の手順から選ぶか、RPAタブを開く
    const currentSteps = (rpaStateObj && Array.isArray(rpaStateObj.steps)) ? rpaStateObj.steps : [];
    if (typeof openMyhomeModal === "function" && (currentSteps.length > 0 || savedRecipes.length > 0)) {
      const optionsHtml = [
        ...(currentSteps.length > 0 ? [`<option value="__current__">🎬 現在のRPA手順 (${currentSteps.length}ステップ)</option>`] : []),
        ...savedRecipes.map((r) => `<option value="${escapeHtml(r.id)}">💾 ${escapeHtml(r.name)} (${(r.steps || []).length}手)</option>`)
      ].join("");
      openMyhomeModal({
        title: `🎬 ${actor.shortName} でRPAを実行`,
        bodyHtml: `
          <p style="margin:0 0 6px; font-size:11.5px;">実行したいRPAレシピを選んでね（家族名簿の「担当RPA」に設定すると次回から一発で呼べるよ）。</p>
          <select id="myhome2dRpaPickSel" style="width:100%; font-size:11.5px; padding:5px; border-radius:6px; border:1px solid #cbd5e1; margin-bottom:8px;">
            ${optionsHtml}
          </select>
          <label style="display:flex; align-items:center; gap:6px; font-size:11.5px; cursor:pointer;">
            <input type="checkbox" id="myhome2dRpaPracticeCheck" checked />
            <span>🧪 まずは練習モード（ハイライト確認のみ）で実行する</span>
          </label>
        `,
        confirmText: "▶️ 実行する",
        onConfirm: () => {
          const pickId = $("myhome2dRpaPickSel")?.value || "";
          const practice = Boolean($("myhome2dRpaPracticeCheck")?.checked);
          if (pickId !== "__current__") {
            const rec = savedRecipes.find((r) => r.id === pickId);
            if (rec) rpaApi.setFlow({ name: rec.name, steps: rec.steps, id: rec.id });
          }
          if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
            window.myhomePanelApi.switchTab("rpa");
          }
          setTimeout(() => rpaApi.runAllRpaSteps(practice), 120);
        }
      });
    } else {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("rpa");
      }
      set2dStatus(`🎬 RPAタブを開いたよ！レシピを作ると ${actor.shortName} からも実行できるよ。`, true);
    }
  }

  function renderSelectedMemberCard() {
    const card = $("myhome2dSelectedCard");
    if (!card) return;
    const actor = actors.find((a) => a.member.family_id === selectedMemberId) || actors[0];
    if (!actor) {
      card.innerHTML = `<div style="font-size:11px; color:#64748b;">家族メンバーが見つかりません。</div>`;
      return;
    }
    const m = actor.member;
    const targetUrl = (window.myhomeFamilyPlugin && typeof window.myhomeFamilyPlugin.resolveMemberUrl === "function")
      ? window.myhomeFamilyPlugin.resolveMemberUrl(m)
      : (m.url || "");
    const chLabelMap = {
      human: "🧑 人間（司令塔）",
      gchat: "💬 Google Chat",
      supabase_bus: "⚡ Supabaseバス",
      supabase_table: "🗄️ Supabaseテーブル",
      gas_run: "🛠️ GAS実行",
      url_handoff: "🌐 URL連携"
    };
    const chBadge = chLabelMap[m.channel_type] || m.channel_type || "連携";
    const tabBadge = m.assigned_tab ? (TAB_LABELS[m.assigned_tab] || m.assigned_tab) : "";
    const storyTitle = m.story_title || "";
    const storySummary = m.story_summary || "";

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:8px;">
          <div style="width:34px; height:34px; border-radius:50%; background:${escapeHtml(actor.color)}; color:#fff; display:flex; align-items:center; justify-content:center; font-size:17px; box-shadow:0 2px 6px rgba(0,0,0,0.18);">
            ${actor.emoji}
          </div>
          <div>
            <div style="font-size:12.5px; font-weight:700; color:#1e293b;">${escapeHtml(m.name)}</div>
            <div style="font-size:10.5px; color:#64748b;">${escapeHtml(m.role || "")}</div>
          </div>
        </div>
        <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
          ${tabBadge ? `<span style="font-size:10px; background:#ecfeff; border:1px solid #67e8f9; border-radius:999px; padding:2px 8px; color:#0e7490; font-weight:700;">🚪 ${escapeHtml(tabBadge)}</span>` : ""}
          ${m.rpa_target ? `<span style="font-size:10px; background:#fef3c7; border:1px solid #fcd34d; border-radius:999px; padding:2px 8px; color:#92400e; font-weight:700;">🎬 ${escapeHtml(m.rpa_target)}</span>` : ""}
          <span style="font-size:10px; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:999px; padding:2px 8px; color:#334155;">${escapeHtml(chBadge)}</span>
        </div>
      </div>
      ${storyTitle ? `
        <div style="font-size:11px; color:#7c2d12; margin-top:6px; background:#fffbeb; padding:5px 8px; border-radius:6px; border:1px solid #fde68a;">
          <div><strong>📖 ${escapeHtml(storyTitle)}</strong></div>
          ${storySummary ? `<div style="color:#78350f; margin-top:2px;">${escapeHtml(storySummary)}</div>` : ""}
        </div>
      ` : ""}
      ${m.capabilities ? `<div style="font-size:11px; color:#475569; margin-top:5px; background:#f8fafc; padding:5px 7px; border-radius:6px; border:1px solid #e2e8f0;">✨ できること: ${escapeHtml(m.capabilities)}</div>` : ""}
      <div style="display:flex; gap:5px; margin-top:7px; flex-wrap:wrap; align-items:center;">
        <button id="myhome2dStoryBtn" type="button" class="btn btn-sub btn-xs" style="border-color:#f59e0b; background:#fffbeb; color:#92400e;">📖 ストーリー</button>
        ${(m.assigned_tab || m.rpa_target) ? `<button id="myhome2dJumpTabBtn" type="button" class="btn btn-teal btn-xs">🚪 担当画面へ</button>` : ""}
        <button id="myhome2dRunRpaBtn" type="button" class="btn btn-primary btn-xs">▶️ RPA実行</button>
        ${targetUrl ? `<button id="myhome2dOpenUrlBtn" type="button" class="btn btn-sub btn-xs">🔗 部屋URL</button>` : ""}
      </div>
      <div style="display:flex; gap:5px; margin-top:6px; flex-wrap:wrap; align-items:center;">
        <input id="myhome2dTalkInput" type="text" placeholder="${escapeHtml(actor.shortName)} に頼みたいこと・メッセージ..." style="flex:1; min-width:160px; font-size:11.5px; padding:5px 8px; border:1px solid #cbd5e1; border-radius:6px;" />
        <button id="myhome2dSendBtn" type="button" class="btn btn-primary btn-xs">💬 送る / 頼む</button>
      </div>
    `;

    const inputEl = $("myhome2dTalkInput");
    const sendBtn = $("myhome2dSendBtn");
    const openBtn = $("myhome2dOpenUrlBtn");
    const storyBtn = $("myhome2dStoryBtn");
    const jumpBtn = $("myhome2dJumpTabBtn");
    const rpaBtn = $("myhome2dRunRpaBtn");

    storyBtn?.addEventListener("click", () => openMemberStoryModal(actor));
    jumpBtn?.addEventListener("click", () => jumpToMemberWorkspace(actor));
    rpaBtn?.addEventListener("click", () => runMemberRpaAction(actor));

    const doSend = async () => {
      const msg = (inputEl ? inputEl.value : "").trim();
      if (!msg) {
        set2dStatus("⚠️ 送りたいメッセージや依頼内容を入力してね！");
        inputEl?.focus();
        return;
      }
      if (m.family_id === "papa") {
        const chatInput = $("chatInput");
        if (chatInput) chatInput.value = msg;
        if (typeof window.myhomePanelApi?.switchTab === "function") {
          window.myhomePanelApi.switchTab("chat");
        }
        set2dStatus("💬 チャット欄へセットしたよ！");
        return;
      }
      if (window.myhomeFamilyPlugin && typeof window.myhomeFamilyPlugin.delegateToFamily === "function") {
        sendBtn.disabled = true;
        set2dStatus(`⏳ ${m.name} へ送信中...`);
        try {
          const res = await window.myhomeFamilyPlugin.delegateToFamily({
            family_id: m.family_id,
            task_title: `2Dお家からの依頼 (${actor.shortName})`,
            task_detail: msg,
            handoff_prompt: msg
          });
          if (res && res.ok) {
            if (inputEl) inputEl.value = "";
            set2dStatus(`✅ ${m.name} へ送信したよ！`, true);
          } else {
            set2dStatus(`ℹ️ ${res?.message || "チャットに案内カードを出したよ"}`, true);
          }
        } catch (err) {
          set2dStatus(`❌ 送信エラー: ${err.message}`, false);
        } finally {
          sendBtn.disabled = false;
        }
      }
    };

    sendBtn?.addEventListener("click", () => doSend());
    inputEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        doSend();
      }
    });
    openBtn?.addEventListener("click", () => {
      if (!targetUrl) return;
      if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
        chrome.tabs.create({ url: targetUrl });
      } else {
        window.open(targetUrl, "_blank");
      }
    });
  }

  function set2dStatus(msg, ok = null) {
    const el = $("myhome2dStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawWorld(ctx) {
    animTick++;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // 外枠・背景（お家の庭/廊下）
    ctx.fillStyle = "#fffbeb";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 廊下の木目ライン
    ctx.strokeStyle = "rgba(180, 140, 90, 0.12)";
    ctx.lineWidth = 1;
    for (let y = 0; y < WORLD_H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }

    // 部屋（ZONES）
    ZONES.forEach((z) => {
      ctx.save();
      roundRectPath(ctx, z.x, z.y, z.w, z.h, 14);
      ctx.fillStyle = z.floor;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = z.border;
      ctx.stroke();

      // 部屋タイル模様
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      for (let gx = z.x + 32; gx < z.x + z.w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, z.y + 34);
        ctx.lineTo(gx, z.y + z.h);
        ctx.stroke();
      }

      // 部屋ヘッダ
      ctx.fillStyle = z.accent;
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(z.title, z.x + 12, z.y + 22);
      ctx.fillStyle = "rgba(30,41,59,0.65)";
      ctx.font = "10.5px sans-serif";
      ctx.fillText(z.subtitle, z.x + 12, z.y + 37);
      ctx.restore();
    });

    // 廊下（十字の通路を繋ぐマット）
    ctx.fillStyle = "#fde68a";
    roundRectPath(ctx, 376, 108, 48, 36, 6);
    ctx.fill();
    roundRectPath(ctx, 376, 352, 48, 36, 6);
    ctx.fill();
    roundRectPath(ctx, 180, 224, 48, 48, 6);
    ctx.fill();
    roundRectPath(ctx, 572, 224, 48, 48, 6);
    ctx.fill();

    // 設備オブジェクト
    OBJECTS.forEach((obj) => {
      ctx.save();
      if (obj.id === "kotatsu") {
        // こたつ布団
        roundRectPath(ctx, obj.x - 10, obj.y - 8, obj.w + 20, obj.h + 16, 14);
        ctx.fillStyle = "#fb923c";
        ctx.fill();
        ctx.strokeStyle = "#c2410c";
        ctx.lineWidth = 2;
        ctx.stroke();
        // こたつ天板
        roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, 8);
        ctx.fillStyle = "#fef3c7";
        ctx.fill();
        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 2;
        ctx.stroke();
        // 湯気アニメ
        const steamOff = Math.sin(animTick * 0.06) * 3;
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.font = "14px sans-serif";
        ctx.fillText("☕", obj.x + 18, obj.y + 38 + steamOff * 0.3);
        ctx.fillText("🍊", obj.x + 56, obj.y + 40);
      } else if (obj.id === "work_desk") {
        // ごはんを守る仕事デスク（木目天板 + PC + おにぎり + 進捗バッジ）
        roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, 8);
        ctx.fillStyle = "#fef9c3";
        ctx.fill();
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.font = "15px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("💻", obj.x + 12, obj.y + 30);
        ctx.fillText("🍙", obj.x + 48, obj.y + 30);
        ctx.fillText("📄", obj.x + 84, obj.y + 30);

        const js = (window.myhomeJobsPlugin && typeof window.myhomeJobsPlugin.getSummary === "function")
          ? window.myhomeJobsPlugin.getSummary()
          : null;
        if (js && (js.total > 0 || js.won > 0)) {
          const badgeTxt = js.won > 0 ? `🎉${js.won}件!` : js.active > 0 ? `🔥${js.active}件` : `${js.total}件`;
          ctx.font = "bold 9.5px sans-serif";
          const bw = ctx.measureText(badgeTxt).width + 10;
          roundRectPath(ctx, obj.x + obj.w - bw + 6, obj.y - 9, bw, 16, 8);
          ctx.fillStyle = js.won > 0 ? "#16a34a" : "#ea580c";
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.fillText(badgeTxt, obj.x + obj.w - bw / 2 + 6, obj.y + 2);
        }
      } else {
        roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = "#1e293b";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(obj.label, obj.x + obj.w / 2, obj.y + obj.h + 14);
      ctx.restore();
    });

    // 家族アバターを描画
    actors.forEach((a, i) => {
      const isSelected = a.member.family_id === selectedMemberId;
      const bob = Math.sin(animTick * 0.07 + i * 1.1) * 2.2;
      const drawY = a.y + bob;

      ctx.save();
      // 影
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 18, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 選択中の光輪
      if (isSelected) {
        const pulse = 22 + Math.sin(animTick * 0.12) * 3;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(a.x, drawY, pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // キャラ本体
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, drawY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      // 絵文字アイコン
      ctx.font = "17px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(a.emoji, a.x, drawY + 1);

      // 名前ラベル
      ctx.font = "bold 10.5px sans-serif";
      const tw = ctx.measureText(a.shortName).width + 10;
      roundRectPath(ctx, a.x - tw / 2, drawY + 21, tw, 16, 5);
      ctx.fillStyle = isSelected ? "#0f766e" : "rgba(15, 23, 42, 0.78)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(a.shortName, a.x, drawY + 29);
      ctx.restore();
    });

    // プレイヤー（自分の操作マーカー）を描画
    const stepBob = player.moving ? Math.abs(Math.sin(animTick * 0.35)) * 4 : 0;
    ctx.save();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(player.x, player.y - stepBob, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ef4444";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▼ YOU", player.x, player.y - 19 - stepBob);
    ctx.restore();
  }

  function updateMovement() {
    // キーボード移動
    const speed = 4.2;
    let vx = 0;
    let vy = 0;
    if (keysDown.has("ArrowLeft") || keysDown.has("a")) vx -= speed;
    if (keysDown.has("ArrowRight") || keysDown.has("d")) vx += speed;
    if (keysDown.has("ArrowUp") || keysDown.has("w")) vy -= speed;
    if (keysDown.has("ArrowDown") || keysDown.has("s")) vy += speed;

    if (vx !== 0 || vy !== 0) {
      player.x = Math.max(24, Math.min(WORLD_W - 24, player.x + vx));
      player.y = Math.max(24, Math.min(WORLD_H - 24, player.y + vy));
      player.targetX = player.x;
      player.targetY = player.y;
      player.moving = true;
      return;
    }

    const dx = player.targetX - player.x;
    const dy = player.targetY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      player.x += (dx / dist) * speed;
      player.y += (dy / dist) * speed;
      player.moving = true;
    } else {
      if (player.moving) {
        player.x = player.targetX;
        player.y = player.targetY;
        player.moving = false;
        savePlayerPos();
        if (pendingAction && typeof pendingAction === "function") {
          const fn = pendingAction;
          pendingAction = null;
          fn();
        }
      }
    }
  }

  function tickLoop() {
    const panel = $("panel-myhome2d");
    const canvas = $("myhome2dCanvas");
    if (panel && panel.classList.contains("active") && canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        updateMovement();
        drawWorld(ctx);
      }
    }
    rafId = window.requestAnimationFrame(tickLoop);
  }

  function handleCanvasClick(ev) {
    const canvas = $("myhome2dCanvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WORLD_W / rect.width;
    const scaleY = WORLD_H / rect.height;
    const cx = (ev.clientX - rect.left) * scaleX;
    const cy = (ev.clientY - rect.top) * scaleY;

    // 1. 家族アバター判定
    const hitActor = actors.find((a) => Math.hypot(a.x - cx, a.y - cy) <= 26);
    if (hitActor) {
      selectAndWalkToActor(hitActor);
      return;
    }

    // 2. 設備オブジェクト判定
    const hitObj = OBJECTS.find((o) => cx >= o.x - 10 && cx <= o.x + o.w + 10 && cy >= o.y - 10 && cy <= o.y + o.h + 18);
    if (hitObj) {
      walkToObjectAndOpen(hitObj);
      return;
    }

    // 3. 床クリックで自由移動
    player.targetX = Math.max(24, Math.min(WORLD_W - 24, cx));
    player.targetY = Math.max(24, Math.min(WORLD_H - 24, cy));
    pendingAction = null;
    const zone = ZONES.find((z) => cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h);
    set2dStatus(zone ? `🚶 ${zone.title} へ移動中...` : "🚶 お家の中を移動中...");
  }

  function initEvents() {
    const canvas = $("myhome2dCanvas");
    if (canvas) {
      canvas.addEventListener("click", handleCanvasClick);
    }

    $("myhome2dRefreshBtn")?.addEventListener("click", () => {
      rebuildActors();
      set2dStatus(`🔄 家族データ（${actors.length}名）を再同期したよ！`, true);
    });

    $("myhome2dAddFamilyBtn")?.addEventListener("click", () => {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("config");
      }
      setTimeout(() => {
        const card = $("configFamilyRegistryCard");
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
          card.style.boxShadow = "0 0 0 3px #f59e0b";
          setTimeout(() => { card.style.boxShadow = ""; }, 1800);
        }
      }, 100);
    });

    window.addEventListener("keydown", (e) => {
      const panel = $("panel-myhome2d");
      if (!panel || !panel.classList.contains("active")) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(e.key)) {
        keysDown.add(e.key);
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", (e) => {
      keysDown.delete(e.key);
    });
  }

  window.myhome2dPlugin = {
    refresh() {
      rebuildActors();
    }
  };

  function boot() {
    loadPlayerPos();
    rebuildActors();
    initEvents();
    if (!rafId) tickLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
