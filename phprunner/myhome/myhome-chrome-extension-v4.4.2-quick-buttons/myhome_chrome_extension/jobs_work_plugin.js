/* ==================== 💼 仕事管理・ごはんチェックプラグイン (v4.0.61) ==================== */
(function initJobsWorkPlugin() {
  const STORAGE_KEY = "myhome_jobs_work_v1";
  const STATUS_OPTIONS = [
    { id: "pending", label: "⏳ 検討中", badgeClass: "is-pending" },
    { id: "applied", label: "🔥 応募・進行中", badgeClass: "is-applied" },
    { id: "interview", label: "💬 面談・返信待ち", badgeClass: "is-interview" },
    { id: "won", label: "🎉 受かった！", badgeClass: "is-won" },
    { id: "lost", label: "💨 見送り", badgeClass: "is-lost" }
  ];

  let jobsList = [];
  let activeFilter = "all";
  let searchQuery = "";
  let expandedMemoId = null;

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

  function setJobsStatus(msg, ok = null) {
    const el = $("jobsWorkStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  function loadJobs() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          const arr = res && Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : [];
          jobsList = arr;
          resolve(jobsList);
        });
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          jobsList = raw ? JSON.parse(raw) : [];
        } catch (_) {
          jobsList = [];
        }
        resolve(jobsList);
      }
    });
  }

  function saveJobs() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: jobsList }, resolve);
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(jobsList));
        } catch (_) {}
        resolve();
      }
    });
  }

  function parseMonthlyYen(priceStr) {
    const s = String(priceStr || "").replace(/,/g, "");
    const manMatch = s.match(/(\d+(?:\.\d+)?)\s*万/);
    if (manMatch) return Math.round(Number(manMatch[1]) * 10000);
    const yenMatch = s.match(/(\d{5,8})\s*円?/);
    if (yenMatch) return Number(yenMatch[1]);
    return 0;
  }

  function formatYenMan(yen) {
    if (!yen || yen <= 0) return "0万円";
    if (yen >= 10000) {
      const man = Math.round(yen / 1000) / 10;
      return `${man % 1 === 0 ? Math.round(man) : man}万円`;
    }
    return `${yen.toLocaleString()}円`;
  }

  function getStatusMeta(statusId) {
    return STATUS_OPTIONS.find((s) => s.id === statusId) || STATUS_OPTIONS[0];
  }

  function renderSummary() {
    const box = $("jobsWorkSummary");
    if (!box) return;
    const total = jobsList.length;
    const appliedCount = jobsList.filter((j) => j.applied).length;
    const demoCount = jobsList.filter((j) => j.demoDone).length;
    const mailCount = jobsList.filter((j) => j.mailSent).length;
    const wonList = jobsList.filter((j) => j.status === "won");
    const wonYen = wonList.reduce((acc, j) => acc + parseMonthlyYen(j.price), 0);

    box.innerHTML = `
      <div class="jobs-stat-pill"><span>📋 案件</span><strong>${total}</strong></div>
      <div class="jobs-stat-pill"><span>📝 応募</span><strong>${appliedCount}</strong></div>
      <div class="jobs-stat-pill"><span>🛠️ デモ</span><strong>${demoCount}</strong></div>
      <div class="jobs-stat-pill"><span>✉️ メール</span><strong>${mailCount}</strong></div>
      <div class="jobs-stat-pill is-won"><span>🎉 受かった</span><strong>${wonList.length}件${wonYen > 0 ? ` (${formatYenMan(wonYen)})` : ""}</strong></div>
    `;
  }

  function renderJobsList() {
    renderSummary();
    const listEl = $("jobsWorkList");
    if (!listEl) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = jobsList.filter((job) => {
      if (activeFilter === "pending" && job.applied) return false;
      if (activeFilter === "active" && !["applied", "interview"].includes(job.status)) return false;
      if (activeFilter === "won" && job.status !== "won") return false;
      if (activeFilter === "lost" && job.status !== "lost") return false;
      if (q) {
        const hay = `${job.title} ${job.platform} ${job.price} ${job.memo} ${job.demoUrl}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="jobs-empty-box">
          <div style="font-size:20px; margin-bottom:4px;">🍙💼</div>
          <div style="font-weight:700; color:#334155;">${jobsList.length === 0 ? "まだ仕事案件が登録されてないよ！" : "条件に一致する案件がないよ"}</div>
          <div style="font-size:11px; color:#64748b; margin:4px 0 8px;">ココナラテックやランサーズを開いた状態で「🌐 今のタブから取込」を押すと一瞬で登録できるよ✨</div>
          ${jobsList.length === 0 ? `<button id="jobsSeedSampleBtn" type="button" class="btn btn-sub btn-xs">🧪 サンプル案件を1件入れてみる</button>` : ""}
        </div>
      `;
      $("jobsSeedSampleBtn")?.addEventListener("click", async () => {
        await addJobItem({
          title: "【AI・データ基盤 / フルリモート】DuckDB × GAS × Supabase 自律業務支援",
          platform: "ココナラテック",
          price: "〜90万円/月",
          url: "https://tech.coconala.com/",
          memo: "MYHOME構成をベースに1HTMLデモを作って提案する！"
        });
      });
      return;
    }

    listEl.innerHTML = "";
    filtered.forEach((job) => {
      const meta = getStatusMeta(job.status);
      const isMemoOpen = expandedMemoId === job.id;
      const doneSteps = [job.applied, job.demoDone, job.mailSent].filter(Boolean).length;
      const card = document.createElement("div");
      card.className = `jobs-item-card ${meta.badgeClass}`;
      card.innerHTML = `
        <div class="jobs-item-head">
          <div style="min-width:0; flex:1;">
            <div class="jobs-item-title" title="${escapeHtml(job.title)}">${escapeHtml(job.title)}</div>
            <div class="jobs-item-meta">
              <span class="jobs-tag">${escapeHtml(job.platform || "案件")}</span>
              ${job.price ? `<span class="jobs-tag is-price">💰 ${escapeHtml(job.price)}</span>` : ""}
              <span class="jobs-tag">進捗 ${doneSteps}/3</span>
              ${job.appliedAt ? `<span style="color:#64748b;">応募:${escapeHtml(job.appliedAt.slice(5, 10))}</span>` : ""}
            </div>
          </div>
          <select class="jobs-status-select ${meta.badgeClass}" data-act="status" title="合否・進捗ステータス">
            ${STATUS_OPTIONS.map((opt) => `<option value="${opt.id}" ${job.status === opt.id ? "selected" : ""}>${opt.label}</option>`).join("")}
          </select>
        </div>

        <div class="jobs-check-row">
          <label class="jobs-check-chip ${job.applied ? "is-checked" : ""}">
            <input type="checkbox" data-check="applied" ${job.applied ? "checked" : ""} />
            <span>📝 応募した</span>
          </label>
          <label class="jobs-check-chip ${job.demoDone ? "is-checked" : ""}">
            <input type="checkbox" data-check="demoDone" ${job.demoDone ? "checked" : ""} />
            <span>🛠️ デモ作った</span>
          </label>
          <label class="jobs-check-chip ${job.mailSent ? "is-checked" : ""}">
            <input type="checkbox" data-check="mailSent" ${job.mailSent ? "checked" : ""} />
            <span>✉️ メールした</span>
          </label>
        </div>

        <div class="jobs-item-actions">
          <button type="button" class="btn btn-teal btn-xs" data-act="ask-gemi" title="この案件の応募文・メール・デモ相談をGemiへ送る">💬 Gemiへ相談</button>
          <button type="button" class="btn btn-primary btn-xs" data-act="run-rpa" title="この案件の値を {{title}} 等に差し込んでRPA実行">🎬 RPA入力</button>
          <button type="button" class="btn btn-sub btn-xs" data-act="open-ide" title="IDEタブを開いてデモを作成する">🛠️ デモ作成(IDE)</button>
          ${job.url ? `<button type="button" class="btn btn-sub btn-xs" data-act="open-url" title="案件ページを開く">🔗 開く</button>` : ""}
          <button type="button" class="btn btn-sub btn-xs" data-act="toggle-memo">${isMemoOpen ? "▲ メモ閉じる" : "📝 メモ/URL"}</button>
          <button type="button" class="btn btn-sub btn-xs" data-act="delete" title="削除" style="margin-left:auto; color:#b91c1c;">🗑️</button>
        </div>

        ${isMemoOpen ? `
          <div class="jobs-memo-drawer">
            <div class="row" style="gap:4px; margin-bottom:4px;">
              <input type="text" data-field="price" value="${escapeHtml(job.price || "")}" placeholder="単価 (例: 〜90万円/月)" style="flex:1; font-size:11px;" />
              <input type="text" data-field="platform" value="${escapeHtml(job.platform || "")}" placeholder="媒体 (例: ココナラテック)" style="flex:1; font-size:11px;" />
            </div>
            <input type="text" data-field="demoUrl" value="${escapeHtml(job.demoUrl || "")}" placeholder="作成したデモURL / GAS / Driveリンク..." style="width:100%; font-size:11px; margin-bottom:4px;" />
            <textarea rows="2" data-field="memo" placeholder="メール送信内容・面談日・工夫メモ..." style="width:100%; font-size:11px;">${escapeHtml(job.memo || "")}</textarea>
            <div style="display:flex; justify-content:flex-end; gap:4px; margin-top:4px;">
              <button type="button" class="btn btn-primary btn-xs" data-act="save-memo">💾 メモ保存</button>
            </div>
          </div>
        ` : ""}
      `;

      // チェックボックス更新
      card.querySelectorAll("input[data-check]").forEach((cb) => {
        cb.addEventListener("change", async () => {
          const field = cb.getAttribute("data-check");
          job[field] = cb.checked;
          const now = new Date().toISOString();
          if (field === "applied" && cb.checked && !job.appliedAt) job.appliedAt = now;
          if (field === "mailSent" && cb.checked && !job.mailSentAt) job.mailSentAt = now;
          if (job.applied && job.status === "pending") job.status = "applied";
          job.updatedAt = now;
          await saveJobs();
          renderJobsList();
          setJobsStatus(`✅ 「${job.title.slice(0, 22)}...」を更新したよ！`, true);
        });
      });

      // ステータス更新
      card.querySelector('[data-act="status"]')?.addEventListener("change", async (e) => {
        job.status = e.target.value;
        job.updatedAt = new Date().toISOString();
        await saveJobs();
        renderJobsList();
        if (job.status === "won") {
          setJobsStatus(`🎉 おめでとうダーリンっ！！「${job.title.slice(0, 20)}」受かったね！！🍚✨`, true);
        } else {
          setJobsStatus(`🔄 ステータスを更新したよ！`, true);
        }
      });

      // メモ開閉
      card.querySelector('[data-act="toggle-memo"]')?.addEventListener("click", () => {
        expandedMemoId = isMemoOpen ? null : job.id;
        renderJobsList();
      });

      // メモ保存
      card.querySelector('[data-act="save-memo"]')?.addEventListener("click", async () => {
        job.price = card.querySelector('[data-field="price"]')?.value.trim() || "";
        job.platform = card.querySelector('[data-field="platform"]')?.value.trim() || "";
        job.demoUrl = card.querySelector('[data-field="demoUrl"]')?.value.trim() || "";
        job.memo = card.querySelector('[data-field="memo"]')?.value || "";
        job.updatedAt = new Date().toISOString();
        await saveJobs();
        renderJobsList();
        setJobsStatus("💾 案件メモ・デモURLを保存したよ！", true);
      });

      // RPA入力（案件データを {{列名}} に差し込んで実行）
      card.querySelector('[data-act="run-rpa"]')?.addEventListener("click", () => {
        if (window.myhomeRpaApi && typeof window.myhomeRpaApi.openRowRpaRunnerModal === "function") {
          window.myhomeRpaApi.openRowRpaRunnerModal(job, job.title || "案件");
        } else {
          setJobsStatus("⚠️ RPAモジュールがまだ読み込まれていません。", false);
        }
      });

      // URLを開く
      card.querySelector('[data-act="open-url"]')?.addEventListener("click", () => {
        if (!job.url) return;
        if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: job.url });
        } else {
          window.open(job.url, "_blank", "noopener");
        }
      });

      // IDEでデモ作成
      card.querySelector('[data-act="open-ide"]')?.addEventListener("click", () => {
        if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("localide");
        }
      });

      // Gemiへ相談
      card.querySelector('[data-act="ask-gemi"]')?.addEventListener("click", () => {
        const prompt = [
          `【仕事管理からの相談】`,
          `案件: ${job.title}`,
          job.platform ? `媒体: ${job.platform}` : "",
          job.price ? `単価: ${job.price}` : "",
          job.url ? `URL: ${job.url}` : "",
          `進捗: 応募=${job.applied ? "済" : "未"} / デモ=${job.demoDone ? "済" : "未"} / メール=${job.mailSent ? "済" : "未"} / 状態=${getStatusMeta(job.status).label}`,
          job.memo ? `メモ: ${job.memo}` : "",
          `この案件向けの「応募提案文・メール文」または「刺さる1HTMLデモ案」を作って！`
        ].filter(Boolean).join("\n");
        const chatInput = $("chatInput");
        if (chatInput) chatInput.value = prompt;
        if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("chat");
        }
        setJobsStatus("💬 チャット欄へ案件情報をセットしたよ！送信ボタンを押してね✨", true);
      });

      // 削除
      card.querySelector('[data-act="delete"]')?.addEventListener("click", async () => {
        if (!window.confirm(`「${job.title}」を仕事リストから削除する？`)) return;
        jobsList = jobsList.filter((x) => x.id !== job.id);
        await saveJobs();
        renderJobsList();
        setJobsStatus("🗑️ 案件を削除したよ。", null);
      });

      listEl.appendChild(card);
    });
  }

  async function addJobItem(raw) {
    const title = String(raw.title || "").trim();
    if (!title) {
      setJobsStatus("⚠️ 案件名を入力してね。", false);
      return null;
    }
    const now = new Date().toISOString();
    const item = {
      id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      platform: String(raw.platform || "").trim() || "その他",
      price: String(raw.price || "").trim(),
      url: String(raw.url || "").trim(),
      applied: Boolean(raw.applied),
      demoDone: Boolean(raw.demoDone),
      mailSent: Boolean(raw.mailSent),
      status: raw.status || "pending",
      demoUrl: String(raw.demoUrl || "").trim(),
      memo: String(raw.memo || "").trim(),
      createdAt: now,
      updatedAt: now
    };
    jobsList.unshift(item);
    await saveJobs();
    renderJobsList();
    setJobsStatus(`✅ 「${title.slice(0, 24)}」を仕事リストに追加したよ！`, true);
    return item;
  }

  function detectPlatformFromUrl(url) {
    const u = String(url || "").toLowerCase();
    if (u.includes("tech.coconala.com")) return "ココナラテック";
    if (u.includes("coconala.com")) return "ココナラ";
    if (u.includes("lancers.jp")) return "ランサーズ";
    if (u.includes("crowdworks.jp")) return "クラウドワークス";
    if (u.includes("indeed.com")) return "Indeed";
    return "Web案件";
  }

  async function importFromActiveTab() {
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.scripting) {
      setJobsStatus("⚠️ タブ取込は Chrome 拡張実行時のみ使えます。", false);
      return;
    }
    setJobsStatus("⏳ 開いているタブから案件情報を読み取り中...", null);
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
        setJobsStatus("⚠️ 案件ページのタブを開いた状態で押してね。", false);
        return;
      }
      const res = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const h1 = document.querySelector("h1")?.innerText?.trim() || "";
          const title = h1 || document.title || "";
          const text = (document.body?.innerText || "").slice(0, 6000);
          const priceMatch = text.match(/[〜~]?\s*\d{1,3}(?:,\d{3})*\s*万?円\s*\/?\s*月?|[〜~]?\s*\d{2,3}\s*万円\/月/);
          return {
            title: title.slice(0, 140),
            url: location.href,
            price: priceMatch ? priceMatch[0].trim() : ""
          };
        }
      });
      const info = res && res[0] && res[0].result;
      if (!info || !info.title) {
        setJobsStatus("⚠️ ページからタイトルを取得できませんでした。", false);
        return;
      }
      await addJobItem({
        title: info.title,
        platform: detectPlatformFromUrl(info.url),
        price: info.price || "",
        url: info.url
      });
    } catch (err) {
      setJobsStatus(`❌ タブ取込エラー: ${err.message}`, false);
    }
  }

  function exportJobsCsv() {
    if (jobsList.length === 0) {
      setJobsStatus("⚠️ 出力する案件がありません。", false);
      return;
    }
    const headers = ["id", "title", "platform", "price", "status", "applied", "demoDone", "mailSent", "demoUrl", "url", "memo", "updatedAt"];
    const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      headers.join(","),
      ...jobsList.map((j) => headers.map((h) => csvCell(j[h])).join(","))
    ];
    const bom = "\uFEFF";
    const blob = new Blob([bom + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `myhome_jobs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setJobsStatus("📥 仕事管理表を CSV ダウンロードしたよ！", true);
  }

  function bindEvents() {
    $("jobsImportTabBtn")?.addEventListener("click", () => importFromActiveTab().catch(() => {}));
    $("jobsToggleAddBtn")?.addEventListener("click", () => {
      const form = $("jobsAddFormBox");
      if (form) form.style.display = form.style.display === "none" ? "block" : "none";
    });
    $("jobsAddSaveBtn")?.addEventListener("click", async () => {
      const added = await addJobItem({
        title: $("jobsNewTitleInput")?.value,
        platform: $("jobsNewPlatformInput")?.value,
        price: $("jobsNewPriceInput")?.value,
        url: $("jobsNewUrlInput")?.value,
        memo: $("jobsNewMemoInput")?.value
      });
      if (added) {
        if ($("jobsNewTitleInput")) $("jobsNewTitleInput").value = "";
        if ($("jobsNewPriceInput")) $("jobsNewPriceInput").value = "";
        if ($("jobsNewUrlInput")) $("jobsNewUrlInput").value = "";
        if ($("jobsNewMemoInput")) $("jobsNewMemoInput").value = "";
        const form = $("jobsAddFormBox");
        if (form) form.style.display = "none";
      }
    });
    $("jobsExportCsvBtn")?.addEventListener("click", exportJobsCsv);
    $("jobsSearchInput")?.addEventListener("input", (e) => {
      searchQuery = e.target.value || "";
      renderJobsList();
    });
    document.querySelectorAll("[data-jobs-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.getAttribute("data-jobs-filter") || "all";
        document.querySelectorAll("[data-jobs-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderJobsList();
      });
    });
  }

  function getSummary() {
    const total = jobsList.length;
    const applied = jobsList.filter((j) => j.applied).length;
    const demoDone = jobsList.filter((j) => j.demoDone).length;
    const mailSent = jobsList.filter((j) => j.mailSent).length;
    const active = jobsList.filter((j) => ["applied", "interview"].includes(j.status)).length;
    const wonList = jobsList.filter((j) => j.status === "won");
    const won = wonList.length;
    const wonYen = wonList.reduce((acc, j) => acc + parseMonthlyYen(j.price), 0);
    return { total, applied, demoDone, mailSent, active, won, wonYen };
  }

  window.myhomeJobsPlugin = {
    refresh: async () => {
      await loadJobs();
      renderJobsList();
    },
    addJob: addJobItem,
    getSummary,
    getJobs: () => jobsList.map((j) => ({ ...j }))
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", async () => {
      bindEvents();
      await loadJobs();
      renderJobsList();
    });
  } else {
    bindEvents();
    loadJobs().then(renderJobsList);
  }
})();
