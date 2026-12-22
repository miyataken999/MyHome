// v2.9: Local CSV Parser, Exporter & DuckDB-style SQL Evaluator (with CRUD: INSERT / UPDATE / DELETE)
window.myhomeCsvEngine = (function () {
  function cleanName(raw) {
    let s = String(raw || "csv_knowledge")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!s) s = "csv_knowledge";
    return /^[0-9]/.test(s) ? "t_" + s : s;
  }

  function parseCsv(text) {
    const clean = String(text || "").replace(/^\uFEFF/, "");
    if (!clean.trim()) return { columns: [], rows: [] };
    const firstLine = clean.split(/\r?\n/)[0] || "";
    const delim = (firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length ? "\t" : ",";
    const records = [];
    let row = [];
    let field = "";
    let inQ = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQ) {
        if (ch === '"' && clean[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') inQ = false;
        else field += ch;
      } else if (ch === '"') {
        inQ = true;
      } else if (ch === delim) {
        row.push(field); field = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && clean[i + 1] === "\n") i++;
        row.push(field);
        if (row.some((c) => c !== "")) records.push(row);
        row = []; field = "";
      } else {
        field += ch;
      }
    }
    row.push(field);
    if (row.some((c) => c !== "")) records.push(row);
    if (!records.length) return { columns: [], rows: [] };
    const columns = records[0].map((h, i) => String(h || "").trim() || `col_${i + 1}`);
    const rows = records.slice(1).map((r) => {
      const o = {};
      columns.forEach((c, i) => { o[c] = r[i] !== undefined ? r[i] : ""; });
      return o;
    });
    return { columns, rows };
  }

  function escapeCsvCell(val) {
    if (val === null || val === undefined) return "";
    const s = typeof val === "object" ? JSON.stringify(val) : String(val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function toCsv(rows, preferredColumns = null) {
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) return "";
    const cols = Array.isArray(preferredColumns) && preferredColumns.length
      ? [...preferredColumns]
      : [];
    list.forEach((r) => {
      if (r && typeof r === "object" && !Array.isArray(r)) {
        Object.keys(r).forEach((k) => {
          if (k !== "__rowIdx" && !cols.includes(k)) cols.push(k);
        });
      }
    });
    if (!cols.length) cols.push("value");
    const lines = [cols.map(escapeCsvCell).join(",")];
    list.forEach((r) => {
      const line = cols.map((c) => {
        const val = (r && typeof r === "object" && !Array.isArray(r)) ? r[c] : r;
        return escapeCsvCell(val);
      }).join(",");
      lines.push(line);
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function downloadCsv(filename, csvText) {
    const safeName = cleanName(filename) + ".csv";
    const blob = new Blob([csvText.startsWith("\uFEFF") ? csvText : "\uFEFF" + csvText], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return safeName;
  }

  function extractStructuredFromAiText(text) {
    const src = String(text || "");
    if (!src.trim()) return null;

    const csvBlock = src.match(/```(?:csv|tsv)\s*([\s\S]*?)```/i);
    if (csvBlock && csvBlock[1].trim()) {
      const parsed = parseCsv(csvBlock[1].trim());
      if (parsed.columns.length > 0 && parsed.rows.length > 0) {
        return { kind: "csv_block", columns: parsed.columns, rows: parsed.rows };
      }
    }

    const jsonBlock = src.match(/```json\s*([\s\S]*?)```/i);
    if (jsonBlock && jsonBlock[1].trim()) {
      try {
        const parsedJson = JSON.parse(jsonBlock[1].trim());
        const arr = Array.isArray(parsedJson) ? parsedJson : (Array.isArray(parsedJson?.rows) ? parsedJson.rows : null);
        if (arr && arr.length > 0 && typeof arr[0] === "object") {
          return { kind: "json_block", columns: null, rows: arr };
        }
      } catch (_) {}
    }

    const lines = src.split(/\r?\n/);
    for (let i = 0; i < lines.length - 1; i++) {
      const hLine = lines[i].trim();
      const sLine = lines[i + 1].trim();
      if (hLine.startsWith("|") && sLine.startsWith("|") && /^\|[\s:-]+\|/.test(sLine)) {
        const splitPipe = (ln) => ln.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        const headers = splitPipe(hLine);
        const rows = [];
        for (let j = i + 2; j < lines.length; j++) {
          const rLine = lines[j].trim();
          if (!rLine.startsWith("|")) break;
          const cells = splitPipe(rLine);
          const obj = {};
          headers.forEach((h, idx) => { obj[h || `col_${idx + 1}`] = cells[idx] !== undefined ? cells[idx] : ""; });
          rows.push(obj);
        }
        if (headers.length > 0 && rows.length > 0) {
          return { kind: "markdown_table", columns: headers, rows };
        }
      }
    }

    return null;
  }

  function stripSqlComments(sql) {
    let out = "";
    let q = null;
    for (let i = 0; i < sql.length; i++) {
      const ch = sql[i];
      if (q) {
        out += ch;
        if (ch === q && sql[i + 1] === q) { out += sql[i + 1]; i++; }
        else if (ch === q) q = null;
      } else if (ch === "'" || ch === '"') {
        q = ch;
        out += ch;
      } else if (ch === "-" && sql[i + 1] === "-") {
        while (i < sql.length && sql[i] !== "\n") i++;
        out += "\n";
      } else if (ch === "/" && sql[i + 1] === "*") {
        i += 2;
        while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
        i++;
      } else {
        out += ch;
      }
    }
    return out;
  }

  function splitSqlStatements(sql) {
    const cleaned = stripSqlComments(String(sql || ""));
    const stmts = [];
    let cur = "";
    let q = null;
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (q) {
        cur += ch;
        if (ch === q && cleaned[i + 1] === q) { cur += cleaned[i + 1]; i++; }
        else if (ch === q) q = null;
      } else if (ch === "'" || ch === '"') {
        q = ch;
        cur += ch;
      } else if (ch === ";") {
        if (cur.trim()) stmts.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) stmts.push(cur.trim());
    return stmts;
  }

  function splitSqlList(str) {
    const out = [];
    let cur = "";
    let q = null;
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (q) {
        if (ch === q && str[i + 1] === q) { cur += ch + ch; i++; }
        else if (ch === q) { q = null; cur += ch; }
        else cur += ch;
      } else if (ch === "'" || ch === '"') {
        q = ch;
        cur += ch;
      } else if (ch === "(") {
        depth++;
        cur += ch;
      } else if (ch === ")") {
        depth = Math.max(0, depth - 1);
        cur += ch;
      } else if (ch === "," && depth === 0) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== "") out.push(cur.trim());
    return out;
  }

  function splitValueTuples(valuesStr) {
    const tuples = [];
    let q = null;
    let depth = 0;
    let start = -1;
    for (let i = 0; i < valuesStr.length; i++) {
      const ch = valuesStr[i];
      if (q) {
        if (ch === q && valuesStr[i + 1] === q) { i++; }
        else if (ch === q) q = null;
      } else if (ch === "'" || ch === '"') {
        q = ch;
      } else if (ch === "(") {
        if (depth === 0) start = i + 1;
        depth++;
      } else if (ch === ")") {
        depth--;
        if (depth === 0 && start >= 0) {
          tuples.push(valuesStr.slice(start, i));
          start = -1;
        }
      }
    }
    return tuples;
  }

  function unquoteSqlVal(v) {
    const s = String(v ?? "").trim();
    if (/^NULL$/i.test(s)) return "";
    if (/^CURRENT_TIMESTAMP$/i.test(s)) return new Date().toISOString();
    if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
      return s.slice(1, -1).replace(/''/g, "'").replace(/""/g, '"');
    }
    return s;
  }

  function matchesWhere(row, whereClause) {
    if (!whereClause) return true;
    const conds = whereClause.split(/\s+AND\s+/i);
    return conds.every((cond) => {
      const c = cond.trim();
      const likeM = c.match(/^["`]?([^\s"`]+)["`]?\s+(?:I?LIKE|CONTAINS)\s+['"](.+?)['"]$/i);
      if (likeM) {
        const pat = likeM[2].replace(/%/g, "").toLowerCase();
        return String(row[likeM[1]] ?? "").toLowerCase().includes(pat);
      }
      const eqM = c.match(/^["`]?([^\s"`]+)["`]?\s*(=|!=|<>)\s*([\s\S]+)$/);
      if (eqM) {
        const rhs = unquoteSqlVal(eqM[3]);
        const lhs = String(row[eqM[1]] ?? "");
        return eqM[2] === "=" ? lhs === rhs : lhs !== rhs;
      }
      return true;
    });
  }

  function resolveTableData(tables, tblName, depth = 0) {
    const tbl = tables[tblName];
    if (!tbl) return null;
    if (tbl.isView && tbl.viewSql && depth < 4) {
      const evalRes = executeSingleLocalSql(tables, tbl.viewSql.replace(/;+\s*$/, ""), performance.now(), depth + 1);
      if (evalRes && Array.isArray(evalRes.rows)) {
        const dynCols = evalRes.rows.length > 0
          ? Object.keys(evalRes.rows[0])
          : (Array.isArray(tbl.columns) ? tbl.columns : []);
        tbl.columns = dynCols;
        tbl.rows = evalRes.rows;
        return { columns: dynCols, rows: evalRes.rows, isView: true };
      }
    }
    return {
      columns: Array.isArray(tbl.columns) ? tbl.columns : [],
      rows: Array.isArray(tbl.rows) ? tbl.rows : [],
      isView: Boolean(tbl.isView)
    };
  }

  function executeSingleLocalSql(tables, clean, t0, depth = 0) {
    const names = Object.keys(tables);

    if (/^SHOW\s+TABLES$/i.test(clean)) {
      const rows = names.map((n) => {
        const resolved = resolveTableData(tables, n, depth);
        return {
          table_name: n,
          kind: tables[n].isView ? "VIEW" : "TABLE",
          row_count: resolved ? resolved.rows.length : (tables[n].rows || []).length,
          column_count: resolved ? resolved.columns.length : (tables[n].columns || []).length,
          source: tables[n].source || "local"
        };
      });
      return { rows, raw: rows, operation: "SHOW", elapsedMs: Math.round(performance.now() - t0) };
    }

    // CREATE [OR REPLACE] VIEW [IF NOT EXISTS] view_name AS SELECT ...
    const viewM = clean.match(
      /^CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([^\s"`(]+)["`]?\s+AS\s+([\s\S]+)$/i
    );
    if (viewM) {
      const viewName = cleanName(viewM[1]);
      const viewSql = viewM[2].trim().replace(/;+\s*$/, "");
      const evalRes = executeSingleLocalSql(tables, viewSql, t0, depth + 1);
      if (!evalRes || !Array.isArray(evalRes.rows)) {
        throw new Error(`VIEW「${viewName}」のSELECT文をローカルDuckDBで評価できませんでした: ${viewSql}`);
      }
      const cols = evalRes.rows.length > 0 ? Object.keys(evalRes.rows[0]) : [];
      tables[viewName] = {
        name: viewName,
        source: "🔗 SQL View",
        isView: true,
        viewSql,
        columns: cols,
        rows: evalRes.rows
      };
      return {
        rows: [{ view_name: viewName, status: "CREATED", row_count: evalRes.rows.length, columns: cols.join(", ") }],
        raw: evalRes.rows,
        mutated: true,
        operation: "CREATE_VIEW",
        tableName: viewName,
        elapsedMs: Math.round(performance.now() - t0)
      };
    }

    // CREATE TABLE [IF NOT EXISTS] tbl (col1 type, ...)
    const crtM = clean.match(
      /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([^\s"`(]+)["`]?\s*\(([\s\S]+)\)$/i
    );
    if (crtM) {
      const tblName = cleanName(crtM[1]);
      const colDefs = splitSqlList(crtM[2]);
      const cols = [];
      colDefs.forEach((def) => {
        const d = def.trim();
        if (!d || /^(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT)\b/i.test(d)) return;
        const colName = d.split(/\s+/)[0].replace(/^["`]|["`]$/g, "");
        if (colName && !cols.includes(colName)) cols.push(colName);
      });
      const existed = Boolean(tables[tblName]);
      if (!existed) {
        tables[tblName] = { name: tblName, columns: cols, rows: [], source: "local_crud" };
      } else {
        cols.forEach((c) => {
          if (!tables[tblName].columns.includes(c)) tables[tblName].columns.push(c);
        });
      }
      const summary = [{ table_name: tblName, status: existed ? "exists" : "created", columns: tables[tblName].columns.join(", ") }];
      return {
        rows: summary,
        raw: summary,
        mutated: true,
        operation: "CREATE_TABLE",
        tableName: tblName,
        elapsedMs: Math.round(performance.now() - t0)
      };
    }

    // INSERT [OR REPLACE] INTO tbl [(cols)] VALUES (...), (...)
    const insM = clean.match(
      /^INSERT\s+(OR\s+REPLACE\s+)?INTO\s+["`]?([^\s"`(]+)["`]?\s*(?:\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i
    );
    if (insM) {
      const isReplace = Boolean(insM[1]);
      const tblName = cleanName(insM[2]);
      const colList = insM[3]
        ? insM[3].split(",").map((c) => c.trim().replace(/^["`]|["`]$/g, ""))
        : null;
      const tuples = splitValueTuples(insM[4]);
      if (!tuples.length) return null;

      const insertedRows = [];
      tuples.forEach((tupleStr) => {
        const valList = splitSqlList(tupleStr).map(unquoteSqlVal);
        if (!tables[tblName]) {
          const cols = colList && colList.length ? [...colList] : valList.map((_, i) => `col_${i + 1}`);
          tables[tblName] = { name: tblName, columns: cols, rows: [], source: "local_crud" };
        }
        const tbl = tables[tblName];
        const targetCols = colList && colList.length ? colList : tbl.columns;
        targetCols.forEach((c) => {
          if (!tbl.columns.includes(c)) tbl.columns.push(c);
        });
        const newRow = {};
        tbl.columns.forEach((c) => { newRow[c] = ""; });
        targetCols.forEach((c, idx) => {
          if (idx < valList.length) newRow[c] = valList[idx];
        });
        if (tbl.columns.includes("id") && !String(newRow.id || "").trim()) {
          const maxId = tbl.rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
          newRow.id = String(maxId + 1);
        }

        if (isReplace) {
          const keyCol = tbl.columns.includes("id") ? "id" : tbl.columns[0];
          const keyVal = newRow[keyCol];
          const existingIdx = keyVal !== "" ? tbl.rows.findIndex((r) => String(r[keyCol]) === String(keyVal)) : -1;
          if (existingIdx >= 0) {
            tbl.rows[existingIdx] = newRow;
          } else {
            tbl.rows.push(newRow);
          }
        } else {
          tbl.rows.push(newRow);
        }
        insertedRows.push(newRow);
      });

      return {
        rows: insertedRows,
        raw: insertedRows,
        mutated: true,
        operation: "INSERT",
        tableName: tblName,
        elapsedMs: Math.round(performance.now() - t0)
      };
    }

    // UPDATE tbl SET col1 = val1, col2 = val2 [WHERE ...]
    const updM = clean.match(
      /^UPDATE\s+["`]?([^\s"`]+)["`]?\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i
    );
    if (updM) {
      const tblName = cleanName(updM[1]);
      const tbl = tables[tblName];
      if (!tbl) return null;
      const assignments = splitSqlList(updM[2]).map((pair) => {
        const eqIdx = pair.indexOf("=");
        if (eqIdx < 0) return null;
        const col = pair.slice(0, eqIdx).trim().replace(/^["`]|["`]$/g, "");
        const val = unquoteSqlVal(pair.slice(eqIdx + 1));
        return { col, val };
      }).filter(Boolean);
      const whereClause = updM[3] || "";
      const updated = [];
      tbl.rows.forEach((r) => {
        if (matchesWhere(r, whereClause)) {
          assignments.forEach(({ col, val }) => {
            if (!tbl.columns.includes(col)) tbl.columns.push(col);
            r[col] = val;
          });
          updated.push(r);
        }
      });
      return {
        rows: updated,
        raw: updated,
        mutated: true,
        operation: "UPDATE",
        tableName: tblName,
        elapsedMs: Math.round(performance.now() - t0)
      };
    }

    // DELETE FROM tbl [WHERE ...]
    const delM = clean.match(
      /^DELETE\s+FROM\s+["`]?([^\s"`]+)["`]?(?:\s+WHERE\s+([\s\S]+))?$/i
    );
    if (delM) {
      const tblName = cleanName(delM[1]);
      const tbl = tables[tblName];
      if (!tbl) {
        // テーブル未作成時の DELETE FROM は 0件削除としてローカルで安全に吸収
        return {
          rows: [{ table_name: tblName, deleted_count: 0, remaining_count: 0 }],
          raw: [{ deleted_count: 0 }],
          mutated: false,
          operation: "DELETE",
          tableName: tblName,
          elapsedMs: Math.round(performance.now() - t0)
        };
      }
      const whereClause = delM[2] || "";
      const before = tbl.rows.length;
      tbl.rows = whereClause ? tbl.rows.filter((r) => !matchesWhere(r, whereClause)) : [];
      const deletedCount = before - tbl.rows.length;
      return {
        rows: [{ table_name: tblName, deleted_count: deletedCount, remaining_count: tbl.rows.length }],
        raw: [{ deleted_count: deletedCount }],
        mutated: true,
        operation: "DELETE",
        tableName: tblName,
        elapsedMs: Math.round(performance.now() - t0)
      };
    }

    // SELECT ... JOIN ...
    if (!names.length) return null;
    const joinM = clean.match(
      /^SELECT\s+([\s\S]+?)\s+FROM\s+["`]?([^\s"`(,]+)["`]?(?:\s+(?:AS\s+)?([A-Za-z_][A-Za-z0-9_]*))?\s+(?:(INNER|LEFT(?:\s+OUTER)?)\s+)?JOIN\s+["`]?([^\s"`(,]+)["`]?(?:\s+(?:AS\s+)?([A-Za-z_][A-Za-z0-9_]*))?\s+ON\s+([^\s=]+)\s*=\s*([^\s]+)(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([^\s]+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
    );
    if (joinM) {
      const [
        , colsRaw, t1Raw, a1Raw, joinKindRaw, t2Raw, a2Raw,
        onLeftRaw, onRightRaw, whereClause, orderCol, orderDir, limitRaw
      ] = joinM;
      const t1Name = cleanName(t1Raw);
      const t2Name = cleanName(t2Raw);
      const t1Data = resolveTableData(tables, t1Name, depth);
      const t2Data = resolveTableData(tables, t2Name, depth);
      if (!t1Data || !t2Data) return null;

      const a1 = (a1Raw || t1Name).trim();
      const a2 = (a2Raw || t2Name).trim();
      const isLeft = /LEFT/i.test(joinKindRaw || "");

      const parseJoinKey = (expr) => {
        const cleaned = String(expr || "").replace(/["`]/g, "").trim();
        const dotIdx = cleaned.indexOf(".");
        if (dotIdx > 0) {
          return { qualifier: cleaned.slice(0, dotIdx), col: cleaned.slice(dotIdx + 1) };
        }
        return { qualifier: "", col: cleaned };
      };
      const k1 = parseJoinKey(onLeftRaw);
      const k2 = parseJoinKey(onRightRaw);
      const leftKeyCol = (k1.qualifier === a2 || k1.qualifier === t2Name) ? k2.col : k1.col;
      const rightKeyCol = (k1.qualifier === a2 || k1.qualifier === t2Name) ? k1.col : k2.col;

      const rightIndex = new Map();
      t2Data.rows.forEach((r2) => {
        const keyVal = String(r2[rightKeyCol] ?? "");
        if (!rightIndex.has(keyVal)) rightIndex.set(keyVal, []);
        rightIndex.get(keyVal).push(r2);
      });

      const joinedRaw = [];
      t1Data.rows.forEach((r1) => {
        const keyVal = String(r1[leftKeyCol] ?? "");
        const matches = rightIndex.get(keyVal) || [];
        if (matches.length > 0) {
          matches.forEach((r2) => joinedRaw.push({ r1, r2 }));
        } else if (isLeft) {
          joinedRaw.push({ r1, r2: null });
        }
      });

      const buildFlatRow = (r1, r2) => {
        const flat = {};
        t1Data.columns.forEach((c) => { flat[c] = r1 ? (r1[c] ?? "") : ""; });
        t2Data.columns.forEach((c) => {
          const outKey = Object.prototype.hasOwnProperty.call(flat, c) ? `${a2}_${c}` : c;
          flat[outKey] = r2 ? (r2[c] ?? "") : "";
        });
        return flat;
      };

      const resolveSelectExpr = (expr, r1, r2, flat) => {
        let e = expr.trim();
        let aliasOut = "";
        const asM = e.match(/^([\s\S]+?)\s+AS\s+["`]?([^\s"`]+)["`]?$/i);
        if (asM) {
          e = asM[1].trim();
          aliasOut = asM[2].trim();
        }
        e = e.replace(/^["`]|["`]$/g, "");
        if (e.includes(".")) {
          const [q, c] = e.split(".", 2).map((s) => s.replace(/^["`]|["`]$/g, ""));
          const colName = aliasOut || c;
          if (q === a1 || q === t1Name) return [colName, r1 ? (r1[c] ?? "") : ""];
          if (q === a2 || q === t2Name) return [colName, r2 ? (r2[c] ?? "") : ""];
        }
        const colName = aliasOut || e;
        if (e in flat) return [colName, flat[e]];
        if (r1 && e in r1) return [colName, r1[e] ?? ""];
        if (r2 && e in r2) return [colName, r2[e] ?? ""];
        return [colName, ""];
      };

      let evaluated = joinedRaw
        .map(({ r1, r2 }, idx) => ({ r1, r2, flat: buildFlatRow(r1, r2), idx }))
        .filter((item) => {
          if (!whereClause) return true;
          const normWhere = whereClause
            .replace(new RegExp(`\\b${a1}\\.`, "g"), "")
            .replace(new RegExp(`\\b${a2}\\.`, "g"), "");
          return matchesWhere(item.flat, normWhere);
        });

      if (orderCol) {
        const cleanOrderCol = orderCol.includes(".") ? orderCol.split(".").pop() : orderCol;
        const dir = (orderDir || "ASC").toUpperCase() === "DESC" ? -1 : 1;
        evaluated.sort((a, b) => String(a.flat[cleanOrderCol] ?? "").localeCompare(String(b.flat[cleanOrderCol] ?? ""), "ja") * dir);
      }

      if (/^COUNT\(\*\)$/i.test(colsRaw.trim())) {
        const cnt = [{ count: evaluated.length }];
        return { rows: cnt, raw: cnt, tableName: t1Name, elapsedMs: Math.round(performance.now() - t0) };
      }

      evaluated = evaluated.slice(0, limitRaw ? Math.min(Number(limitRaw), 500) : 200);
      const selectAll = colsRaw.trim() === "*";
      const colExprs = selectAll ? null : splitSqlList(colsRaw);
      const rows = evaluated.map(({ r1, r2, flat, idx }) => {
        const o = {};
        if (selectAll) {
          Object.assign(o, flat);
        } else {
          colExprs.forEach((expr) => {
            const [k, v] = resolveSelectExpr(expr, r1, r2, flat);
            if (k) o[k] = v;
          });
        }
        Object.defineProperty(o, "__rowIdx", { value: idx, enumerable: false });
        return o;
      });
      return { rows, raw: rows, tableName: `${t1Name}⋈${t2Name}`, isLocalTable: true, elapsedMs: Math.round(performance.now() - t0) };
    }

    // SELECT (single table / view)
    const m = clean.match(
      /^SELECT\s+([\s\S]+?)\s+FROM\s+["`]?([^\s"`(]+)["`]?(?:\s+(?:AS\s+)?[A-Za-z_][A-Za-z0-9_]*)?(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([^\s]+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
    );
    if (!m) return null;
    const [, colsRaw, tblNameRaw, whereClause, orderCol, orderDir, limitRaw] = m;
    const tblName = cleanName(tblNameRaw);
    const tblData = resolveTableData(tables, tblName, depth);
    if (!tblData) return null;

    let indexedRows = tblData.rows
      .map((r, idx) => ({ row: r, idx }))
      .filter((item) => matchesWhere(item.row, whereClause));

    if (orderCol && tblData.columns.includes(orderCol)) {
      const dir = (orderDir || "ASC").toUpperCase() === "DESC" ? -1 : 1;
      indexedRows.sort((a, b) => String(a.row[orderCol] ?? "").localeCompare(String(b.row[orderCol] ?? ""), "ja") * dir);
    }

    if (/^COUNT\(\*\)$/i.test(colsRaw.trim())) {
      const cnt = [{ count: indexedRows.length }];
      return { rows: cnt, raw: cnt, tableName: tblName, elapsedMs: Math.round(performance.now() - t0) };
    }

    indexedRows = indexedRows.slice(0, limitRaw ? Math.min(Number(limitRaw), 500) : 200);
    const selectAll = colsRaw.trim() === "*";
    const cols = selectAll ? null : colsRaw.split(",").map((c) => c.trim().replace(/^["`]|["`]$/g, ""));
    const rows = indexedRows.map(({ row, idx }) => {
      const o = {};
      if (selectAll) {
        Object.assign(o, row);
      } else {
        cols.forEach((c) => { if (c in row) o[c] = row[c]; });
      }
      Object.defineProperty(o, "__rowIdx", { value: idx, enumerable: false });
      return o;
    });
    return { rows, raw: rows, tableName: tblName, isLocalTable: true, elapsedMs: Math.round(performance.now() - t0) };
  }

  function tryExecuteLocalCsvSql(csvTables, sqlText) {
    const t0 = performance.now();
    const tables = csvTables || {};
    const stmts = splitSqlStatements(sqlText);
    if (!stmts.length) return null;

    let lastRes = null;
    let anyMutated = false;
    for (const stmt of stmts) {
      const res = executeSingleLocalSql(tables, stmt, t0);
      if (!res) return null;
      if (res.mutated) anyMutated = true;
      lastRes = res;
    }

    if (lastRes) {
      lastRes.mutated = anyMutated;
      lastRes.executedCount = stmts.length;
      lastRes.elapsedMs = Math.round(performance.now() - t0);
    }
    return lastRes;
  }

  return {
    cleanName,
    parseCsv,
    toCsv,
    downloadCsv,
    extractStructuredFromAiText,
    tryExecuteLocalCsvSql
  };
})();
