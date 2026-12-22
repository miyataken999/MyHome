/**
 * 🌐 MyHome マルチ環境 自動判定＆互換シム (v4.2.9)
 * - Chrome拡張内: 本物の chrome.* API をそのまま使用
 * - GAS / GSS (google.script.run): GAS連携 + localStorage で透過エミュレート
 * - VS Code / Cursor (acquireVsCodeApi): Webview state + postMessage 連携
 * - Electron (electronAPI): IPC / localStorage 連携
 * - 通常ブラウザHTML / 他拡張iframe: localStorage / window.open / parent.postMessage で透過エミュレート
 */
(function (global) {
  const IS_CHROME_EXT = !!(global.chrome && global.chrome.runtime && global.chrome.runtime.id);
  const IS_VSCODE = typeof global.acquireVsCodeApi === "function";
  const IS_ELECTRON = !!(
    global.electronAPI ||
    (global.navigator && global.navigator.userAgent && global.navigator.userAgent.includes("Electron"))
  );
  const IS_GAS = !!(global.google && global.google.script && global.google.script.run);
  const IS_IN_IFRAME = global.self !== global.top;

  const envType = IS_CHROME_EXT
    ? "chrome_ext"
    : IS_GAS
    ? "gas_gss"
    : IS_VSCODE
    ? "vscode_cursor"
    : IS_ELECTRON
    ? "electron"
    : "browser_html";

  const envLabels = {
    chrome_ext: "🧩 Chrome拡張",
    gas_gss: "📊 GAS/GSS",
    vscode_cursor: "💻 VSCode/Cursor",
    electron: "⚡ Electron",
    browser_html: "🌐 HTML単体"
  };

  const vscodeApi = IS_VSCODE ? global.acquireVsCodeApi() : null;

  global.MyHomeEnv = {
    env: envType,
    label: envLabels[envType] || envType,
    isExtension: IS_CHROME_EXT,
    isGas: IS_GAS,
    isVsCode: IS_VSCODE,
    isElectron: IS_ELECTRON,
    isBrowserHtml: !IS_CHROME_EXT,
    isInIframe: IS_IN_IFRAME
  };

  function updateEnvPill() {
    const el = global.document && global.document.getElementById("pillEnv");
    if (!el) return;
    el.textContent = global.MyHomeEnv.label;
    el.title = `実行環境: ${envType}${IS_IN_IFRAME ? " (iframe内)" : ""}`;
    el.classList.add("ok");
  }

  if (global.document) {
    if (global.document.readyState === "loading") {
      global.document.addEventListener("DOMContentLoaded", updateEnvPill);
    } else {
      updateEnvPill();
    }
  }

  // 本物のChrome拡張環境なら chrome.* シムは不要
  if (IS_CHROME_EXT) {
    console.info("🧩 [MyHomeEnv] Chrome拡張モードで起動");
    return;
  }

  console.info(`🌐 [MyHomeEnv] ${envType} モードを検知 → HTML互換シムを注入します`);

  const STORAGE_PREFIX = "myhome_html_shim_";

  function makeEventStub() {
    const listeners = new Set();
    return {
      addListener(fn) { if (typeof fn === "function") listeners.add(fn); },
      removeListener(fn) { listeners.delete(fn); },
      hasListener(fn) { return listeners.has(fn); },
      _emit(...args) { listeners.forEach((fn) => { try { fn(...args); } catch (_) {} }); }
    };
  }

  function callParentBridge(action, payload = {}) {
    return new Promise((resolve) => {
      if (IS_VSCODE && vscodeApi) {
        vscodeApi.postMessage({ type: "MYHOME_EXT_BRIDGE", action, payload });
        resolve({ ok: true, via: "vscode" });
        return;
      }
      if (IS_ELECTRON && global.electronAPI && typeof global.electronAPI.invoke === "function") {
        Promise.resolve(global.electronAPI.invoke(action, payload))
          .then((res) => resolve(res))
          .catch(() => resolve({ ok: false, reason: "electron_error" }));
        return;
      }
      if (!IS_IN_IFRAME) {
        resolve({ ok: false, reason: "no_parent_bridge" });
        return;
      }
      const reqId = "extshim_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
      const timer = setTimeout(() => {
        global.removeEventListener("message", onMsg);
        resolve({ ok: false, reason: "timeout" });
      }, 3000);

      function onMsg(e) {
        if (e.data && e.data.reqId === reqId) {
          clearTimeout(timer);
          global.removeEventListener("message", onMsg);
          resolve(e.data.result || { ok: true });
        }
      }
      global.addEventListener("message", onMsg);
      try {
        global.parent.postMessage({ type: "MYHOME_EXT_BRIDGE", reqId, action, payload }, "*");
      } catch (_) {
        clearTimeout(timer);
        global.removeEventListener("message", onMsg);
        resolve({ ok: false, reason: "postMessage_failed" });
      }
    });
  }

  const onChangedStub = makeEventStub();

  function readStorageValue(k) {
    if (IS_VSCODE && vscodeApi) {
      const st = vscodeApi.getState() || {};
      if (Object.prototype.hasOwnProperty.call(st, k)) return st[k];
    }
    try {
      const raw = global.localStorage.getItem(STORAGE_PREFIX + k);
      if (raw === null) return undefined;
      try { return JSON.parse(raw); } catch (_) { return raw; }
    } catch (_) {
      return undefined;
    }
  }

  function writeStorageValue(k, v) {
    if (IS_VSCODE && vscodeApi) {
      const st = vscodeApi.getState() || {};
      vscodeApi.setState({ ...st, [k]: v });
    }
    try {
      global.localStorage.setItem(STORAGE_PREFIX + k, JSON.stringify(v));
    } catch (_) {}
  }

  const storageArea = {
    get(keys, cb) {
      const out = {};
      let keyList = [];
      if (Array.isArray(keys)) {
        keyList = keys;
      } else if (typeof keys === "string") {
        keyList = [keys];
      } else if (keys && typeof keys === "object") {
        keyList = Object.keys(keys);
        Object.assign(out, keys);
      } else {
        try {
          for (let i = 0; i < global.localStorage.length; i++) {
            const lk = global.localStorage.key(i);
            if (lk && lk.startsWith(STORAGE_PREFIX)) {
              keyList.push(lk.slice(STORAGE_PREFIX.length));
            }
          }
        } catch (_) {}
      }
      keyList.forEach((k) => {
        const val = readStorageValue(k);
        if (val !== undefined) out[k] = val;
      });
      if (typeof cb === "function") setTimeout(() => cb(out), 0);
      return Promise.resolve(out);
    },
    set(items, cb) {
      const changes = {};
      Object.entries(items || {}).forEach(([k, v]) => {
        const oldValue = readStorageValue(k);
        writeStorageValue(k, v);
        changes[k] = { oldValue, newValue: v };
      });
      onChangedStub._emit(changes, "local");
      if (typeof cb === "function") setTimeout(() => cb(), 0);
      return Promise.resolve();
    },
    remove(keys, cb) {
      const list = Array.isArray(keys) ? keys : [keys];
      list.forEach((k) => {
        try { global.localStorage.removeItem(STORAGE_PREFIX + k); } catch (_) {}
      });
      if (typeof cb === "function") setTimeout(() => cb(), 0);
      return Promise.resolve();
    },
    clear(cb) {
      try {
        const toDel = [];
        for (let i = 0; i < global.localStorage.length; i++) {
          const lk = global.localStorage.key(i);
          if (lk && lk.startsWith(STORAGE_PREFIX)) toDel.push(lk);
        }
        toDel.forEach((lk) => global.localStorage.removeItem(lk));
      } catch (_) {}
      if (typeof cb === "function") setTimeout(() => cb(), 0);
      return Promise.resolve();
    }
  };

  const shimChrome = global.chrome || {};

  shimChrome.storage = shimChrome.storage || {
    local: storageArea,
    sync: storageArea,
    onChanged: onChangedStub
  };

  const currentTabStub = () => ({
    id: 1,
    windowId: 1,
    active: true,
    title: (global.document && global.document.title) || "Myホーム HTML",
    url: global.location ? global.location.href : ""
  });

  shimChrome.tabs = shimChrome.tabs || {
    onActivated: makeEventStub(),
    onUpdated: makeEventStub(),
    async query(q, cb) {
      const viaParent = await callParentBridge("tabs.query", q);
      const res = viaParent && Array.isArray(viaParent.tabs) ? viaParent.tabs : [currentTabStub()];
      if (typeof cb === "function") cb(res);
      return res;
    },
    async get(tabId, cb) {
      const t = currentTabStub();
      t.id = tabId || 1;
      if (typeof cb === "function") cb(t);
      return t;
    },
    async create(opts, cb) {
      const url = opts && opts.url ? opts.url : "";
      const viaParent = await callParentBridge("tabs.create", opts);
      let tab = viaParent && viaParent.tab ? viaParent.tab : { id: Date.now(), url };
      if (!(viaParent && viaParent.ok) && url) {
        global.open(url, "_blank", "noopener");
      }
      if (typeof cb === "function") cb(tab);
      return tab;
    },
    async update(tabId, props, cb) {
      if (props && props.url) global.open(props.url, "_blank", "noopener");
      const tab = { id: tabId, ...props };
      if (typeof cb === "function") cb(tab);
      return tab;
    },
    async remove(tabId, cb) {
      if (typeof cb === "function") cb();
    },
    async captureVisibleTab(winId, opts, cb) {
      const viaParent = await callParentBridge("tabs.captureVisibleTab", { winId, opts });
      const dataUrl = (viaParent && viaParent.dataUrl) || "";
      if (typeof cb === "function") cb(dataUrl);
      return dataUrl;
    }
  };

  shimChrome.windows = shimChrome.windows || {
    async getAll(opts, cb) {
      const wins = [{ id: 1, focused: true, type: "normal", tabs: [currentTabStub()] }];
      if (typeof cb === "function") cb(wins);
      return wins;
    },
    async update(winId, props, cb) {
      const w = { id: winId, ...props };
      if (typeof cb === "function") cb(w);
      return w;
    },
    async create(opts, cb) {
      if (opts && opts.url) global.open(opts.url, "_blank", "noopener,width=460,height=780");
      const w = { id: Date.now() };
      if (typeof cb === "function") cb(w);
      return w;
    }
  };

  shimChrome.runtime = shimChrome.runtime || {
    id: null,
    lastError: null,
    onMessage: makeEventStub(),
    getManifest: () => ({ name: "Myホーム コンソール (HTML互換モード)", version: "4.2.9" }),
    getURL: (path) => {
      try { return new URL(path, global.location.href).href; } catch (_) { return path; }
    },
    sendMessage: (msg, cb) => callParentBridge("runtime.sendMessage", msg).then((r) => {
      if (typeof cb === "function") cb(r);
      return r;
    })
  };

  shimChrome.scripting = shimChrome.scripting || {
    executeScript: async (opts) => {
      const viaParent = await callParentBridge("scripting.executeScript", opts);
      return Array.isArray(viaParent?.results) ? viaParent.results : [];
    }
  };

  shimChrome.history = shimChrome.history || {
    search: async (q) => {
      const viaParent = await callParentBridge("history.search", q);
      return Array.isArray(viaParent?.items) ? viaParent.items : [];
    }
  };

  shimChrome.identity = shimChrome.identity || {
    getAuthToken: (opts, cb) => {
      if (typeof cb === "function") cb(null);
      return Promise.resolve(null);
    }
  };

  global.chrome = shimChrome;
  global.MyHomeExtBridge = { callParentBridge, envType };
})(window);
