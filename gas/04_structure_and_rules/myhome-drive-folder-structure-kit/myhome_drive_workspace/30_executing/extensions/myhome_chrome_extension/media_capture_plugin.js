/* ==================== MyHome 画面キャプチャー・WebRTC 画面共有・カメラ プラグイン (v3.9.0) ==================== */
(function () {
  let activeStream = null;
  let activeStreamMode = ""; // "screen" | "camera"
  window.myhomePendingCaptureImage = null;

  function $(id) {
    return document.getElementById(id);
  }

  function setMediaStatus(msg, isError = false) {
    const el = $("mediaCaptureStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isError ? "#c0392b" : "var(--teal-dark, #0f766e)";
  }

  function dataUrlToParts(dataUrl) {
    const match = String(dataUrl || "").match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return null;
    return {
      mimeType: match[1] || "image/png",
      base64: match[2],
      dataUrl
    };
  }

  function updateAttachedImageUI() {
    const imgObj = window.myhomePendingCaptureImage;
    const previewWrap = $("mediaCapturedPreviewWrap");
    const previewImg = $("mediaCapturedImg");
    const previewMeta = $("mediaCapturedMeta");

    const chatBar = $("chatAttachedImageBar");
    const chatThumb = $("chatAttachedImageThumb");
    const chatMeta = $("chatAttachedImageMeta");

    if (imgObj && imgObj.dataUrl) {
      if (previewWrap && previewImg) {
        previewImg.src = imgObj.dataUrl;
        previewWrap.style.display = "block";
        if (previewMeta) {
          const kb = Math.round((imgObj.base64.length * 3) / 4 / 1024);
          previewMeta.textContent = `${imgObj.label || "キャプチャ画像"} (${kb} KB)`;
        }
      }
      if (chatBar && chatThumb) {
        chatThumb.src = imgObj.dataUrl;
        chatBar.style.display = "flex";
        if (chatMeta) {
          const kb = Math.round((imgObj.base64.length * 3) / 4 / 1024);
          chatMeta.textContent = `📸 ${imgObj.label || "画像添付中"} (${kb} KB)`;
        }
      }
    } else {
      if (previewWrap) previewWrap.style.display = "none";
      if (previewImg) previewImg.removeAttribute("src");
      if (chatBar) chatBar.style.display = "none";
      if (chatThumb) chatThumb.removeAttribute("src");
    }
  }

  window.myhomeSetPendingImage = function (dataUrl, label = "キャプチャ画像") {
    const parsed = dataUrlToParts(dataUrl);
    if (!parsed) {
      setMediaStatus("⚠️ 画像データの形式が正しくありません", true);
      return false;
    }
    window.myhomePendingCaptureImage = {
      ...parsed,
      label
    };
    updateAttachedImageUI();
    return true;
  };

  window.myhomeClearPendingImage = function () {
    window.myhomePendingCaptureImage = null;
    updateAttachedImageUI();
  };

  function stopMediaStream() {
    if (activeStream) {
      try {
        activeStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      activeStream = null;
    }
    activeStreamMode = "";
    const videoEl = $("mediaVideoPreview");
    const streamCtrl = $("mediaStreamControls");
    if (videoEl) {
      videoEl.srcObject = null;
      videoEl.style.display = "none";
    }
    if (streamCtrl) {
      streamCtrl.style.display = "none";
    }
  }

  async function findTargetNormalWindowId() {
    if (!chrome || !chrome.windows || !chrome.windows.getAll) return null;
    try {
      const wins = await chrome.windows.getAll({ populate: true, windowTypes: ["normal"] });
      if (!wins || wins.length === 0) return null;
      const focused = wins.find((w) => w.focused) || wins[0];
      return focused ? focused.id : null;
    } catch (_) {
      return null;
    }
  }

  async function captureActiveTabImage() {
    setMediaStatus("📸 画面をキャプチャ中...");
    try {
      if (!chrome || !chrome.tabs || !chrome.tabs.captureVisibleTab) {
        throw new Error("chrome.tabs.captureVisibleTab が利用できません");
      }
      const winId = await findTargetNormalWindowId();
      const dataUrl = await chrome.tabs.captureVisibleTab(winId, { format: "png" });
      if (!dataUrl) throw new Error("画像データを取得できませんでした");
      window.myhomeSetPendingImage(dataUrl, "タブ画面キャプチャ");
      setMediaStatus("✅ タブ画面をキャプチャしたよ！そのまま「🔍 画像でEQ判定」やチャット送信ができるよ✨");
    } catch (err) {
      setMediaStatus(`❌ 画面キャプチャ失敗: ${err.message}（chrome:// 等の保護ページは撮影できません）`, true);
    }
  }

  async function startWebRtcStream(mode) {
    stopMediaStream();
    const popoutHint = $("mediaPopoutHintBtn");
    if (popoutHint) popoutHint.style.display = "none";

    try {
      if (!navigator.mediaDevices) {
        throw new Error("mediaDevices API が利用できません");
      }
      if (mode === "screen") {
        setMediaStatus("🖥️ 画面共有の選択ダイアログを開いています...");
        activeStream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: "always" },
          audio: false
        });
      } else {
        setMediaStatus("📷 カメラを起動しています...");
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }
      activeStreamMode = mode;

      const videoEl = $("mediaVideoPreview");
      const streamCtrl = $("mediaStreamControls");
      if (videoEl) {
        videoEl.srcObject = activeStream;
        videoEl.style.display = "block";
      }
      if (streamCtrl) {
        streamCtrl.style.display = "flex";
      }

      const tracks = activeStream.getVideoTracks();
      if (tracks && tracks[0]) {
        tracks[0].addEventListener("ended", () => {
          stopMediaStream();
          setMediaStatus("⏹ 共有/カメラを停止しました");
        });
      }

      setMediaStatus(
        mode === "screen"
          ? "✅ WebRTC 画面共有中！「📸 映像を静止画キャプチャ」で画像を取り込めるよ"
          : "✅ WebRTC カメラ起動中！「📸 映像を静止画キャプチャ」でパシャッと撮れるよ"
      );
    } catch (err) {
      stopMediaStream();
      const isPopout = new URLSearchParams(location.search).get("popout") === "1";
      const msg = err && err.message ? err.message : String(err);
      if (!isPopout && popoutHint) {
        popoutHint.style.display = "inline-block";
      }
      setMediaStatus(
        `❌ ${mode === "screen" ? "画面共有" : "カメラ"}を開始できませんでした: ${msg}${!isPopout ? "（サイドパネルでは権限ダイアログが制限されるため「🗗 小窓で開く」がおすすめです）" : ""}`,
        true
      );
    }
  }

  function snapVideoFrame() {
    const videoEl = $("mediaVideoPreview");
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      setMediaStatus("⚠️ 映像がまだ読み込まれていません", true);
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    const label = activeStreamMode === "screen" ? "画面共有スナップ" : "カメラ撮影";
    window.myhomeSetPendingImage(dataUrl, label);
    setMediaStatus(`✅ ${label}を静止画キャプチャしたよ！（${canvas.width}×${canvas.height}）`);
  }

  function downloadPendingImage() {
    const imgObj = window.myhomePendingCaptureImage;
    if (!imgObj || !imgObj.dataUrl) return;
    const a = document.createElement("a");
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    a.href = imgObj.dataUrl;
    a.download = `myhome_capture_${ts}.png`;
    a.click();
  }

  async function triggerImageEqAnalysis() {
    if (!window.myhomePendingCaptureImage) {
      setMediaStatus("⚠️ 先に画面キャプチャや撮影で画像を取り込んでね", true);
      return;
    }
    if (typeof window.myhomeAnalyzeImageWithGemi !== "function") {
      setMediaStatus("⚠️ チャット送信機能がまだ準備できていません", true);
      return;
    }
    const prompt = [
      "この画像を分析して、以下の観点で分かりやすく判定して：",
      "1. 画像に写っている内容の要点（案件情報・画面・エラー・資料など）",
      "2. EQ判定（誠実で明確＝「いい」 / 丸投げ・曖昧・搾取リスク・不備＝「わるい」／注意点）",
      "3. 次に取るべきおすすめアクション（確認すべき質問や対応案）"
    ].join("\n");
    await window.myhomeAnalyzeImageWithGemi(prompt);
  }

  function initMediaCapturePlugin() {
    const box = $("mediaCaptureBox");
    const openBtn = $("openMediaBoxBtn");
    if (openBtn && box) {
      openBtn.addEventListener("click", () => {
        const isOpen = box.style.display === "block";
        box.style.display = isOpen ? "none" : "block";
      });
    }

    $("btnCaptureTab")?.addEventListener("click", captureActiveTabImage);
    $("quickCaptureAnalyzeBtn")?.addEventListener("click", async () => {
      await captureActiveTabImage();
      if (box && box.style.display !== "block") {
        // 下の添付バーに表示されるので開かなくてもそのまま送れる
      }
    });

    $("btnShareScreen")?.addEventListener("click", () => startWebRtcStream("screen"));
    $("btnStartCamera")?.addEventListener("click", () => startWebRtcStream("camera"));
    $("btnSnapVideoFrame")?.addEventListener("click", snapVideoFrame);
    $("btnStopMediaStream")?.addEventListener("click", () => {
      stopMediaStream();
      setMediaStatus("⏹ 共有/カメラを停止しました");
    });

    $("btnPickImageFile")?.addEventListener("click", () => {
      $("mediaImageFileInput")?.click();
    });
    $("mediaImageFileInput")?.addEventListener("change", (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        window.myhomeSetPendingImage(String(reader.result || ""), file.name || "画像ファイル");
        setMediaStatus(`✅ 画像を読み込んだよ: ${file.name}`);
      };
      reader.readAsDataURL(file);
      ev.target.value = "";
    });

    $("btnAnalyzeCapturedImg")?.addEventListener("click", triggerImageEqAnalysis);
    $("chatAttachedAnalyzeBtn")?.addEventListener("click", triggerImageEqAnalysis);

    
  async function savePendingImageToDrive() {
    const imgObj = window.myhomePendingCaptureImage;
    if (!imgObj || (!imgObj.dataUrl && !imgObj.base64)) {
      setMediaStatus("⚠️ 先に画面キャプチャや撮影で画像を取り込んでね", true);
      return;
    }
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadImageToDrive !== "function") {
      setMediaStatus("⚠️ Drive保存プラグイン（drive_image_plugin）がまだ読み込まれていません", true);
      return;
    }
    const barMeta = $("chatAttachedImageMeta");
    const prevText = barMeta ? barMeta.textContent : "";
    if (barMeta) barMeta.textContent = "⏳ Googleドライブへ保存中...";
    setMediaStatus("⏳ Googleドライブへ画像を保存中...");
    try {
      const res = await window.myhomeDriveImagePlugin.uploadImageToDrive(
        imgObj.dataUrl || imgObj.base64,
        imgObj.mimeType || "image/png"
      );
      setMediaStatus(`✅ Driveへ保存したよ: ${res.name} (ID: ${res.id})`);
      if (barMeta) barMeta.textContent = `✅ Drive保存済: ${res.name}`;
      if (typeof window.myhomeDriveImagePlugin.listDriveImages === "function") {
        window.myhomeDriveImagePlugin.listDriveImages().catch(() => {});
      }
    } catch (err) {
      setMediaStatus(`❌ Drive保存失敗: ${err.message}`, true);
      if (barMeta) barMeta.textContent = prevText || "📸 画像添付中";
    }
  }


  const SLIDE_ID_STORAGE_KEY = "myhome_webrtc_slide_id_v1";
  const SLIDES_API_BASE = "https://slides.googleapis.com/v1/presentations";
  const DRIVE_FILES_API_BASE = "https://www.googleapis.com/drive/v3/files";

  function extractPresentationId(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    const m = val.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : val;
  }

  function updateSlideLinkUI(presentationId) {
    const id = extractPresentationId(presentationId);
    const idInp = $("mediaSlideIdInput");
    const openLink = $("mediaSlideOpenLink");
    if (idInp && id && idInp.value.trim() !== id) {
      idInp.value = id;
    }
    if (id) {
      try { localStorage.setItem(SLIDE_ID_STORAGE_KEY, id); } catch (_) {}
      if (openLink) {
        openLink.href = `https://docs.google.com/presentation/d/${encodeURIComponent(id)}/edit`;
        openLink.style.display = "inline";
      }
    } else if (openLink) {
      openLink.style.display = "none";
      openLink.removeAttribute("href");
    }
  }

  async function captureBestFrame(labelHint = "") {
    const videoEl = $("mediaVideoPreview");
    const hasWebRtc = Boolean(
      activeStream &&
      activeStream.active &&
      activeStream.getVideoTracks().some((t) => t.readyState === "live") &&
      videoEl &&
      videoEl.videoWidth > 0 &&
      videoEl.videoHeight > 0
    );
    if (hasWebRtc) {
      const canvas = document.createElement("canvas");
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      const modeLabel = activeStreamMode === "screen" ? "WebRTCデスクトップ共有" : "WebRTCカメラ";
      const finalLabel = labelHint ? `${labelHint} (${modeLabel})` : modeLabel;
      window.myhomeSetPendingImage(dataUrl, finalLabel);
      setMediaStatus(`✅ ${modeLabel}を静止画キャプチャしたよ！（${canvas.width}×${canvas.height}）`);
      return {
        dataUrl,
        mimeType: "image/png",
        source: activeStreamMode === "screen" ? "webrtc_screen" : "webrtc_camera",
        label: finalLabel,
        width: canvas.width,
        height: canvas.height
      };
    }

    if (!chrome || !chrome.tabs || !chrome.tabs.captureVisibleTab) {
      throw new Error("chrome.tabs.captureVisibleTab が利用できません");
    }
    const winId = await findTargetNormalWindowId();
    const dataUrl = await chrome.tabs.captureVisibleTab(winId, { format: "png" });
    if (!dataUrl) throw new Error("タブ画面の画像データを取得できませんでした");
    const finalLabel = labelHint ? `${labelHint} (タブ画面)` : "タブ画面キャプチャ";
    window.myhomeSetPendingImage(dataUrl, finalLabel);
    setMediaStatus("✅ タブ画面をキャプチャしたよ！");
    return {
      dataUrl,
      mimeType: "image/png",
      source: "visible_tab",
      label: finalLabel
    };
  }

  async function appendPendingImageToSlide(overrideOpts = {}) {
    const imgObj = (overrideOpts && overrideOpts.dataUrl)
      ? { dataUrl: overrideOpts.dataUrl, label: overrideOpts.label || "自動キャプチャ" }
      : window.myhomePendingCaptureImage;
    if (!imgObj || (!imgObj.dataUrl && !imgObj.base64)) {
      if (!overrideOpts || !overrideOpts.silent) {
        setMediaStatus("⚠️ 先に画面キャプチャや撮影で画像を取り込んでね", true);
      }
      return null;
    }
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      setMediaStatus("⚠️ OAuth2認証プラグイン（gas_api_plugin）が準備できていません", true);
      return null;
    }
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadImageToDrive !== "function") {
      setMediaStatus("⚠️ Drive保存プラグイン（drive_image_plugin）がまだ読み込まれていません", true);
      return null;
    }

    const barMeta = $("chatAttachedImageMeta");
    const prevBarText = barMeta ? barMeta.textContent : "";
    const setBusy = (msg) => {
      setMediaStatus(msg);
      if (barMeta) barMeta.textContent = msg;
    };

    let driveFileId = "";
    let tempPermId = "";
    let token = "";

    try {
      setBusy("🔑 Google認証トークンを確認中...");
      token = await window.myhomeGasApi.getAccessToken(false);

      setBusy("☁️ キャプチャ画像をDriveへアップロード中...");
      const tsLabel = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const uploaded = await window.myhomeDriveImagePlugin.uploadImageToDrive(
        imgObj.dataUrl || imgObj.base64,
        imgObj.mimeType || "image/png",
        `myhome_slide_cap_${tsLabel}.png`
      );
      driveFileId = uploaded.id;

      // Slides API が画像URLを読み込めるように一時的に anyone reader 権限を付与
      const permResp = await fetch(`${DRIVE_FILES_API_BASE}/${encodeURIComponent(driveFileId)}/permissions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ role: "reader", type: "anyone" })
      });
      if (permResp.ok) {
        const permData = await permResp.json().catch(() => ({}));
        tempPermId = permData.id || "";
      }

      const idInp = $("mediaSlideIdInput");
      const titleInp = $("mediaSlideTitleInput");
      const captionInp = $("mediaSlideCaptionInput");
      const chatInp = $("chatInput");

      let presId = extractPresentationId(
        overrideOpts.presentationId !== undefined
          ? overrideOpts.presentationId
          : (idInp ? idInp.value : "")
      );

      let pageW = 9144000; // 720pt in EMU
      let pageH = 5143500; // 405pt in EMU
      let existingSlidesCount = 0;

      if (!presId) {
        setBusy("🎞️ 新しいGoogleスライドを作成中...");
        const today = new Date().toISOString().slice(0, 10);
        const createResp = await fetch(SLIDES_API_BASE, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ title: `📖 MyHome 自動マニュアル (${today})` })
        });
        const createData = await createResp.json().catch(() => ({}));
        if (!createResp.ok || !createData.presentationId) {
          throw new Error(createData.error ? `${createData.error.code}: ${createData.error.message}` : `スライド作成失敗 HTTP ${createResp.status}`);
        }
        presId = createData.presentationId;
        if (createData.pageSize && createData.pageSize.width && createData.pageSize.height) {
          pageW = createData.pageSize.width.magnitude || pageW;
          pageH = createData.pageSize.height.magnitude || pageH;
        }
        existingSlidesCount = Array.isArray(createData.slides) ? createData.slides.length : 1;
        updateSlideLinkUI(presId);
      } else {
        setBusy("🎞️ 既存スライドの情報を取得中...");
        const getResp = await fetch(`${SLIDES_API_BASE}/${encodeURIComponent(presId)}?fields=pageSize,slides(objectId)`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const getData = await getResp.json().catch(() => ({}));
        if (!getResp.ok) {
          throw new Error(getData.error ? `${getData.error.code}: ${getData.error.message}` : `スライド取得失敗 HTTP ${getResp.status}`);
        }
        if (getData.pageSize && getData.pageSize.width && getData.pageSize.height) {
          pageW = getData.pageSize.width.magnitude || pageW;
          pageH = getData.pageSize.height.magnitude || pageH;
        }
        existingSlidesCount = Array.isArray(getData.slides) ? getData.slides.length : 0;
        updateSlideLinkUI(presId);
      }

      const nextSlideNo = existingSlidesCount + 1;
      const stepTitle = String(
        overrideOpts.title !== undefined
          ? overrideOpts.title
          : ((titleInp && titleInp.value.trim()) || `ステップ ${nextSlideNo}: ${imgObj.label || "画面キャプチャ"}`)
      ).trim();

      const stepCaption = String(
        overrideOpts.caption !== undefined
          ? overrideOpts.caption
          : ((captionInp && captionInp.value.trim()) || (chatInp && chatInp.value.trim()) || "")
      ).trim();

      const uid = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const slideObjId = `myhome_cap_slide_${uid}`;
      const titleBoxId = `myhome_cap_title_${uid}`;
      const imageObjId = `myhome_cap_img_${uid}`;
      const noteBoxId = `myhome_cap_note_${uid}`;

      const ptToEmu = 12700;
      const marginX = 24 * ptToEmu;
      const topHeaderY = 14 * ptToEmu;
      const headerH = 34 * ptToEmu;
      const contentY = 56 * ptToEmu;
      const contentH = Math.max(100 * ptToEmu, pageH - contentY - 20 * ptToEmu);

      const imageUrl = `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveFileId)}`;
      const imgMaxW = stepCaption ? Math.round(pageW * 0.58) : (pageW - marginX * 2);

      const requests = [
        {
          createSlide: {
            objectId: slideObjId,
            slideLayoutReference: { predefinedLayout: "BLANK" }
          }
        },
        {
          createShape: {
            objectId: titleBoxId,
            shapeType: "TEXT_BOX",
            elementProperties: {
              pageObjectId: slideObjId,
              size: {
                width: { magnitude: pageW - marginX * 2, unit: "EMU" },
                height: { magnitude: headerH, unit: "EMU" }
              },
              transform: {
                scaleX: 1,
                scaleY: 1,
                translateX: marginX,
                translateY: topHeaderY,
                unit: "EMU"
              }
            }
          }
        },
        {
          insertText: {
            objectId: titleBoxId,
            insertionIndex: 0,
            text: stepTitle
          }
        },
        {
          updateTextStyle: {
            objectId: titleBoxId,
            style: { bold: true, fontSize: { magnitude: 18, unit: "PT" } },
            textRange: { type: "ALL" },
            fields: "bold,fontSize"
          }
        },
        {
          createImage: {
            objectId: imageObjId,
            url: imageUrl,
            elementProperties: {
              pageObjectId: slideObjId,
              size: {
                width: { magnitude: imgMaxW, unit: "EMU" },
                height: { magnitude: contentH, unit: "EMU" }
              },
              transform: {
                scaleX: 1,
                scaleY: 1,
                translateX: marginX,
                translateY: contentY,
                unit: "EMU"
              }
            }
          }
        }
      ];

      if (stepCaption) {
        const noteX = Math.round(pageW * 0.63);
        const noteW = Math.max(120 * ptToEmu, pageW - noteX - marginX);
        requests.push(
          {
            createShape: {
              objectId: noteBoxId,
              shapeType: "TEXT_BOX",
              elementProperties: {
                pageObjectId: slideObjId,
                size: {
                  width: { magnitude: noteW, unit: "EMU" },
                  height: { magnitude: contentH, unit: "EMU" }
                },
                transform: {
                  scaleX: 1,
                  scaleY: 1,
                  translateX: noteX,
                  translateY: contentY,
                  unit: "EMU"
                }
              }
            }
          },
          {
            insertText: {
              objectId: noteBoxId,
              insertionIndex: 0,
              text: stepCaption
            }
          },
          {
            updateTextStyle: {
              objectId: noteBoxId,
              style: { fontSize: { magnitude: 13, unit: "PT" } },
              textRange: { type: "ALL" },
              fields: "fontSize"
            }
          }
        );
      }

      setBusy("🎞️ スライドへ画像と解説を挿入中...");
      const batchResp = await fetch(`${SLIDES_API_BASE}/${encodeURIComponent(presId)}:batchUpdate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ requests })
      });
      const batchData = await batchResp.json().catch(() => ({}));
      if (!batchResp.ok) {
        throw new Error(batchData.error ? `${batchData.error.code}: ${batchData.error.message}` : `スライド挿入失敗 HTTP ${batchResp.status}`);
      }

      const presUrl = `https://docs.google.com/presentation/d/${encodeURIComponent(presId)}/edit`;
      setMediaStatus(`✅ スライド ${nextSlideNo} 枚目を追加したよ！（「スライドを開く↗」から確認できます）`);
      if (barMeta) {
        barMeta.textContent = `✅ スライド ${nextSlideNo}枚目追加済`;
      }
      updateSlideLinkUI(presId);

      return {
        ok: true,
        presentationId: presId,
        presentationUrl: presUrl,
        slideCount: nextSlideNo,
        driveFileId
      };
    } catch (err) {
      setMediaStatus(`❌ スライド追加失敗: ${err.message}`, true);
      if (barMeta) barMeta.textContent = prevBarText || "📸 画像添付中";
      return null;
    } finally {
      // 一時付与した anyone 権限を安全のため削除
      if (driveFileId && tempPermId && token) {
        fetch(`${DRIVE_FILES_API_BASE}/${encodeURIComponent(driveFileId)}/permissions/${encodeURIComponent(tempPermId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => {});
      }
    }
  }

  window.myhomeAppendCaptureToSlide = appendPendingImageToSlide;
  window.myhomeMediaCapture = {
    hasActiveWebRtc: () => Boolean(activeStream && activeStream.active && activeStream.getVideoTracks().some((t) => t.readyState === "live")),
    getWebRtcMode: () => activeStreamMode,
    startScreenShare: () => startWebRtcStream("screen"),
    startCamera: () => startWebRtcStream("camera"),
    stopStream: stopMediaStream,
    captureBestFrame,
    appendToSlide: appendPendingImageToSlide
  };

    $("btnSaveCapturedToDrive")?.addEventListener("click", savePendingImageToDrive);
    $("btnAppendCapturedToSlide")?.addEventListener("click", () => appendPendingImageToSlide());
    $("chatAttachedAppendSlideBtn")?.addEventListener("click", () => appendPendingImageToSlide());
    try {
      const savedSlideId = localStorage.getItem(SLIDE_ID_STORAGE_KEY) || "";
      if (savedSlideId) updateSlideLinkUI(savedSlideId);
    } catch (_) {}
    $("mediaSlideIdInput")?.addEventListener("change", (ev) => {
      updateSlideLinkUI(ev.target.value);
    });
    $("chatAttachedSaveDriveBtn")?.addEventListener("click", savePendingImageToDrive);
    $("btnDownloadCapturedImg")?.addEventListener("click", downloadPendingImage);
    $("btnClearCapturedImg")?.addEventListener("click", () => {
      window.myhomeClearPendingImage();
      setMediaStatus("🗑️ 添付画像をクリアしました");
    });
    $("chatAttachedClearBtn")?.addEventListener("click", () => {
      window.myhomeClearPendingImage();
      setMediaStatus("🗑️ 添付画像をクリアしました");
    });

    $("mediaPopoutHintBtn")?.addEventListener("click", () => {
      const popBtn = $("popoutBtn");
      if (popBtn && !popBtn.disabled) {
        popBtn.click();
      } else if (chrome && chrome.windows && chrome.windows.create) {
        chrome.windows.create({
          url: chrome.runtime.getURL("sidepanel.html?popout=1"),
          type: "popup",
          width: 480,
          height: 820
        });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMediaCapturePlugin);
  } else {
    initMediaCapturePlugin();
  }
})();
