/**
 * ============================================================================
 * MYHOME マイページ用 GAS ブリッジ (Code.gs)
 * AppSheet API v2 + Supabase REST API 両対応
 *
 * 【事前設定：スクリプトプロパティ (PropertiesService)】
 * - APPSHEET_APP_ID      : AppSheet の App ID
 * - APPSHEET_ACCESS_KEY  : AppSheet の Application Access Key
 * - APPSHEET_TABLE_NAME  : 対象テーブル名（例: mypage_items）
 * - APPSHEET_USERS_TABLE : ユーザーテーブル名（例: mypage_users）
 * - SUPABASE_URL         : https://xxxx.supabase.co（任意：Supabase併用時）
 * - SUPABASE_KEY         : Supabase API Key（任意：Supabase併用時）
 * ============================================================================
 */

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('🏠 MYHOME マイページ (AppSheet × Supabase)')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * 外部HTML（GitHub Pages / Google Sites / ローカル1HTML）からの POST リクエスト受付
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();
    let result = null;

    if (action === 'login') {
      result = loginMypageUser(body.email, body.passcode, body.backend || 'appsheet');
    } else if (action === 'findItems') {
      result = findMyPageItems(body.email, body.backend || 'appsheet');
    } else if (action === 'addItem') {
      result = addMyPageItem(body.row, body.backend || 'appsheet');
    } else if (action === 'editItem') {
      result = editMyPageItem(body.row, body.backend || 'appsheet');
    } else if (action === 'deleteItem') {
      result = deleteMyPageItem(body.item_id, body.email, body.backend || 'appsheet');
    } else {
      throw new Error('未対応の action です: ' + action);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, data: result }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message || String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * スクリプトプロパティから設定を取得
 */
function getMyPageConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    appId: props.getProperty('APPSHEET_APP_ID') || '',
    accessKey: props.getProperty('APPSHEET_ACCESS_KEY') || '',
    itemsTable: props.getProperty('APPSHEET_TABLE_NAME') || 'mypage_items',
    usersTable: props.getProperty('APPSHEET_USERS_TABLE') || 'mypage_users',
    sbUrl: (props.getProperty('SUPABASE_URL') || '').replace(/\/+$/, ''),
    sbKey: props.getProperty('SUPABASE_KEY') || ''
  };
}

/**
 * AppSheet API v2 共通リクエスト
 */
function callAppSheetApi_(tableName, action, rows, customProps) {
  const cfg = getMyPageConfig_();
  if (!cfg.appId || !cfg.accessKey) {
    throw new Error('ScriptProperties に APPSHEET_APP_ID と APPSHEET_ACCESS_KEY を設定してください。');
  }
  const url = 'https://www.appsheet.com/api/v2/apps/' +
    encodeURIComponent(cfg.appId) + '/tables/' +
    encodeURIComponent(tableName) + '/Action';

  const payload = {
    Action: action,
    Properties: Object.assign({
      Locale: 'ja-JP',
      Timezone: 'Asia/Tokyo'
    }, customProps || {}),
    Rows: rows || []
  };

  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { applicationAccessKey: cfg.accessKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('AppSheet API Error [' + code + ']: ' + text);
  }
  return text ? JSON.parse(text) : [];
}

/**
 * Supabase REST 共通リクエスト
 */
function callSupabaseRest_(path, method, bodyObj) {
  const cfg = getMyPageConfig_();
  if (!cfg.sbUrl || !cfg.sbKey) {
    throw new Error('ScriptProperties に SUPABASE_URL と SUPABASE_KEY を設定してください。');
  }
  const opts = {
    method: (method || 'get').toLowerCase(),
    contentType: 'application/json',
    headers: {
      apikey: cfg.sbKey,
      Authorization: 'Bearer ' + cfg.sbKey,
      Prefer: 'return=representation'
    },
    muteHttpExceptions: true
  };
  if (bodyObj !== undefined && bodyObj !== null) {
    opts.payload = JSON.stringify(bodyObj);
  }
  const res = UrlFetchApp.fetch(cfg.sbUrl + '/rest/v1/' + path, opts);
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Supabase Error [' + code + ']: ' + text);
  }
  return text ? JSON.parse(text) : [];
}

/**
 * ログイン認証（email + passcode 照合）
 */
function loginMypageUser(email, passcode, backend) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(passcode || '').trim();
  if (!cleanEmail || !cleanPass) {
    throw new Error('メールアドレスとパスコードを入力してください。');
  }

  let users = [];
  const cfg = getMyPageConfig_();
  if (backend === 'supabase') {
    users = callSupabaseRest_(
      'mypage_users?email=eq.' + encodeURIComponent(cleanEmail) + '&is_active=eq.true&limit=1',
      'GET'
    );
  } else {
    const selector = 'Filter(' + cfg.usersTable + ', AND([email] = "' + cleanEmail + '", [passcode] = "' + cleanPass + '"))';
    const raw = callAppSheetApi_(cfg.usersTable, 'Find', [], { Selector: selector });
    users = Array.isArray(raw) ? raw : (raw.Rows || []);
  }

  const user = users.find(function(u) {
    return String(u.email || '').trim().toLowerCase() === cleanEmail &&
           String(u.passcode || '').trim() === cleanPass;
  });

  if (!user) {
    throw new Error('メールアドレスまたはパスコードが一致しません。');
  }

  return {
    email: user.email,
    display_name: user.display_name || cleanEmail,
    role: user.role || 'member',
    avatar_emoji: user.avatar_emoji || '🏠',
    department: user.department || 'MYHOME'
  };
}

/**
 * ログイン本人分の明細を取得 (Find + Filter)
 */
function findMyPageItems(email, backend) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) throw new Error('email が指定されていません。');
  const cfg = getMyPageConfig_();

  if (backend === 'supabase') {
    return callSupabaseRest_(
      'mypage_items?owner_email=eq.' + encodeURIComponent(cleanEmail) + '&order=updated_at.desc',
      'GET'
    );
  }

  const selector = 'Filter(' + cfg.itemsTable + ', [owner_email] = "' + cleanEmail + '")';
  const raw = callAppSheetApi_(cfg.itemsTable, 'Find', [], { Selector: selector });
  return Array.isArray(raw) ? raw : (raw.Rows || []);
}

/**
 * 新規登録 (Add)
 */
function addMyPageItem(row, backend) {
  const cfg = getMyPageConfig_();
  const item = Object.assign({}, row || {});
  if (!item.item_id) {
    item.item_id = 'MY-' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'MMddHHmmss');
  }
  if (backend === 'supabase') {
    return callSupabaseRest_('mypage_items', 'POST', [item]);
  }
  return callAppSheetApi_(cfg.itemsTable, 'Add', [item]);
}

/**
 * 更新 (Edit) ※ Key列 item_id が必須
 */
function editMyPageItem(row, backend) {
  const cfg = getMyPageConfig_();
  if (!row || !row.item_id) throw new Error('更新には item_id が必須です。');
  if (backend === 'supabase') {
    return callSupabaseRest_(
      'mypage_items?item_id=eq.' + encodeURIComponent(row.item_id),
      'PATCH',
      row
    );
  }
  return callAppSheetApi_(cfg.itemsTable, 'Edit', [row]);
}

/**
 * 削除 (Delete) ※ Key列 item_id が必須
 */
function deleteMyPageItem(itemId, email, backend) {
  const cfg = getMyPageConfig_();
  if (!itemId) throw new Error('削除には item_id が必須です。');
  if (backend === 'supabase') {
    return callSupabaseRest_(
      'mypage_items?item_id=eq.' + encodeURIComponent(itemId) + '&owner_email=eq.' + encodeURIComponent(email || ''),
      'DELETE'
    );
  }
  return callAppSheetApi_(cfg.itemsTable, 'Delete', [{ item_id: itemId }]);
}
