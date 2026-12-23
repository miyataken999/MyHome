/**
 * MYHOME リモートマウント＆SQLite/DuckDB 両対応ヘルパー
 * - 本丸のSupabaseには一切触れず、テスト用DB (.duckdb / .sqlite) を
 *   安全にフェッチしてブラウザ内 DuckDB-Wasm へマウントするための軽量モジュールです。
 */

export const TEST_REMOTE_PRESETS = {
  duckdb: "./db/wa_remote_test.duckdb",
  sqlite: "./db/wa_remote_test.sqlite"
};

/**
 * URL またはローカルファイルパスからバイナリを取得し、拡張子に応じてマウントする
 * @param {string} url - .duckdb または .sqlite のURL
 * @param {object} deps - { duckDbInstance, duckConn, initSqlJs }
 */
export async function mountRemoteTestDb(url, { duckDbInstance, duckConn, initSqlJs }) {
  if (!url) throw new Error("リモートURLを指定してください");

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`リモートDBの取得に失敗しました (${res.status}): ${url}`);
  }

  const buffer = new Uint8Array(await res.arrayBuffer());
  const cleanName = url.split("?")[0].split("/").pop() || "remote_test.db";
  const lower = cleanName.toLowerCase();

  // 1. DuckDB (.duckdb) の場合
  if (lower.endsWith(".duckdb")) {
    await duckDbInstance.registerFileBuffer(cleanName, buffer);
    const alias = "remote_test";
    await duckConn.query(`DETACH DATABASE IF EXISTS ${alias};`);
    await duckConn.query(`ATTACH '${cleanName}' AS ${alias} (READ_ONLY);`);
    return { engine: "duckdb", alias, fileName: cleanName };
  }

  // 2. SQLite (.sqlite / .sqlite3 / .db) の場合
  if (lower.endsWith(".sqlite") || lower.endsWith(".sqlite3") || lower.endsWith(".db")) {
    if (typeof initSqlJs !== "function") {
      throw new Error("SQLiteマウントには sql.js (initSqlJs) が必要です");
    }
    const SQL = await initSqlJs();
    const sqliteDb = new SQL.Database(buffer);

    const tablesRes = sqliteDb.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
    );
    const tables = tablesRes[0]?.values?.map((row) => row[0]) || [];

    for (const tableName of tables) {
      const dataRes = sqliteDb.exec(`SELECT * FROM "${tableName}";`);
      if (!dataRes.length) continue;

      const { columns, values } = dataRes[0];
      const rows = values.map((vals) => {
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col] = vals[idx];
        });
        return obj;
      });

      const jsonName = `__sqlite_${tableName}.json`;
      await duckDbInstance.registerFileText(jsonName, JSON.stringify(rows));
      await duckConn.query(
        `CREATE OR REPLACE TABLE "${tableName}" AS SELECT * FROM read_json_auto('${jsonName}');`
      );
    }

    sqliteDb.close();
    return { engine: "sqlite", tables, fileName: cleanName };
  }

  throw new Error(`未対応の拡張子です: ${cleanName} (.duckdb または .sqlite を指定してください)`);
}
