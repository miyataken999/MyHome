/* ==================== 🗄️ 全DB管理（DuckDB → SQLite 変換・全DB一括DL ＆ インポート）(v4.0.67) ==================== */
(function initDbAdminPlugin() {
  const PAGE_SIZE = 4096;
  const CSV_TABLES_KEY = "myhome_ext_csv_tables_v25";
  const CONFIG_STORAGE_KEY = "myhome_ext_config_v2";
  const SECRET_CONFIG_FIELDS = [
    "geminiKey",
    "sbKey",
    "ghToken",
    "hfToken",
    "n8nApiKey",
    "gasClientSecret",
    "gasRefreshToken",
    "oauthClientSecret",
    "oauthRefreshToken"
  ];
  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder("utf-8");

  function $(id) {
    return document.getElementById(id);
  }

  function setDbStatus(msg, ok = null) {
    const el = $("dbAdminStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  // ==================== Pure-JS SQLite3 Binary Codec ====================
  function writeVarint(buf, val) {
    let v = BigInt(val);
    if (v < 0n) v = BigInt.asUintN(64, v);
    if (v <= 0x7fn) {
      buf.push(Number(v));
      return;
    }
    if (v > 0x00ffffffffffffffn) {
      const bytes = [Number(v & 0xffn)];
      v >>= 8n;
      for (let i = 0; i < 8; i++) {
        bytes.push(Number(v & 0x7fn) | 0x80);
        v >>= 7n;
      }
      for (let i = bytes.length - 1; i >= 0; i--) buf.push(bytes[i]);
      return;
    }
    const bytes = [Number(v & 0x7fn)];
    v >>= 7n;
    while (v > 0n) {
      bytes.push(Number(v & 0x7fn) | 0x80);
      v >>= 7n;
    }
    for (let i = bytes.length - 1; i >= 0; i--) buf.push(bytes[i]);
  }

  function inferColAffinity(rows, col) {
    let seenInt = false;
    let seenReal = false;
    let seenText = false;
    for (let i = 0; i < rows.length; i++) {
      const v = rows[i] && typeof rows[i] === "object" ? rows[i][col] : rows[i];
      if (v === null || v === undefined || v === "") continue;
      if (typeof v === "number" && Number.isFinite(v)) {
        if (Number.isInteger(v)) seenInt = true;
        else seenReal = true;
      } else if (typeof v === "boolean") {
        seenInt = true;
      } else {
        seenText = true;
        break;
      }
    }
    if (seenText) return "TEXT";
    if (seenReal) return "REAL";
    if (seenInt) return "INTEGER";
    return "TEXT";
  }

  function encodeRecord(values, affinities = null) {
    const header = [];
    const body = [];
    const types = [];
    for (let i = 0; i < values.length; i++) {
      let val = values[i];
      const aff = affinities && affinities[i] ? affinities[i] : "TEXT";
      if (val === null || val === undefined) {
        types.push(0);
        continue;
      }
      if (aff === "TEXT") {
        const str = typeof val === "object" ? JSON.stringify(val) : String(val);
        const bytes = textEncoder.encode(str);
        types.push(13 + bytes.length * 2);
        for (let b = 0; b < bytes.length; b++) body.push(bytes[b]);
        continue;
      }
      if (typeof val === "boolean") {
        types.push(val ? 9 : 8);
      } else if (typeof val === "number" && Number.isFinite(val)) {
        if (Number.isInteger(val) && val >= -2147483648 && val <= 2147483647) {
          if (val === 0) types.push(8);
          else if (val === 1) types.push(9);
          else if (val >= -128 && val <= 127) {
            types.push(1);
            body.push(val & 0xff);
          } else if (val >= -32768 && val <= 32767) {
            types.push(2);
            body.push((val >> 8) & 0xff, val & 0xff);
          } else {
            types.push(4);
            body.push((val >> 24) & 0xff, (val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff);
          }
        } else {
          types.push(7);
          const ab = new ArrayBuffer(8);
          new DataView(ab).setFloat64(0, val, false);
          const u8 = new Uint8Array(ab);
          for (let b = 0; b < 8; b++) body.push(u8[b]);
        }
      } else {
        const str = typeof val === "object" ? JSON.stringify(val) : String(val);
        const bytes = textEncoder.encode(str);
        types.push(13 + bytes.length * 2);
        for (let b = 0; b < bytes.length; b++) body.push(bytes[b]);
      }
    }
    const typeBytes = [];
    for (const t of types) writeVarint(typeBytes, t);
    let hdrLen = 1 + typeBytes.length;
    if (hdrLen > 127) {
      const tmp = [];
      writeVarint(tmp, hdrLen + 1);
      hdrLen = tmp.length + typeBytes.length;
    }
    writeVarint(header, hdrLen);
    for (const tb of typeBytes) header.push(tb);
    const out = new Uint8Array(header.length + body.length);
    out.set(header, 0);
    out.set(body, header.length);
    return out;
  }

  function buildSqliteBytes(tables) {
    const pages = [];
    function allocPage() {
      const p = new Uint8Array(PAGE_SIZE);
      pages.push(p);
      return { pageNo: pages.length, data: p };
    }
    const page1 = allocPage();

    function writeLeafTablePage(pageObj, headerOffset, cells) {
      const p = pageObj.data;
      const dv = new DataView(p.buffer);
      p[headerOffset + 0] = 0x0d;
      dv.setUint16(headerOffset + 1, 0, false);
      dv.setUint16(headerOffset + 3, cells.length, false);
      dv.setUint8(headerOffset + 7, 0);

      let contentOffset = PAGE_SIZE;
      const ptrStart = headerOffset + 8;
      const maxLocal = PAGE_SIZE - 35;

      for (let i = 0; i < cells.length; i++) {
        const { rowid, payload } = cells[i];
        const cellMeta = [];
        writeVarint(cellMeta, payload.length);
        writeVarint(cellMeta, rowid);

        let localPayload = payload;
        let overflowPageNo = 0;

        if (payload.length > maxLocal) {
          const minLocal = Math.floor(((PAGE_SIZE - 12) * 32) / 255) - 23;
          const k = minLocal + ((payload.length - minLocal) % (PAGE_SIZE - 4));
          const localSize = k <= maxLocal ? k : minLocal;
          localPayload = payload.subarray(0, localSize);

          let offset = localSize;
          let prevOvPage = null;
          while (offset < payload.length) {
            const ov = allocPage();
            const chunk = payload.subarray(offset, Math.min(payload.length, offset + PAGE_SIZE - 4));
            ov.data.set(chunk, 4);
            if (prevOvPage) {
              new DataView(prevOvPage.data.buffer).setUint32(0, ov.pageNo, false);
            } else {
              overflowPageNo = ov.pageNo;
            }
            prevOvPage = ov;
            offset += chunk.length;
          }
        }

        const totalCellLen = cellMeta.length + localPayload.length + (overflowPageNo ? 4 : 0);
        contentOffset -= totalCellLen;
        let pos = contentOffset;
        p.set(cellMeta, pos);
        pos += cellMeta.length;
        p.set(localPayload, pos);
        pos += localPayload.length;
        if (overflowPageNo) {
          dv.setUint32(pos, overflowPageNo, false);
        }
        dv.setUint16(ptrStart + i * 2, contentOffset, false);
      }
      dv.setUint16(headerOffset + 5, contentOffset === 65536 ? 0 : contentOffset, false);
    }

    function writeInteriorTablePage(pageObj, headerOffset, childEntries, rightMostPageNo) {
      const p = pageObj.data;
      const dv = new DataView(p.buffer);
      p[headerOffset + 0] = 0x05;
      dv.setUint16(headerOffset + 1, 0, false);
      dv.setUint16(headerOffset + 3, childEntries.length, false);
      dv.setUint32(headerOffset + 8, rightMostPageNo, false);

      let contentOffset = PAGE_SIZE;
      const ptrStart = headerOffset + 12;
      for (let i = 0; i < childEntries.length; i++) {
        const { leftChildPageNo, keyRowid } = childEntries[i];
        const keyBytes = [];
        writeVarint(keyBytes, keyRowid);
        const cellLen = 4 + keyBytes.length;
        contentOffset -= cellLen;
        dv.setUint32(contentOffset, leftChildPageNo, false);
        p.set(keyBytes, contentOffset + 4);
        dv.setUint16(ptrStart + i * 2, contentOffset, false);
      }
      dv.setUint16(headerOffset + 5, contentOffset, false);
    }

    function buildTableBTree(allCells, isPage1 = false) {
      const headerOffset = isPage1 ? 100 : 0;
      const maxLocal = PAGE_SIZE - 35;

      function estimateCellSpace(payloadLen, rowid) {
        const meta = [];
        writeVarint(meta, payloadLen);
        writeVarint(meta, rowid);
        return 2 + meta.length + (payloadLen > maxLocal ? maxLocal : payloadLen);
      }

      const availSingle = PAGE_SIZE - headerOffset - 8;
      let totalNeeded = 0;
      for (const c of allCells) totalNeeded += estimateCellSpace(c.payload.length, c.rowid);

      if (totalNeeded <= availSingle) {
        const leaf = isPage1 ? page1 : allocPage();
        writeLeafTablePage(leaf, headerOffset, allCells);
        return leaf.pageNo;
      }

      const leafBatches = [];
      let curBatch = [];
      let curUsed = 0;
      const availLeaf = PAGE_SIZE - 8 - 16;
      for (const c of allCells) {
        const sz = estimateCellSpace(c.payload.length, c.rowid);
        if (curBatch.length > 0 && curUsed + sz > availLeaf) {
          leafBatches.push(curBatch);
          curBatch = [];
          curUsed = 0;
        }
        curBatch.push(c);
        curUsed += sz;
      }
      if (curBatch.length > 0) leafBatches.push(curBatch);

      let levelNodes = leafBatches.map((batch) => {
        const leaf = allocPage();
        writeLeafTablePage(leaf, 0, batch);
        return { pageNo: leaf.pageNo, maxRowid: batch[batch.length - 1].rowid };
      });

      while (levelNodes.length > 1) {
        const nextLevel = [];
        const maxKeysPerInterior = 250;
        for (let i = 0; i < levelNodes.length; i += maxKeysPerInterior + 1) {
          const slice = levelNodes.slice(i, i + maxKeysPerInterior + 1);
          if (slice.length === 1 && nextLevel.length === 0 && i === 0) {
            nextLevel.push(slice[0]);
            continue;
          }
          const isRoot = (i === 0 && slice.length === levelNodes.length);
          const nodePage = (isRoot && isPage1) ? page1 : allocPage();
          const hOff = (isRoot && isPage1) ? 100 : 0;
          const entries = slice.slice(0, -1).map((n) => ({ leftChildPageNo: n.pageNo, keyRowid: n.maxRowid }));
          const rightMost = slice[slice.length - 1].pageNo;
          writeInteriorTablePage(nodePage, hOff, entries, rightMost);
          nextLevel.push({ pageNo: nodePage.pageNo, maxRowid: slice[slice.length - 1].maxRowid });
        }
        levelNodes = nextLevel;
      }

      return levelNodes[0].pageNo;
    }

    const masterCells = [];
    let masterRowid = 1;

    for (const tbl of tables) {
      const safeName = String(tbl.name || "table").replace(/"/g, '""');
      const cols = Array.isArray(tbl.columns) && tbl.columns.length ? tbl.columns : ["value"];
      const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
      const affinities = cols.map((c) => inferColAffinity(rows, c));
      const colDefs = cols.map((c, idx) => `"${String(c).replace(/"/g, '""')}" ${affinities[idx]}`).join(", ");
      const createSql = `CREATE TABLE "${safeName}" (${colDefs})`;

      const rowCells = rows.map((r, idx) => {
        const vals = cols.map((c) => (r && typeof r === "object" ? r[c] : r));
        return { rowid: idx + 1, payload: encodeRecord(vals, affinities) };
      });
      const rootPageNo = buildTableBTree(rowCells, false);

      masterCells.push({
        rowid: masterRowid++,
        payload: encodeRecord(["table", tbl.name, tbl.name, rootPageNo, createSql], ["TEXT", "TEXT", "TEXT", "INTEGER", "TEXT"])
      });
    }

    buildTableBTree(masterCells, true);

    const h = page1.data;
    const hdv = new DataView(h.buffer);
    h.set(textEncoder.encode("SQLite format 3\0"), 0);
    hdv.setUint16(16, PAGE_SIZE, false);
    h[18] = 1;
    h[19] = 1;
    h[20] = 0;
    h[21] = 64;
    h[22] = 32;
    h[23] = 32;
    hdv.setUint32(24, 1, false);
    hdv.setUint32(28, pages.length, false);
    hdv.setUint32(32, 0, false);
    hdv.setUint32(36, 0, false);
    hdv.setUint32(40, 1, false);
    hdv.setUint32(44, 4, false);
    hdv.setUint32(48, 0, false);
    hdv.setUint32(52, 0, false);
    hdv.setUint32(56, 1, false);
    hdv.setUint32(60, 0, false);
    hdv.setUint32(64, 0, false);
    hdv.setUint32(68, 0, false);
    hdv.setUint32(92, 1, false);
    hdv.setUint32(96, 3045000, false);

    const out = new Uint8Array(pages.length * PAGE_SIZE);
    for (let i = 0; i < pages.length; i++) {
      out.set(pages[i], i * PAGE_SIZE);
    }
    return out;
  }

  function readVarint(u8, offset) {
    let val = 0n;
    for (let i = 0; i < 8; i++) {
      const b = u8[offset + i];
      val = (val << 7n) | BigInt(b & 0x7f);
      if ((b & 0x80) === 0) {
        return { value: Number(val), next: offset + i + 1 };
      }
    }
    const b8 = u8[offset + 8];
    val = (val << 8n) | BigInt(b8);
    return { value: Number(val), next: offset + 9 };
  }

  function decodeRecord(payload) {
    const dv = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const hdr = readVarint(payload, 0);
    const hdrEnd = hdr.value;
    const types = [];
    let pos = hdr.next;
    while (pos < hdrEnd) {
      const st = readVarint(payload, pos);
      types.push(st.value);
      pos = st.next;
    }
    const vals = [];
    let bPos = hdrEnd;
    for (const t of types) {
      if (t === 0) vals.push(null);
      else if (t === 8) vals.push(0);
      else if (t === 9) vals.push(1);
      else if (t === 1) { vals.push(dv.getInt8(bPos)); bPos += 1; }
      else if (t === 2) { vals.push(dv.getInt16(bPos, false)); bPos += 2; }
      else if (t === 3) {
        const v = (payload[bPos] << 16) | (payload[bPos + 1] << 8) | payload[bPos + 2];
        vals.push(v & 0x800000 ? v - 0x1000000 : v);
        bPos += 3;
      }
      else if (t === 4) { vals.push(dv.getInt32(bPos, false)); bPos += 4; }
      else if (t === 5) {
        let v = 0n;
        for (let k = 0; k < 6; k++) v = (v << 8n) | BigInt(payload[bPos + k]);
        if (v >= (1n << 47n)) v -= (1n << 48n);
        vals.push(Number(v));
        bPos += 6;
      }
      else if (t === 6) {
        vals.push(Number(dv.getBigInt64(bPos, false)));
        bPos += 8;
      }
      else if (t === 7) { vals.push(dv.getFloat64(bPos, false)); bPos += 8; }
      else if (t >= 12 && t % 2 === 0) {
        const len = (t - 12) / 2;
        vals.push(`[BLOB ${len}B]`);
        bPos += len;
      } else if (t >= 13 && t % 2 === 1) {
        const len = (t - 13) / 2;
        vals.push(textDecoder.decode(payload.subarray(bPos, bPos + len)));
        bPos += len;
      } else {
        vals.push(null);
      }
    }
    return vals;
  }

  function parseCreateColumns(sql) {
    const m = String(sql || "").match(/\(([\s\S]+)\)/);
    if (!m) return { cols: [], pkIdx: -1 };
    const inner = m[1];
    const parts = [];
    let cur = "", depth = 0, inQ = false, qChar = "";
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (inQ) {
        cur += ch;
        if (ch === qChar) inQ = false;
      } else if (ch === '"' || ch === "'" || ch === "`" || ch === "[") {
        inQ = true;
        qChar = ch === "[" ? "]" : ch;
        cur += ch;
      } else if (ch === "(") { depth++; cur += ch; }
      else if (ch === ")") { depth--; cur += ch; }
      else if (ch === "," && depth === 0) { parts.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    const cols = [];
    let pkIdx = -1;
    for (const p of parts) {
      if (/^(PRIMARY|UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/i.test(p)) continue;
      const cm = p.match(/^(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|([^\s(]+))/);
      if (cm) {
        const colName = cm[1] || cm[2] || cm[3] || cm[4];
        if (/\bINTEGER\s+PRIMARY\s+KEY\b/i.test(p)) pkIdx = cols.length;
        cols.push(colName);
      }
    }
    return { cols, pkIdx };
  }

  function readSqliteBytes(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const hdrStr = textDecoder.decode(u8.subarray(0, 15));
    if (hdrStr !== "SQLite format 3") throw new Error("有効な SQLite3 ファイルではありません");
    let pageSize = dv.getUint16(16, false);
    if (pageSize === 1) pageSize = 65536;
    const reserved = u8[20] || 0;
    const usableSize = pageSize - reserved;

    function getPage(pageNo) {
      const start = (pageNo - 1) * pageSize;
      return u8.subarray(start, start + pageSize);
    }

    function readTableBTree(rootPageNo) {
      const records = [];
      const maxLocal = usableSize - 35;
      const minLocal = Math.floor(((usableSize - 12) * 32) / 255) - 23;

      function walk(pageNo) {
        const p = getPage(pageNo);
        const hOff = pageNo === 1 ? 100 : 0;
        const pdv = new DataView(p.buffer, p.byteOffset, p.byteLength);
        const pType = p[hOff];
        const cellCount = pdv.getUint16(hOff + 3, false);

        if (pType === 0x05) {
          const ptrStart = hOff + 12;
          for (let i = 0; i < cellCount; i++) {
            const cOff = pdv.getUint16(ptrStart + i * 2, false);
            walk(pdv.getUint32(cOff, false));
          }
          walk(pdv.getUint32(hOff + 8, false));
        } else if (pType === 0x0d) {
          const ptrStart = hOff + 8;
          for (let i = 0; i < cellCount; i++) {
            const cOff = pdv.getUint16(ptrStart + i * 2, false);
            const ps = readVarint(p, cOff);
            const payloadSize = ps.value;
            const rid = readVarint(p, ps.next);
            const pos = rid.next;

            let fullPayload;
            if (payloadSize <= maxLocal) {
              fullPayload = p.subarray(pos, pos + payloadSize);
            } else {
              const k = minLocal + ((payloadSize - minLocal) % (usableSize - 4));
              const localSize = k <= maxLocal ? k : minLocal;
              fullPayload = new Uint8Array(payloadSize);
              fullPayload.set(p.subarray(pos, pos + localSize), 0);
              let written = localSize;
              let ovPageNo = pdv.getUint32(pos + localSize, false);
              while (ovPageNo > 0 && written < payloadSize) {
                const ovPage = getPage(ovPageNo);
                const ovDv = new DataView(ovPage.buffer, ovPage.byteOffset, ovPage.byteLength);
                const nextOv = ovDv.getUint32(0, false);
                const take = Math.min(usableSize - 4, payloadSize - written);
                fullPayload.set(ovPage.subarray(4, 4 + take), written);
                written += take;
                ovPageNo = nextOv;
              }
            }
            records.push({ rowid: rid.value, values: decodeRecord(fullPayload) });
          }
        }
      }
      walk(rootPageNo);
      return records;
    }

    const masterRows = readTableBTree(1);
    const resultTables = [];
    for (const mr of masterRows) {
      const [type, name, , rootPage, sql] = mr.values;
      if (type !== "table" || !name || String(name).startsWith("sqlite_")) continue;
      const { cols, pkIdx } = parseCreateColumns(sql);
      const rawRows = readTableBTree(Number(rootPage));
      const rows = rawRows.map(({ rowid, values: arr }) => {
        const obj = {};
        const useCols = cols.length ? cols : arr.map((_, i) => `col_${i + 1}`);
        useCols.forEach((c, idx) => {
          let v = arr[idx];
          if (idx === pkIdx && (v === null || v === undefined)) v = rowid;
          obj[c] = v === undefined || v === null ? "" : v;
        });
        return obj;
      });
      resultTables.push({
        name: String(name),
        columns: cols.length ? cols : (rows[0] ? Object.keys(rows[0]) : ["value"]),
        rows
      });
    }
    return resultTables;
  }

  // ==================== DB 収集・変換・DL・インポート ====================
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function timestampSlug() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  function sanitizeConfig(cfgObj, includeSecrets) {
    if (!cfgObj || typeof cfgObj !== "object") return cfgObj;
    const copy = JSON.parse(JSON.stringify(cfgObj));
    if (!includeSecrets) {
      SECRET_CONFIG_FIELDS.forEach((f) => {
        if (f in copy) delete copy[f];
      });
    }
    return copy;
  }

  async function getAllStorageDump(includeSecrets = false) {
    const chromeData = await new Promise((resolve) => {
      chrome.storage.local.get(null, (items) => resolve(items || {}));
    });
    const cleanChrome = {};
    Object.keys(chromeData).forEach((k) => {
      if (k === CONFIG_STORAGE_KEY) {
        cleanChrome[k] = sanitizeConfig(chromeData[k], includeSecrets);
      } else if (k === "myhome_appsheet_profiles_v1" && !includeSecrets && chromeData[k]?.apps) {
        const copyAs = JSON.parse(JSON.stringify(chromeData[k]));
        copyAs.apps.forEach((a) => { if (a && "accessKey" in a) a.accessKey = ""; });
        cleanChrome[k] = copyAs;
      } else {
        cleanChrome[k] = chromeData[k];
      }
    });

    const localData = {};
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k) localData[k] = window.localStorage.getItem(k);
      }
    } catch (_) {}

    return { cleanChrome, localData };
  }

  function getDuckTablesList(filterName = "__all_duckdb__") {
    const tablesObj = (typeof state !== "undefined" && state.csvTables) ? state.csvTables : {};
    const names = Object.keys(tablesObj);
    const picked = (filterName && filterName !== "__all_duckdb__" && filterName !== "__all_plus_system__")
      ? names.filter((n) => n === filterName)
      : names;
    return picked.map((name) => {
      const t = tablesObj[name] || {};
      const rows = Array.isArray(t.rows) ? t.rows : [];
      let cols = Array.isArray(t.columns) && t.columns.length ? [...t.columns] : [];
      if (cols.length === 0 && rows.length > 0 && typeof rows[0] === "object") {
        cols = Object.keys(rows[0]);
      }
      if (cols.length === 0) cols = ["value"];
      return { name, columns: cols, rows };
    });
  }

  async function buildAllDbTablesForSqlite(targetMode, includeSecrets) {
    const list = getDuckTablesList(targetMode);
    if (targetMode === "__all_plus_system__" || targetMode === "__full_db__") {
      const { cleanChrome, localData } = await getAllStorageDump(includeSecrets);
      const chromeRows = Object.keys(cleanChrome).map((k) => ({
        storage_key: k,
        value_json: typeof cleanChrome[k] === "string" ? cleanChrome[k] : JSON.stringify(cleanChrome[k])
      }));
      const localRows = Object.keys(localData).map((k) => ({
        storage_key: k,
        value_text: String(localData[k] ?? "")
      }));
      list.push({ name: "_myhome_chrome_storage", columns: ["storage_key", "value_json"], rows: chromeRows });
      list.push({ name: "_myhome_local_storage", columns: ["storage_key", "value_text"], rows: localRows });
    }
    return list;
  }

  function escapeSqlLiteral(val) {
    if (val === null || val === undefined) return "NULL";
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "boolean") return val ? "1" : "0";
    const s = typeof val === "object" ? JSON.stringify(val) : String(val);
    return `'${s.replace(/'/g, "''")}'`;
  }

  function buildSqliteSqlDump(tables) {
    const lines = [
      "-- MYHOME DuckDB to SQLite SQL Dump",
      `-- Exported at: ${new Date().toISOString()}`,
      "BEGIN TRANSACTION;"
    ];
    for (const tbl of tables) {
      const safeName = String(tbl.name || "table").replace(/"/g, '""');
      const cols = tbl.columns && tbl.columns.length ? tbl.columns : ["value"];
      const affinities = cols.map((c) => inferColAffinity(tbl.rows, c));
      lines.push(`DROP TABLE IF EXISTS "${safeName}";`);
      lines.push(`CREATE TABLE "${safeName}" (${cols.map((c, i) => `"${String(c).replace(/"/g, '""')}" ${affinities[i]}`).join(", ")});`);
      const colList = cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(", ");
      for (const r of tbl.rows) {
        const vals = cols.map((c) => escapeSqlLiteral(r && typeof r === "object" ? r[c] : r));
        lines.push(`INSERT INTO "${safeName}" (${colList}) VALUES (${vals.join(", ")});`);
      }
    }
    lines.push("COMMIT;");
    return lines.join("\n");
  }

  async function refreshDbAdminSummary() {
    const summaryEl = $("dbAdminSummaryBar");
    const sel = $("dbAdminDuckTargetSelect");
    const tablesObj = (typeof state !== "undefined" && state.csvTables) ? state.csvTables : {};
    const names = Object.keys(tablesObj);
    const totalRows = names.reduce((acc, k) => acc + ((tablesObj[k]?.rows || []).length), 0);

    const { cleanChrome, localData } = await getAllStorageDump(false);
    const jobsCount = Array.isArray(cleanChrome.myhome_jobs_work_v1) ? cleanChrome.myhome_jobs_work_v1.length : 0;
    const storageKeysCount = Object.keys(cleanChrome).length + Object.keys(localData).length;

    if (summaryEl) {
      summaryEl.innerHTML = `
        <span class="jobs-stat-pill">🦆 DuckDB: <strong>${names.length}表 / ${totalRows}行</strong></span>
        <span class="jobs-stat-pill">💼 仕事: <strong>${jobsCount}件</strong></span>
        <span class="jobs-stat-pill">💾 全DBキー: <strong>${storageKeysCount}件</strong></span>
      `;
    }
    if (sel) {
      const prev = sel.value;
      sel.innerHTML = `
        <option value="__all_duckdb__">🦆 全DuckDBテーブル一括 (${names.length}テーブル)</option>
        <option value="__all_plus_system__">🗄️ 全DuckDB + 拡張全DB (仕事・記憶・設定)</option>
      `;
      names.forEach((n) => {
        const opt = document.createElement("option");
        opt.value = n;
        opt.textContent = `🦆 ${n} (${(tablesObj[n]?.rows || []).length}行)`;
        sel.appendChild(opt);
      });
      if (prev && Array.from(sel.options).some((o) => o.value === prev)) {
        sel.value = prev;
      }
    }
  }

  async function handleDuckToSqliteDownload(modeOverride = null) {
    const targetMode = modeOverride || ($("dbAdminDuckTargetSelect")?.value || "__all_duckdb__");
    const includeSecrets = Boolean($("dbAdminIncludeSecretsCheck")?.checked);
    setDbStatus("⏳ SQLite (.sqlite) バイナリを生成中...", null);
    try {
      const tables = await buildAllDbTablesForSqlite(targetMode, includeSecrets);
      if (tables.length === 0) {
        setDbStatus("⚠️ 変換できる DuckDB テーブルがまだありません。", false);
        return;
      }
      const bytes = buildSqliteBytes(tables);
      const slug = targetMode === "__all_duckdb__" ? "myhome_duckdb" : (targetMode.startsWith("__") ? "myhome_all_db" : targetMode);
      const fname = `${slug}_${timestampSlug()}.sqlite`;
      triggerDownload(new Blob([bytes], { type: "application/x-sqlite3" }), fname);
      const rowTotal = tables.reduce((a, t) => a + t.rows.length, 0);
      setDbStatus(`✅ SQLite 変換＆DL完了！ (${fname} / ${tables.length}テーブル・${rowTotal}行 / ${(bytes.length / 1024).toFixed(1)} KB)`, true);
    } catch (err) {
      setDbStatus(`❌ SQLite生成エラー: ${err.message}`, false);
    }
  }

  async function handleDuckToSqlDumpDownload() {
    const targetMode = $("dbAdminDuckTargetSelect")?.value || "__all_duckdb__";
    const includeSecrets = Boolean($("dbAdminIncludeSecretsCheck")?.checked);
    setDbStatus("⏳ SQLite互換 .sql ダンプを生成中...", null);
    try {
      const tables = await buildAllDbTablesForSqlite(targetMode, includeSecrets);
      if (tables.length === 0) {
        setDbStatus("⚠️ エクスポートするテーブルがありません。", false);
        return;
      }
      const sqlText = buildSqliteSqlDump(tables);
      const fname = `myhome_duckdb_to_sqlite_${timestampSlug()}.sql`;
      triggerDownload(new Blob(["\uFEFF" + sqlText], { type: "text/sql;charset=utf-8;" }), fname);
      setDbStatus(`✅ SQLダンプDL完了！ (${fname} / ${tables.length}テーブル)`, true);
    } catch (err) {
      setDbStatus(`❌ SQLダンプ生成エラー: ${err.message}`, false);
    }
  }

  async function handleDownloadAllJson() {
    const includeSecrets = Boolean($("dbAdminIncludeSecretsCheck")?.checked);
    setDbStatus("⏳ すべてのDB・設定・履歴を JSON へ書き出し中...", null);
    try {
      const { cleanChrome, localData } = await getAllStorageDump(includeSecrets);
      const manifestVersion = chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : "4.0.67";
      const snapshot = {
        format: "myhome_extension_full_snapshot_v1",
        app_version: manifestVersion,
        exported_at: new Date().toISOString(),
        includes_secrets: includeSecrets,
        stats: {
          chrome_storage_keys: Object.keys(cleanChrome).length,
          local_storage_keys: Object.keys(localData).length,
          duckdb_tables: Object.keys((typeof state !== "undefined" && state.csvTables) ? state.csvTables : {}).length
        },
        chrome_storage_local: cleanChrome,
        local_storage: localData
      };
      const jsonStr = JSON.stringify(snapshot, null, 2);
      const fname = `myhome_all_db_backup_${timestampSlug()}.json`;
      triggerDownload(new Blob([jsonStr], { type: "application/json;charset=utf-8;" }), fname);
      setDbStatus(`✅ 全DB一括DL完了！ (${fname} / ${(jsonStr.length / 1024).toFixed(1)} KB / 秘密鍵=${includeSecrets ? "含む" : "除外"})`, true);
    } catch (err) {
      setDbStatus(`❌ 全DB書き出しエラー: ${err.message}`, false);
    }
  }

  async function refreshAllExtensionUisAfterImport() {
    if (window.myhomeDuckAdminApi && typeof window.myhomeDuckAdminApi.refresh === "function") {
      window.myhomeDuckAdminApi.refresh();
    }
    if (window.myhomeJobsPlugin && typeof window.myhomeJobsPlugin.refresh === "function") {
      await window.myhomeJobsPlugin.refresh().catch(() => {});
    }
    if (window.myhomeFamilyPlugin && typeof window.myhomeFamilyPlugin.refresh === "function") {
      window.myhomeFamilyPlugin.refresh();
    }
    if (window.myhome2dPlugin && typeof window.myhome2dPlugin.refresh === "function") {
      window.myhome2dPlugin.refresh();
    }
    await refreshDbAdminSummary();
  }

  async function applyFullSnapshotJson(snapshot) {
    const incomingChrome = snapshot.chrome_storage_local || {};
    const incomingLocal = snapshot.local_storage || {};

    // 秘密情報が空・省略されている場合は現在のキーを保護
    const currentRes = await new Promise((resolve) => {
      chrome.storage.local.get([CONFIG_STORAGE_KEY], (res) => resolve(res || {}));
    });
    const currentCfg = currentRes[CONFIG_STORAGE_KEY] || {};

    const toWrite = {};
    Object.keys(incomingChrome).forEach((key) => {
      if (key === CONFIG_STORAGE_KEY && incomingChrome[key] && typeof incomingChrome[key] === "object") {
        const mergedCfg = { ...incomingChrome[key] };
        SECRET_CONFIG_FIELDS.forEach((f) => {
          if (!mergedCfg[f] && currentCfg[f]) mergedCfg[f] = currentCfg[f];
        });
        toWrite[key] = mergedCfg;
      } else {
        toWrite[key] = incomingChrome[key];
      }
    });

    await new Promise((resolve) => {
      chrome.storage.local.set(toWrite, resolve);
    });

    try {
      Object.keys(incomingLocal).forEach((k) => {
        window.localStorage.setItem(k, String(incomingLocal[k] ?? ""));
      });
    } catch (_) {}

    if (toWrite[CSV_TABLES_KEY] && typeof state !== "undefined") {
      state.csvTables = toWrite[CSV_TABLES_KEY];
    }
    await refreshAllExtensionUisAfterImport();
    return {
      chromeCount: Object.keys(toWrite).length,
      localCount: Object.keys(incomingLocal).length
    };
  }

  async function handleImportFile(file) {
    if (!file) return;
    const name = String(file.name || "import");
    const lower = name.toLowerCase();
    setDbStatus(`⏳ 「${name}」を解析・インポート中...`, null);

    try {
      // 1. SQLite (.sqlite / .sqlite3 / .db)
      if (lower.endsWith(".sqlite") || lower.endsWith(".sqlite3") || lower.endsWith(".db")) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const tables = readSqliteBytes(buf);
        if (tables.length === 0) {
          setDbStatus("⚠️ SQLite内にユーザーテーブルが見つかりませんでした。", false);
          return;
        }
        let duckCount = 0;
        let restoredStorageKeys = 0;
        const chromeRestore = {};

        for (const t of tables) {
          if (t.name === "_myhome_chrome_storage") {
            for (const row of t.rows) {
              if (!row.storage_key) continue;
              try {
                chromeRestore[row.storage_key] = JSON.parse(row.value_json);
              } catch (_) {
                chromeRestore[row.storage_key] = row.value_json;
              }
              restoredStorageKeys++;
            }
          } else if (t.name === "_myhome_local_storage") {
            for (const row of t.rows) {
              if (row.storage_key) {
                try { window.localStorage.setItem(row.storage_key, String(row.value_text ?? "")); } catch (_) {}
                restoredStorageKeys++;
              }
            }
          } else {
            if (typeof state !== "undefined") {
              if (!state.csvTables) state.csvTables = {};
              state.csvTables[t.name] = { columns: t.columns, rows: t.rows };
              duckCount++;
            }
          }
        }

        if (Object.keys(chromeRestore).length > 0) {
          await applyFullSnapshotJson({ chrome_storage_local: chromeRestore, local_storage: {} });
        } else {
          await refreshAllExtensionUisAfterImport();
        }
        setDbStatus(`✅ SQLite インポート完了！ (DuckDBテーブル: ${duckCount}件${restoredStorageKeys > 0 ? ` / 拡張DBキー: ${restoredStorageKeys}件` : ""})`, true);
        return;
      }

      // 2. CSV / TSV
      if (lower.endsWith(".csv") || lower.endsWith(".tsv")) {
        const text = await file.text();
        if (!window.myhomeCsvEngine) throw new Error("CSVエンジンが見つかりません");
        const parsed = window.myhomeCsvEngine.parseCsv(text);
        const tName = window.myhomeCsvEngine.cleanName(name);
        if (typeof state !== "undefined") {
          if (!state.csvTables) state.csvTables = {};
          state.csvTables[tName] = { columns: parsed.columns, rows: parsed.rows };
        }
        await refreshAllExtensionUisAfterImport();
        setDbStatus(`✅ CSVインポート完了！ (DuckDBテーブル「${tName}」: ${parsed.rows.length}行)`, true);
        return;
      }

      // 3. JSON (Full Snapshot / Config / Table Rows)
      const jsonText = await file.text();
      const parsed = JSON.parse(jsonText);
      if (parsed && parsed.format === "myhome_extension_full_snapshot_v1") {
        const res = await applyFullSnapshotJson(parsed);
        setDbStatus(`✅ 全DBバックアップ復元完了！ (chrome.storage: ${res.chromeCount}キー, localStorage: ${res.localCount}キー)`, true);
        return;
      }
      if (parsed && (parsed.config || parsed.myhome_ext_config_v2)) {
        const cfgBtn = $("importConfigFileBtn");
        if (parsed.config) {
          await new Promise((resolve) => chrome.storage.local.set({ [CONFIG_STORAGE_KEY]: parsed.config }, resolve));
        }
        await refreshAllExtensionUisAfterImport();
        setDbStatus(`✅ 設定JSONをインポートしました！（反映のため必要ならサイドパネルを再読込してね）`, true);
        return;
      }
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "object") {
        const tName = window.myhomeCsvEngine ? window.myhomeCsvEngine.cleanName(name) : "imported_json";
        const cols = Object.keys(parsed[0]);
        if (typeof state !== "undefined") {
          if (!state.csvTables) state.csvTables = {};
          state.csvTables[tName] = { columns: cols, rows: parsed };
        }
        await refreshAllExtensionUisAfterImport();
        setDbStatus(`✅ JSON配列をDuckDBテーブル「${tName}」(${parsed.length}行) にインポートしたよ！`, true);
        return;
      }
      throw new Error("未対応のJSON形式です");
    } catch (err) {
      setDbStatus(`❌ インポートエラー: ${err.message}`, false);
    }
  }

  function bindEvents() {
    $("dbAdminRefreshBtn")?.addEventListener("click", () => {
      refreshDbAdminSummary().then(() => setDbStatus("🔄 DB一覧・件数を最新化したよ！", true)).catch(() => {});
    });
    $("dbAdminDuckToSqliteBtn")?.addEventListener("click", () => handleDuckToSqliteDownload(null));
    $("dbAdminDuckToSqlBtn")?.addEventListener("click", () => handleDuckToSqlDumpDownload());
    $("dbAdminDownloadAllJsonBtn")?.addEventListener("click", () => handleDownloadAllJson());
    $("dbAdminDownloadAllSqliteBtn")?.addEventListener("click", () => handleDuckToSqliteDownload("__all_plus_system__"));

    const fileInput = $("dbAdminImportFileInput");
    $("dbAdminImportFileBtn")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", () => {
      const f = fileInput.files && fileInput.files[0];
      if (f) handleImportFile(f);
      fileInput.value = "";
    });
  }

  window.myhomeDbAdminPlugin = {
    refresh: refreshDbAdminSummary,
    buildSqliteBytes,
    readSqliteBytes
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bindEvents();
      setTimeout(() => refreshDbAdminSummary().catch(() => {}), 350);
    });
  } else {
    bindEvents();
    setTimeout(() => refreshDbAdminSummary().catch(() => {}), 350);
  }
})();
