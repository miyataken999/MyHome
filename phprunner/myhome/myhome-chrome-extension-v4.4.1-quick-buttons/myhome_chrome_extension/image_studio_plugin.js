/* ==================== MyHome 画像加工・拡大縮小・EC編集・画像認識スタジオ (v4.0.20) ==================== */
(function () {
  const STUDIO_PREF_KEY = "myhome_image_studio_prefs_v1";
  const DEFAULT_RECOGNIZE_PROMPTS = {
    ec_item: "この商品画像から、EC出品・商品登録に使える「商品名（推定）」「型番/ブランド/特徴」「箇条書きセールスポイント3点」「検索用キーワード」「想定カテゴリ」を日本語で分かりやすく抽出して！",
    ocr: "この画像に写っている文字・価格・スペック・ラベル・バーコード番号などを、見落としなく正確に文字起こし（OCR）して整理して！",
    review: "この画像をEC商品画像・Webデザインの観点から見て、視認性・明るさ・構図の良い点と、クリック率を上げる改善案を3つ簡潔に教えて！",
    custom: ""
  };

  const stateImg = {
    originalImg: null,
    workingCanvas: null,
    historyStack: [],
    filename: "edited_image",
    dragStart: null,
    dragCurrent: null,
    isDragging: false,
    cropRect: null, // { x, y, w, h } in workingCanvas coordinates
    filters: {
      brightness: 100,
      contrast: 100,
      saturate: 100
    },
    watermark: {
      text: "",
      pos: "br"
    }
  };

  function $(id) {
    return document.getElementById(id);
  }

  function setStudioStatus(msg, isOk = null) {
    const el = $("imgStudioStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : (isOk === false ? "#b91c1c" : "var(--muted, #64748b)");
  }

  function getWorkingDims() {
    if (!stateImg.workingCanvas) return { width: 0, height: 0 };
    return {
      width: stateImg.workingCanvas.width,
      height: stateImg.workingCanvas.height
    };
  }

  function updateMetaUI() {
    const metaEl = $("imgStudioMeta");
    const wInp = $("imgResizeW");
    const hInp = $("imgResizeH");
    if (!stateImg.workingCanvas) {
      if (metaEl) metaEl.textContent = "画像未読込";
      return;
    }
    const { width, height } = getWorkingDims();
    const cropInfo = stateImg.cropRect && stateImg.cropRect.w > 4 && stateImg.cropRect.h > 4
      ? ` | ✂️選択: ${Math.round(stateImg.cropRect.w)}×${Math.round(stateImg.cropRect.h)}`
      : "";
    if (metaEl) metaEl.textContent = `${width} × ${height} px${cropInfo}`;
    if (wInp && document.activeElement !== wInp) wInp.value = String(width);
    if (hInp && document.activeElement !== hInp) hInp.value = String(height);
  }

  function pushHistory() {
    if (!stateImg.workingCanvas) return;
    const snap = document.createElement("canvas");
    snap.width = stateImg.workingCanvas.width;
    snap.height = stateImg.workingCanvas.height;
    snap.getContext("2d").drawImage(stateImg.workingCanvas, 0, 0);
    stateImg.historyStack.push(snap);
    if (stateImg.historyStack.length > 10) stateImg.historyStack.shift();
  }

  function undoLastEdit() {
    if (!stateImg.historyStack.length) {
      setStudioStatus("⚠️ これ以上戻せる履歴がありません", false);
      return;
    }
    const prev = stateImg.historyStack.pop();
    stateImg.workingCanvas = prev;
    stateImg.cropRect = null;
    renderPreviewCanvas();
    updateMetaUI();
    setStudioStatus("↩️ 1つ前の状態に戻したよ", true);
  }

  function resetToOriginal() {
    if (!stateImg.originalImg) {
      setStudioStatus("⚠️ 元の画像がありません", false);
      return;
    }
    stateImg.historyStack = [];
    stateImg.cropRect = null;
    stateImg.filters = { brightness: 100, contrast: 100, saturate: 100 };
    stateImg.watermark = { text: "", pos: "br" };
    syncFilterSlidersToState();
    const wmInp = $("imgWatermarkText");
    if (wmInp) wmInp.value = "";

    const c = document.createElement("canvas");
    c.width = stateImg.originalImg.naturalWidth || stateImg.originalImg.width;
    c.height = stateImg.originalImg.naturalHeight || stateImg.originalImg.height;
    c.getContext("2d").drawImage(stateImg.originalImg, 0, 0);
    stateImg.workingCanvas = c;
    renderPreviewCanvas();
    updateMetaUI();
    setStudioStatus("🔄 元の画像にリセットしたよ", true);
  }

  function syncFilterSlidersToState() {
    const b = $("imgFilterBright");
    const c = $("imgFilterContrast");
    const s = $("imgFilterSaturate");
    if (b) b.value = String(stateImg.filters.brightness);
    if (c) c.value = String(stateImg.filters.contrast);
    if (s) s.value = String(stateImg.filters.saturate);
    const bv = $("imgFilterBrightVal");
    const cv = $("imgFilterContrastVal");
    const sv = $("imgFilterSaturateVal");
    if (bv) bv.textContent = `${stateImg.filters.brightness}%`;
    if (cv) cv.textContent = `${stateImg.filters.contrast}%`;
    if (sv) sv.textContent = `${stateImg.filters.saturate}%`;
  }

  function drawFilteredAndWatermarked(targetCanvas, sourceCanvas) {
    const ctx = targetCanvas.getContext("2d");
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    targetCanvas.width = w;
    targetCanvas.height = h;
    ctx.clearRect(0, 0, w, h);

    const { brightness, contrast, saturate } = stateImg.filters;
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.filter = "none";

    const wmText = String(stateImg.watermark.text || "").trim();
    if (wmText) {
      const fontSize = Math.max(14, Math.round(Math.min(w, h) * 0.045));
      ctx.font = `700 ${fontSize}px sans-serif`;
      const padX = Math.round(fontSize * 0.65);
      const padY = Math.round(fontSize * 0.4);
      const textWidth = ctx.measureText(wmText).width;
      const boxW = textWidth + padX * 2;
      const boxH = fontSize + padY * 2;
      const margin = Math.max(10, Math.round(Math.min(w, h) * 0.03));

      let x = w - boxW - margin;
      let y = h - boxH - margin;
      if (stateImg.watermark.pos === "tl") {
        x = margin;
        y = margin;
      } else if (stateImg.watermark.pos === "tr") {
        x = w - boxW - margin;
        y = margin;
      } else if (stateImg.watermark.pos === "bl") {
        x = margin;
        y = h - boxH - margin;
      } else if (stateImg.watermark.pos === "center") {
        x = Math.round((w - boxW) / 2);
        y = Math.round((h - boxH) / 2);
      }

      ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
      ctx.fillRect(x, y, boxW, boxH);
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(wmText, x + padX, y + boxH / 2);
    }
  }

  function exportFinalCanvas() {
    if (!stateImg.workingCanvas) return null;
    const out = document.createElement("canvas");
    drawFilteredAndWatermarked(out, stateImg.workingCanvas);
    return out;
  }

  function exportFinalDataUrl(mimeOverride = null, qualityOverride = null) {
    const out = exportFinalCanvas();
    if (!out) return null;
    const mime = mimeOverride || ($("imgExportFormat")?.value || "image/png");
    const qRaw = qualityOverride !== null ? qualityOverride : Number($("imgExportQuality")?.value || 92);
    const quality = Math.min(1, Math.max(0.1, qRaw / 100));
    if (mime === "image/png") {
      return { dataUrl: out.toDataURL("image/png"), mimeType: "image/png", canvas: out };
    }
    return { dataUrl: out.toDataURL(mime, quality), mimeType: mime, canvas: out };
  }

  function renderPreviewCanvas() {
    const preview = $("imgStudioCanvas");
    const emptyMsg = $("imgStudioEmptyHint");
    if (!preview) return;

    if (!stateImg.workingCanvas) {
      preview.style.display = "none";
      if (emptyMsg) emptyMsg.style.display = "flex";
      return;
    }

    if (emptyMsg) emptyMsg.style.display = "none";
    preview.style.display = "block";

    drawFilteredAndWatermarked(preview, stateImg.workingCanvas);

    if (stateImg.cropRect && stateImg.cropRect.w > 2 && stateImg.cropRect.h > 2) {
      const ctx = preview.getContext("2d");
      const { x, y, w, h } = stateImg.cropRect;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fillRect(0, 0, preview.width, y);
      ctx.fillRect(0, y + h, preview.width, preview.height - (y + h));
      ctx.fillRect(0, y, x, h);
      ctx.fillRect(x + w, y, preview.width - (x + w), h);
      ctx.strokeStyle = "#14b8a6";
      ctx.lineWidth = Math.max(2, Math.round(Math.max(preview.width, preview.height) / 250));
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  function loadImageFromDataUrl(dataUrl, label = "image") {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        stateImg.originalImg = img;
        stateImg.historyStack = [];
        stateImg.cropRect = null;
        stateImg.filename = String(label || "edited_image").replace(/\.[^.]+$/, "") || "edited_image";
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || img.width;
        c.height = img.naturalHeight || img.height;
        c.getContext("2d").drawImage(img, 0, 0);
        stateImg.workingCanvas = c;
        renderPreviewCanvas();
        updateMetaUI();
        setStudioStatus(`✅ 画像を読み込んだよ: ${c.width} × ${c.height} px`, true);
        resolve();
      };
      img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      img.src = dataUrl;
    });
  }

  function resizeWorkingCanvas(targetW, targetH, mode = "stretch", bgColor = "#ffffff") {
    if (!stateImg.workingCanvas) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    const w = Math.max(16, Math.min(4096, Math.round(Number(targetW) || 0)));
    const h = Math.max(16, Math.min(4096, Math.round(Number(targetH) || 0)));
    if (!w || !h) {
      setStudioStatus("⚠️ 幅と高さを正しく入力してね", false);
      return;
    }

    pushHistory();
    const src = stateImg.workingCanvas;
    const dst = document.createElement("canvas");
    dst.width = w;
    dst.height = h;
    const ctx = dst.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (mode === "contain") {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
      const scale = Math.min(w / src.width, h / src.height);
      const dw = src.width * scale;
      const dh = src.height * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      ctx.drawImage(src, dx, dy, dw, dh);
    } else if (mode === "cover") {
      const scale = Math.max(w / src.width, h / src.height);
      const dw = src.width * scale;
      const dh = src.height * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      ctx.drawImage(src, dx, dy, dw, dh);
    } else {
      ctx.drawImage(src, 0, 0, w, h);
    }

    stateImg.workingCanvas = dst;
    stateImg.cropRect = null;
    renderPreviewCanvas();
    updateMetaUI();
    setStudioStatus(`✅ リサイズ完了: ${w} × ${h} px (${mode})`, true);
  }

  function scaleWorkingCanvasByPercent(pct) {
    if (!stateImg.workingCanvas) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    const factor = Number(pct) / 100;
    const w = Math.max(16, Math.round(stateImg.workingCanvas.width * factor));
    const h = Math.max(16, Math.round(stateImg.workingCanvas.height * factor));
    resizeWorkingCanvas(w, h, "stretch");
  }

  function transformWorkingCanvas(action) {
    if (!stateImg.workingCanvas) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    pushHistory();
    const src = stateImg.workingCanvas;
    const dst = document.createElement("canvas");
    const ctx = dst.getContext("2d");

    if (action === "rot90" || action === "rot-90") {
      dst.width = src.height;
      dst.height = src.width;
      ctx.translate(dst.width / 2, dst.height / 2);
      ctx.rotate((action === "rot90" ? 90 : -90) * Math.PI / 180);
      ctx.drawImage(src, -src.width / 2, -src.height / 2);
    } else if (action === "flipH") {
      dst.width = src.width;
      dst.height = src.height;
      ctx.translate(dst.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0);
    } else if (action === "flipV") {
      dst.width = src.width;
      dst.height = src.height;
      ctx.translate(0, dst.height);
      ctx.scale(1, -1);
      ctx.drawImage(src, 0, 0);
    }

    stateImg.workingCanvas = dst;
    stateImg.cropRect = null;
    renderPreviewCanvas();
    updateMetaUI();
    setStudioStatus("✅ 変形を適用したよ", true);
  }

  function applyCropSelection() {
    if (!stateImg.workingCanvas) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    const rect = stateImg.cropRect;
    if (!rect || rect.w < 8 || rect.h < 8) {
      setStudioStatus("⚠️ プレビュー画像の上をマウスでドラッグして切り抜き範囲を選んでね", false);
      return;
    }
    pushHistory();
    const x = Math.max(0, Math.round(rect.x));
    const y = Math.max(0, Math.round(rect.y));
    const w = Math.min(stateImg.workingCanvas.width - x, Math.round(rect.w));
    const h = Math.min(stateImg.workingCanvas.height - y, Math.round(rect.h));
    if (w < 8 || h < 8) return;

    const dst = document.createElement("canvas");
    dst.width = w;
    dst.height = h;
    dst.getContext("2d").drawImage(stateImg.workingCanvas, x, y, w, h, 0, 0, w, h);
    stateImg.workingCanvas = dst;
    stateImg.cropRect = null;
    renderPreviewCanvas();
    updateMetaUI();
    setStudioStatus(`✂️ 切り抜き完了: ${w} × ${h} px`, true);
  }

  function getCanvasCoordsFromMouse(canvasEl, clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    const scaleX = canvasEl.width / Math.max(1, rect.width);
    const scaleY = canvasEl.height / Math.max(1, rect.height);
    return {
      x: Math.max(0, Math.min(canvasEl.width, (clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(canvasEl.height, (clientY - rect.top) * scaleY))
    };
  }

  async function captureCurrentTabToStudio() {
    if (!chrome?.tabs?.captureVisibleTab) {
      setStudioStatus("⚠️ タブキャプチャ権限がありません", false);
      return;
    }
    setStudioStatus("📸 開いているタブをキャプチャ中...");
    try {
      const wins = await chrome.windows.getAll({ populate: true, windowTypes: ["normal"] });
      const focused = (wins || []).find((w) => w.focused) || (wins || [])[0];
      const dataUrl = await chrome.tabs.captureVisibleTab(focused ? focused.id : null, { format: "png" });
      await loadImageFromDataUrl(dataUrl, `capture_${Date.now()}`);
    } catch (err) {
      setStudioStatus(`❌ キャプチャエラー: ${err.message}`, false);
    }
  }

  function loadPendingChatImageToStudio() {
    const img = window.myhomePendingCaptureImage;
    if (!img || (!img.dataUrl && !img.base64)) {
      setStudioStatus("⚠️ チャットに添付中の画像がありません", false);
      return;
    }
    const url = img.dataUrl || `data:${img.mimeType || "image/png"};base64,${img.base64}`;
    loadImageFromDataUrl(url, img.label || "chat_image").catch((err) => {
      setStudioStatus(`❌ 読込失敗: ${err.message}`, false);
    });
  }

  function sendEditedImageToChatPending() {
    const exported = exportFinalDataUrl();
    if (!exported) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    if (typeof window.myhomeSetPendingImage === "function") {
      window.myhomeSetPendingImage(exported.dataUrl, `${stateImg.filename}_edited`);
      setStudioStatus("📎 加工後の画像をチャット添付欄にセットしたよ！", true);
    } else {
      setStudioStatus("⚠️ チャット画像添付機能が利用できません", false);
    }
  }

  async function saveEditedImageToDrive() {
    const exported = exportFinalDataUrl();
    if (!exported) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadImageToDrive !== "function") {
      setStudioStatus("⚠️ Drive保存プラグインが見つかりません", false);
      return;
    }
    setStudioStatus("⏳ 加工後の画像を Googleドライブへ保存中...");
    try {
      const res = await window.myhomeDriveImagePlugin.uploadImageToDrive(exported.dataUrl, exported.mimeType);
      setStudioStatus(`✅ Driveへ保存したよ: ${res.name} (ID: ${res.id})`, true);
    } catch (err) {
      setStudioStatus(`❌ Drive保存エラー: ${err.message}`, false);
    }
  }

  function downloadEditedImage() {
    const exported = exportFinalDataUrl();
    if (!exported) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    const ext = exported.mimeType === "image/jpeg" ? "jpg" : (exported.mimeType === "image/webp" ? "webp" : "png");
    const a = document.createElement("a");
    a.href = exported.dataUrl;
    a.download = `${stateImg.filename}_${exported.canvas.width}x${exported.canvas.height}.${ext}`;
    a.click();
    setStudioStatus(`💾 ダウンロードしたよ: ${a.download}`, true);
  }

  async function runImageRecognition(engine) {
    const exported = exportFinalDataUrl("image/jpeg", 88);
    if (!exported) {
      setStudioStatus("⚠️ 先に画像を読み込んでね", false);
      return;
    }
    const promptEl = $("imgRecognizePrompt");
    const outEl = $("imgRecognizeOutput");
    const promptText = (promptEl && promptEl.value.trim()) || DEFAULT_RECOGNIZE_PROMPTS.ec_item;
    if (outEl) outEl.value = "⏳ 画像を認識・解析中...";
    setStudioStatus(`🔍 ${engine === "hf" ? "HF Space (Gemma 4)" : "Gemini Vision"} で画像認識中...`);

    try {
      let reply = "";
      if (engine === "hf") {
        if (!window.myhomeMiniGemi || typeof window.myhomeMiniGemi.callGradioMultimodalChat !== "function") {
          throw new Error("miniGEMI HFプラグインが読み込まれていません");
        }
        reply = await window.myhomeMiniGemi.callGradioMultimodalChat(promptText, {
          imageDataUrl: exported.dataUrl,
          imageMimeType: exported.mimeType
        });
      } else {
        const stored = await new Promise((resolve) => {
          chrome.storage.local.get(["myhome_ext_config_v2"], (res) => resolve(res?.myhome_ext_config_v2 || {}));
        });
        const apiKey = (document.getElementById("cfgGeminiKey")?.value || stored.geminiKey || "").trim();
        const model = (document.getElementById("cfgGeminiModel")?.value || stored.geminiModel || "gemini-3-flash-preview").trim();
        if (!apiKey) {
          throw new Error("Gemini API Key が未設定です。「⚙️ 設定」で登録するか「🤗 HFで認識」を使ってね！");
        }
        const b64 = exported.dataUrl.split(",")[1] || "";
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const resp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              role: "user",
              parts: [
                { text: promptText },
                { inlineData: { mimeType: exported.mimeType, data: b64 } }
              ]
            }]
          })
        });
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(json?.error?.message || `HTTP ${resp.status}`);
        }
        const parts = json?.candidates?.[0]?.content?.parts || [];
        reply = parts.map((p) => p.text || "").filter(Boolean).join("\n").trim();
        if (!reply) throw new Error("認識結果が空でした");
      }

      if (outEl) outEl.value = reply;
      setStudioStatus("✅ 画像認識が完了したよ！", true);
    } catch (err) {
      if (outEl) outEl.value = `❌ エラー: ${err.message}`;
      setStudioStatus(`❌ 画像認識エラー: ${err.message}`, false);
    }
  }

  function handleFileObj(file) {
    if (!file || !file.type.startsWith("image/")) {
      setStudioStatus("⚠️ 画像ファイル (PNG / JPG / WebP) を選んでね", false);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      loadImageFromDataUrl(String(reader.result || ""), file.name).catch((err) => {
        setStudioStatus(`❌ 読込失敗: ${err.message}`, false);
      });
    };
    reader.readAsDataURL(file);
  }

  function initImageStudioPlugin() {
    if (!$("panel-image")) return;

    const canvasEl = $("imgStudioCanvas");
    const dropZone = $("imgStudioDropZone");
    const fileInput = $("imgStudioFileInput");

    $("imgPickFileBtn")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (f) handleFileObj(f);
      ev.target.value = "";
    });

    $("imgCaptureTabBtn")?.addEventListener("click", captureCurrentTabToStudio);
    $("imgFromChatBtn")?.addEventListener("click", loadPendingChatImageToStudio);
    $("imgUndoBtn")?.addEventListener("click", undoLastEdit);
    $("imgResetBtn")?.addEventListener("click", resetToOriginal);

    if (dropZone) {
      dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
      });
      dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("dragover");
      });
      dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        const f = e.dataTransfer?.files?.[0];
        if (f) handleFileObj(f);
      });
    }

    // Paste from clipboard when Image tab is active
    document.addEventListener("paste", (e) => {
      const panel = $("panel-image");
      if (!panel || !panel.classList.contains("active")) return;
      const items = e.clipboardData?.items || [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const blob = items[i].getAsFile();
          if (blob) {
            handleFileObj(blob);
            e.preventDefault();
            break;
          }
        }
      }
    });

    // Canvas drag selection for cropping
    if (canvasEl) {
      canvasEl.addEventListener("mousedown", (e) => {
        if (!stateImg.workingCanvas) return;
        const pt = getCanvasCoordsFromMouse(canvasEl, e.clientX, e.clientY);
        stateImg.dragStart = pt;
        stateImg.dragCurrent = pt;
        stateImg.isDragging = true;
      });
      window.addEventListener("mousemove", (e) => {
        if (!stateImg.isDragging || !stateImg.workingCanvas) return;
        const pt = getCanvasCoordsFromMouse(canvasEl, e.clientX, e.clientY);
        stateImg.dragCurrent = pt;
        stateImg.cropRect = {
          x: Math.min(stateImg.dragStart.x, pt.x),
          y: Math.min(stateImg.dragStart.y, pt.y),
          w: Math.abs(pt.x - stateImg.dragStart.x),
          h: Math.abs(pt.y - stateImg.dragStart.y)
        };
        renderPreviewCanvas();
        updateMetaUI();
      });
      window.addEventListener("mouseup", () => {
        if (!stateImg.isDragging) return;
        stateImg.isDragging = false;
        if (stateImg.cropRect && (stateImg.cropRect.w < 8 || stateImg.cropRect.h < 8)) {
          stateImg.cropRect = null;
          renderPreviewCanvas();
          updateMetaUI();
        }
      });
    }

    $("imgApplyCropBtn")?.addEventListener("click", applyCropSelection);
    $("imgClearCropBtn")?.addEventListener("click", () => {
      stateImg.cropRect = null;
      renderPreviewCanvas();
      updateMetaUI();
    });

    // Aspect ratio lock
    const wInp = $("imgResizeW");
    const hInp = $("imgResizeH");
    const lockChk = $("imgAspectLockCheck");
    wInp?.addEventListener("input", () => {
      if (!lockChk?.checked || !stateImg.workingCanvas) return;
      const w = Number(wInp.value);
      if (w > 0) {
        hInp.value = String(Math.max(1, Math.round(w * (stateImg.workingCanvas.height / stateImg.workingCanvas.width))));
      }
    });
    hInp?.addEventListener("input", () => {
      if (!lockChk?.checked || !stateImg.workingCanvas) return;
      const h = Number(hInp.value);
      if (h > 0) {
        wInp.value = String(Math.max(1, Math.round(h * (stateImg.workingCanvas.width / stateImg.workingCanvas.height))));
      }
    });

    $("imgApplyResizeBtn")?.addEventListener("click", () => {
      const mode = $("imgResizeMode")?.value || "stretch";
      resizeWorkingCanvas(wInp?.value, hInp?.value, mode);
    });

    document.querySelectorAll("[data-img-scale]").forEach((btn) => {
      btn.addEventListener("click", () => scaleWorkingCanvasByPercent(btn.dataset.imgScale));
    });

    document.querySelectorAll("[data-img-ec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [w, h, mode] = String(btn.dataset.imgEc || "").split(",");
        if (w && h) resizeWorkingCanvas(Number(w), Number(h), mode || "contain");
      });
    });

    document.querySelectorAll("[data-img-tf]").forEach((btn) => {
      btn.addEventListener("click", () => transformWorkingCanvas(btn.dataset.imgTf));
    });

    // Filters & Watermark
    const onFilterChange = () => {
      stateImg.filters.brightness = Number($("imgFilterBright")?.value || 100);
      stateImg.filters.contrast = Number($("imgFilterContrast")?.value || 100);
      stateImg.filters.saturate = Number($("imgFilterSaturate")?.value || 100);
      syncFilterSlidersToState();
      renderPreviewCanvas();
    };
    $("imgFilterBright")?.addEventListener("input", onFilterChange);
    $("imgFilterContrast")?.addEventListener("input", onFilterChange);
    $("imgFilterSaturate")?.addEventListener("input", onFilterChange);
    $("imgFilterResetBtn")?.addEventListener("click", () => {
      stateImg.filters = { brightness: 100, contrast: 100, saturate: 100 };
      syncFilterSlidersToState();
      renderPreviewCanvas();
    });

    $("imgWatermarkText")?.addEventListener("input", (e) => {
      stateImg.watermark.text = e.target.value;
      renderPreviewCanvas();
    });
    $("imgWatermarkPos")?.addEventListener("change", (e) => {
      stateImg.watermark.pos = e.target.value;
      renderPreviewCanvas();
    });

    // Export & Integrations
    $("imgDownloadBtn")?.addEventListener("click", downloadEditedImage);
    $("imgToChatBtn")?.addEventListener("click", sendEditedImageToChatPending);
    $("imgSaveDriveBtn")?.addEventListener("click", saveEditedImageToDrive);

    // Recognition prompts & actions
    const recPresetSel = $("imgRecognizePreset");
    const recPromptInp = $("imgRecognizePrompt");
    if (recPresetSel && recPromptInp) {
      recPromptInp.value = DEFAULT_RECOGNIZE_PROMPTS.ec_item;
      recPresetSel.addEventListener("change", () => {
        const key = recPresetSel.value;
        if (DEFAULT_RECOGNIZE_PROMPTS[key]) {
          recPromptInp.value = DEFAULT_RECOGNIZE_PROMPTS[key];
        } else if (key === "custom") {
          recPromptInp.focus();
        }
      });
    }

    $("imgRecognizeGeminiBtn")?.addEventListener("click", () => runImageRecognition("gemini"));
    $("imgRecognizeHfBtn")?.addEventListener("click", () => runImageRecognition("hf"));
    $("imgRecognizeCopyBtn")?.addEventListener("click", async () => {
      const txt = $("imgRecognizeOutput")?.value || "";
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        setStudioStatus("📋 認識結果をコピーしたよ", true);
      } catch (_) {}
    });

  function parseRecognitionTextForAppSheet(rawText) {
    const text = String(rawText || "").trim();
    const fields = {
      title: "",
      price: "",
      category: "",
      keywords: "",
      features: "",
      summary: text
    };
    if (!text) return fields;

    // Try JSON block first
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const obj = JSON.parse(jsonMatch[0]);
        if (obj && typeof obj === "object") {
          fields.title = String(obj.title || obj.name || obj.product_name || obj["商品名"] || "").trim();
          fields.price = String(obj.price || obj.amount || obj["価格"] || "").trim();
          fields.category = String(obj.category || obj["カテゴリ"] || "").trim();
          fields.keywords = Array.isArray(obj.keywords) ? obj.keywords.join(", ") : String(obj.keywords || obj["キーワード"] || "").trim();
          fields.features = Array.isArray(obj.features) ? obj.features.join(" / ") : String(obj.features || obj.description || obj["特徴"] || "").trim();
          if (fields.title) return fields;
        }
      } catch (_) {}
    }

    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const clean = line.replace(/^[-*・\d.]+\s*/, "").replace(/\*\*/g, "");
      const m = clean.match(/^([^:：]{1,24})[:：]\s*(.+)$/);
      if (m) {
        const k = m[1].trim();
        const v = m[2].trim();
        if (/商品名|タイトル|品名|製品名|title|name/i.test(k) && !fields.title) fields.title = v;
        else if (/価格|値段|金額|price|amount/i.test(k) && !fields.price) {
          const num = v.replace(/[,，]/g, "").match(/\d+/);
          fields.price = num ? num[0] : v;
        } else if (/カテゴリ|分類|ジャンル|category/i.test(k) && !fields.category) fields.category = v;
        else if (/キーワード|タグ|検索語|keyword|tag/i.test(k) && !fields.keywords) fields.keywords = v;
        else if (/特徴|説明|ポイント|要約|キャッチ|feature|desc/i.test(k)) {
          fields.features = fields.features ? `${fields.features}\n${v}` : v;
        }
      }
    }
    if (!fields.title && lines.length > 0) {
      fields.title = lines[0].replace(/^[#*\-・\s]+/, "").slice(0, 60);
    }
    if (!fields.features) {
      fields.features = text;
    }
    return fields;
  }

  function sendRecognizedDataToAppSheet() {
    const rawText = ($("imgRecognizeOutput")?.value || "").trim();
    if (!rawText && !stateImg.workingCanvas) {
      setStudioStatus("⚠️ 先に画像を読み込むか、AI画像認識を実行してね！", false);
      return;
    }
    if (!window.myhomeAppSheetTab || typeof window.myhomeAppSheetTab.applyFromImageStudio !== "function") {
      setStudioStatus("⚠️ AppSheetプラグインがまだ読み込まれていません。", false);
      return;
    }

    const parsedFields = parseRecognitionTextForAppSheet(rawText);
    const imageMeta = {
      label: stateImg.sourceLabel || "edited_image",
      width: stateImg.workingCanvas ? stateImg.workingCanvas.width : 0,
      height: stateImg.workingCanvas ? stateImg.workingCanvas.height : 0,
      format: $("imgExportFormat")?.value || "image/png"
    };

    if (typeof window.switchTab === "function") window.switchTab("appsheet");
    else document.querySelector('.tab-btn[data-tab="appsheet"]')?.click();

    window.myhomeAppSheetTab.applyFromImageStudio({
      rawText,
      parsedFields,
      imageMeta
    });
    setStudioStatus("📱 AppSheetタブの新規追加フォームへ転記したよ！", true);
  }

    $("imgRecognizeToAppSheetBtn")?.addEventListener("click", sendRecognizedDataToAppSheet);

    $("imgRecognizeToChatBtn")?.addEventListener("click", () => {
      const txt = ($("imgRecognizeOutput")?.value || "").trim();
      if (!txt) return;
      const chatInput = $("chatInput");
      if (chatInput) chatInput.value = txt;
      if (typeof window.switchTab === "function") window.switchTab("chat");
      else document.querySelector('.tab-btn[data-tab="chat"]')?.click();
      setStudioStatus("💬 認識結果をチャット入力欄へ送ったよ", true);
    });

    syncFilterSlidersToState();
    updateMetaUI();
  }

  window.myhomeImageStudio = {
    loadImageFromDataUrl,
    loadPendingChatImageToStudio,
    exportFinalDataUrl,
    resizeWorkingCanvas,
    runImageRecognition,
    hasImage: () => Boolean(stateImg.workingCanvas),
    sendRecognizedDataToAppSheet: () => {
      const btn = document.getElementById("imgRecognizeToAppSheetBtn");
      if (btn) btn.click();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initImageStudioPlugin);
  } else {
    initImageStudioPlugin();
  }
})();
