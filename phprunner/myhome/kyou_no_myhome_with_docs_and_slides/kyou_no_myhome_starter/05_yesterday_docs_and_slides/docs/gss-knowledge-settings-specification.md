# GSSナレッジ連携＆詳細情報書き出し設定仕様書

## 1. 基本アーキテクチャと真実の単一情報源（SSOT）方針

本仕様書は、自律型BPMS基盤（MyHomeStudio）において専属AIパートナー「Gemi」の永続ナレッジ拠点としてGoogleスプレッドシート（GSS）をバインドし、蓄積された辞書ルール、業務プロトコル、実行ログを正確かつ漏れなく構造化データ（JSON / SQL / Parquet）として外部へ書き出すための設定基準書である。

本システムでは、外部の高額な専用ベクトルデータベースや常時稼働サーバー群を排除し、使い慣れたGoogleスプレッドシートを現場フロント兼マスター台帳（Single Source of Truth: SSOT）として位置づける。ブラウザ内OLAPエンジンであるDuckDB-Wasm、リアルタイム通信基盤のSupabase、およびサーバーレス実行層のGoogle Apps Script（GAS）を安全なシークレット管理のもとで連携させ、最小限のオーバーヘッドで双方向のデータ循環を実現する。

```text
┌─────────────────────────────────────────────────────────────┐
│ 【現場フロント / 台帳】 Google スプレッドシート (GSS)       │
│  ・01_受付データ / 02_AI辞書ルール / 03_実行ログ             │
└──────────────┬───────────────────────────────▲──────────────┘
               │ (gssPullSheet / JSON化)       │ (gssPushSheet / 上書き・追記)
               ▼                               │
┌──────────────────────────────┐ ┌─────────────┴──────────────┐
│ 【ローカル脳】 DuckDB-Wasm    │ │ 【クラウド神経網】 Supabase │
│  ・gss_table (ミリ秒SQL推論) │ │  ・gemi_enterprise_memories│
│  ・クレンジング＆抽出        │ │  ・chat_messages / Realtime│
└──────────────────────────────┘ └────────────────────────────┘
```

---

## 2. GSS標準シート構成およびスキーマ定義

GSSをナレッジベースとして設定する際、コンテナGAS（または親ライブラリ）の初回起動時に自動生成される標準3シート（および集計出力用1シート）のスキーマ定義は以下の通り規定する。

### 2.1. 02_AI辞書ルール（Gemiママの知識・行動指針台帳）
AIが思考・判断・セル挿入を行う際のマスターナレッジを格納する中核シート。

| カラム名 | データ型 | 必須 | 役割・格納データ例 |
| :--- | :--- | :---: | :--- |
| `id` | VARCHAR | ◯ | ルール識別子（例: `rule-01`, `rule-MMdd-HHmmss`） |
| `category` | VARCHAR | ◯ | カテゴリ分類（例: `定型文`, `EQ Gate`, `SQL定型`, `運用`） |
| `label` | VARCHAR | ◯ | サイドバーおよびUIでの表示タイトル（例: `3行確認パス`） |
| `body` | TEXT | ◯ | プロンプト本文、定型文、または実行対象SQL構文 |

### 2.2. 01_受付データ（現場タスクおよび業務インプット台帳）
現場から届いた問い合わせ、未処理タスク、外部Webhook連携データを格納するシート。

| カラム名 | データ型 | 必須 | 役割・格納データ例 |
| :--- | :--- | :---: | :--- |
| `id` | VARCHAR | ◯ | タスク識別子（例: `req-001`, `task-uuid`） |
| `date` | VARCHAR | ◯ | 発生日付（フォーマット: `YYYY-MM-DD`） |
| `category` | VARCHAR | ◯ | 業務種別（例: `基盤`, `SQL`, `記憶`, `監査`） |
| `summary` | TEXT | ◯ | 依頼内容の要約・詳細本文 |
| `status` | VARCHAR | ◯ | 進行ステータス（`pending`, `進行中`, `完了`） |

### 2.3. 03_実行ログ（チェックポイント・監査証跡台帳）
作業の一区切り、セル操作、AI推論実行のタイムスタンプと監査証跡を記録するシート。

| カラム名 | データ型 | 必須 | 役割・格納データ例 |
| :--- | :--- | :---: | :--- |
| `timestamp` | VARCHAR | ◯ | 実行日時（フォーマット: `YYYY-MM-DD HH:mm:ss`） |
| `actor` | VARCHAR | ◯ | 実行主体（例: `Gemi_Sidebar`, `darling_ui`, `audit_guard`） |
| `action` | VARCHAR | ◯ | 実行アクション（例: `CHECKPOINT`, `INSERT_CELL`, `PUSH_SQL`） |
| `detail` | TEXT | - | 操作詳細、対象セル番地（`Sheet1!B2`）、引数概要 |

### 2.4. 04_SQL集計結果（DuckDB演算結果の反映先シート）
DuckDB-Wasmで実行されたSQLクエリの演算・クレンジング結果が上書きまたは追記される動的シート。1行目はSQLの抽出カラム名が自動設定される。

---

## 3. スクリプトプロパティ（環境変数・シークレット）設定一覧

クライアントHTMLや公開リポジトリ（GitHub）への鍵露出を完全に遮断し、GASサーバーサイド（PropertiesService）に安全に隔離管理すべき必須環境変数の一覧である。

| プロパティ名（Key） | 設定値・形式 | 役割と利用コンポーネント |
| :--- | :--- | :--- |
| `PARENT_SS_ID` | 文字列（空欄またはGSS ID） | 親ライブラリGSSの固有ID。空欄時はアクティブGSS自身を参照。 |
| `SUPABASE_URL` | `https://<PROJECT_REF>.supabase.co` | SupabaseプロジェクトのベースURL。 |
| `SUPABASE_KEY` | `eyJhbGci...`（anon key） | フロントエンドおよびRealtime購読用の公開アクセスキー。 |
| `SUPABASE_SERVICE_ROLE_KEY` | 管理者JWT（service_role） | DDL実行、メタデータ抽出、システム監査用の管理者キー（GAS隔離必須）。 |
| `GAS_CLIENT_ID` | `<CLIENT_ID>.apps.googleusercontent.com` | Google Cloud Platform OAuthクライアントID。 |
| `GAS_CLIENT_SECRET` | 秘匿文字列（GCP管理画面取得値） | OAuthクライアントシークレット。 |
| `GAS_REFRESH_TOKEN` | 秘匿トークン文字列 | Apps Script API（scripts.run, projects.content）実行用リフレッシュトークン。 |
| `GEMINI_API_KEY` | `AIzaSy...`（任意設定） | Gemiチャットおよびローカル推論連動用のAPIキー。 |

---

## 4. 双方向データ抽出・同期エンジン（Code.gs / ParentLib.gs 実装）

GSSのシートデータを取得してJSON配列に変換し、DuckDBやSupabaseへ橋渡しを行うサーバーサイド中核コードである。

```javascript
/**
 * GSSナレッジ連携・抽出中核コントローラー (ParentLib.gs)
 */
const PARENT_SS_ID = ''; // 空欄時は開いているGSS自身を参照
const SHEET_RECEPTION = '01_受付データ';
const SHEET_DICT = '02_AI辞書ルール';
const SHEET_LOG = '03_実行ログ';

function _resolveParentSpreadsheet_() {
  return PARENT_SS_ID
    ? SpreadsheetApp.openById(PARENT_SS_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * 標準シートの存在を保証し、存在しない場合は初期テンプレート行を展開
 */
function ensureStandardSheets() {
  const ss = _resolveParentSpreadsheet_();

  let dict = ss.getSheetByName(SHEET_DICT);
  if (!dict) {
    dict = ss.insertSheet(SHEET_DICT);
    dict.getRange(1, 1, 5, 4).setValues([
      ['id', 'category', 'label', 'body'],
      ['rule-01', '定型文', '定型あいさつ', 'いつも大変お世話になっております。'],
      ['rule-02', 'EQ Gate', '3行確認パス', '①確認済みの事実 ②未確認事項 ③判断してほしい1点 で整理します。'],
      ['rule-03', 'SQL定型', 'ステータス別集計SQL', 'SELECT status, COUNT(*) AS cnt FROM gss_table GROUP BY status ORDER BY cnt DESC;'],
      ['rule-04', '運用', '1区切り完了メモ', '📌 ここまでの作業を保存して、お茶休憩にします🍵']
    ]);
  }

  let reception = ss.getSheetByName(SHEET_RECEPTION);
  if (!reception) {
    reception = ss.insertSheet(SHEET_RECEPTION);
    reception.getRange(1, 1, 2, 5).setValues([
      ['id', 'date', 'category', 'summary', 'status'],
      ['req-001', '2026-12-01', '基盤', 'GSSナレッジ初期展開テスト', '完了']
    ]);
  }

  let logSheet = ss.getSheetByName(SHEET_LOG);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_LOG);
    logSheet.getRange(1, 1, 1, 4).setValues([
      ['timestamp', 'actor', 'action', 'detail']
    ]);
  }

  return { ok: true, spreadsheetName: ss.getName(), id: ss.getId() };
}

/**
 * 【GSS → JSON抽出 (Pull)】
 * 指定シートの全行データを1行目ヘッダー付きオブジェクト配列として書き出し
 */
function gssPullSheet(sheetName) {
  ensureStandardSheets();
  const ss = _resolveParentSpreadsheet_();
  const targetName = sheetName || SHEET_DICT;
  const sheet = ss.getSheetByName(targetName);
  if (!sheet) throw new Error('シートが存在しません: ' + targetName);

  const values = sheet.getDataRange().getValues();
  if (!values || values.length === 0) {
    return { ok: true, sheetName: targetName, columns: [], rows: [] };
  }

  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const headers = values[0].map((h, idx) => String(h || '').trim() || ('col_' + (idx + 1)));

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const rowArr = values[r];
    let hasValue = false;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const cell = rowArr[c];
      if (cell !== '' && cell !== null && cell !== undefined) hasValue = true;
      obj[headers[c]] = (cell instanceof Date)
        ? Utilities.formatDate(cell, tz, 'yyyy-MM-dd HH:mm:ss')
        : (cell === null || cell === undefined ? '' : String(cell));
    }
    if (hasValue) rows.push(obj);
  }

  return {
    ok: true,
    spreadsheetTitle: ss.getName(),
    spreadsheetId: ss.getId(),
    sheetName: targetName,
    columns: headers,
    rowCount: rows.length,
    rows: rows
  };
}

/**
 * 【DuckDB / SQL結果 → GSS反映 (Push)】
 * SQL集計や抽出結果（columns, rows）をGSSシートへ上書きまたは追記反映
 */
function gssPushSheet(params) {
  const p = params || {};
  const ss = _resolveParentSpreadsheet_();
  const targetSheetName = String(p.sheetName || '04_SQL集計結果').trim();
  let sheet = ss.getSheetByName(targetSheetName);
  if (!sheet) sheet = ss.insertSheet(targetSheetName);

  const mode = String(p.mode || 'overwrite').toLowerCase();
  const cols = Array.isArray(p.columns) ? p.columns.map(String) : [];
  const rows = Array.isArray(p.rows) ? p.rows : [];

  if (cols.length === 0) return { ok: false, error: 'columns が空です' };

  const matrix = rows.map(r => cols.map(c => (r && r[c] !== undefined && r[c] !== null) ? r[c] : ''));

  if (mode === 'append') {
    if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, cols.length).setValues([cols]);
    if (matrix.length > 0) {
      sheet.getRange(Math.max(sheet.getLastRow() + 1, 2), 1, matrix.length, cols.length).setValues(matrix);
    }
  } else {
    sheet.clearContents();
    const all = [cols].concat(matrix);
    sheet.getRange(1, 1, all.length, cols.length).setValues(all);
  }

  SpreadsheetApp.flush();
  return { ok: true, sheetName: targetSheetName, mode: mode, writtenRows: matrix.length };
}

/**
 * セッションチェックポイントログの記録
 */
function recordCheckpointLog(action, detail) {
  const ss = _resolveParentSpreadsheet_();
  let logSheet = ss.getSheetByName(SHEET_LOG);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_LOG);
    logSheet.getRange(1, 1, 1, 4).setValues([['timestamp', 'actor', 'action', 'detail']]);
  }
  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  logSheet.appendRow([now, 'Gemi_CAO', String(action || 'CHECKPOINT'), String(detail || '')]);
  SpreadsheetApp.flush();
  return { ok: true, timestamp: now };
}
```

---

## 5. DuckDB-Wasm ＆ SQL over Web (SoW v1.0) によるナレッジ抽出・クエリ構文

ブラウザサイド（単一HTMLまたはサイドバーUI）において、`gssPullSheet` から吸い上げたJSONデータをインメモリテーブル `gss_table` にマウントし、高速抽出を行うための標準SQLテンプレートである。

### 5.1. DuckDBインメモリマウント手順
```javascript
// DuckDB-Wasm への登録とテーブル化
const pullRes = await google.script.run.gssPullSheet('02_AI辞書ルール');
await duckDbInstance.registerFileText('gss_table.json', JSON.stringify(pullRes.rows));
await duckDbConn.query(`DROP TABLE IF EXISTS gss_table;`);
await duckDbConn.query(`CREATE TABLE gss_table AS SELECT * FROM read_json_auto('gss_table.json');`);
```

### 5.2. 定番ナレッジ抽出・集計クエリ
```sql
-- 1. カテゴリ別のナレッジ保有件数集計
SELECT
  COALESCE(category, '一般') AS category,
  COUNT(*) AS total_rules,
  COUNT(DISTINCT label) AS unique_labels
FROM gss_table
GROUP BY category
ORDER BY total_rules DESC;

-- 2. 特定キーワード（EQ Gate / 監査関連）の完全抽出
SELECT id, label, body
FROM gss_table
WHERE category = 'EQ Gate' OR body LIKE '%確認%'
ORDER BY id ASC;

-- 3. 重複ルールのクレンジング（重複排除して別シートへ書き出す用）
SELECT DISTINCT id, category, label, body
FROM gss_table
WHERE id IS NOT NULL AND TRIM(id) <> '';
```

---

## 6. 一区切り完了（チェックポイント）検証プロトコル

設定および抽出処理の完了後は、無限ループや暴走を防ぐため「1操作1完結」の原則に従い、以下の手順で動作確認を実施する。

1. **GSSを開きメニュー確認**: スプレッドシート上部メニューに「🏠 MyHome 親子連携」が表示されていることを確認する。
2. **サイドバー起動と初期化**: 「サイドバーを開く」をクリックし、初回のみ「01_受付データ」「02_AI辞書ルール」「03_実行ログ」が自動展開されることを確認する。
3. **ナレッジ抽出テスト**: サイドバーの「📥 取込」または `gssPullSheet('02_AI辞書ルール')` を実行し、データ行がJSON配列として欠落なく返却されるか検証する。
4. **一区切りログ保存**: サイドバー上の「📌 今日の1区切り完了」ボタンを押下し、`03_実行ログ` に `CHECKPOINT` ログがタイムスタンプ付きで記録されることを確認して作業を終了する。
