# Google Apps Script doGet Webアプリ埋め込み統合仕様書：X-Frame-Options解除とゼロコストポータルハブの完全実装

## 1. ゼロコスト埋め込みハブの構造と設計思想

エンタープライズおよびスモールビジネスのDX推進において、最大の障壁となるのはインフラの維持管理コストと認証連携の複雑さです。一般的なWebアプリケーションを構築する場合、仮想サーバーやコンテナ基盤（AWS ECS、Cloud Run、Vercel等）の常時稼働費用、独自ドメインの取得・維持費、SSL/TLS証明書の更新管理、そして厳格なCORS（Cross-Origin Resource Sharing）設定への対応が不可避となります。

これに対し、Google Apps Script（GAS）のWebアプリケーション公開機能（`doGet` エントリポイント）をハブとして活用するアーキテクチャは、インフラ運用費完全0円、常時稼働監視不要、Google Workspace標準の強固な認証基盤という絶大な実務的優位性を提供します。特に、GoogleスプレッドシートやGoogleドライブ、Gmailといった社内資産と直接結合された動的UIを、外部のあらゆるWebポータルや2Dメタバース空間に「小窓（iframe）」として即座に埋め込める柔軟性は、他のクラウドサービスでは容易に再現できない強力な武器となります。

しかし、GASをiframe埋め込み用のハブとして成立させるためには、ブラウザのクリックジャッキング攻撃を防ぐためのセキュリティヘッダーである `X-Frame-Options` の制約を正しく解除しなければなりません。標準状態のGAS Webアプリは、外部オリジンからのフレーム埋め込みを拒絶するように構成されています。本仕様書では、`HtmlService.XFrameOptionsMode.ALLOWALL` を中核とした最小完全コード、公開デプロイのセキュリティガバナンス、そして主要な統合先（Googleサイト、WorkAdventure、単一HTML母艦）への実践的な接続パターンを体系化します。

---

## 2. コア実装：X-Frame-Options解除付き doGet.gs 最小完全雛形

GASプロジェクトにおいて、Webリクエストを受信してHTMLインターフェースを出力する役割を担うのが `doGet(e)` 関数です。埋め込みを成功させるためには、出力オブジェクトの生成時に適切なメソッドチェーンを適用し、フレーム許可とレスポンシブ表示のメタタグを確実に付与する必要があります。

サーバーサイド側では、クエリパラメータ `e.parameter` を介して表示すべき画面やUIテーマを受け取り、動的にHTMLテンプレートへ変数を渡します。万一、指定されたファイルが存在しない場合やスクリプト実行時エラーが発生した場合でも、白画面や500エラーで停止させず、安全なエラーカードを返す堅牢なフォールバック機構を内蔵しています。

### doGet.gs サーバーサイド実装コード

以下のコードは、単一のGASプロジェクト内に配置する完成版コントローラーです。

```javascript
/**
 * ============================================================================
 * MyHomeStudio: doGet Webアプリ埋め込みハブ コントローラー
 * ファイル名: doGet.gs
 * ============================================================================
 */

/**
 * HTTP GETリクエストのエントリポイント
 * @param {Object} e イベントパラメータ (e.parameter, e.queryString 等)
 * @return {HtmlOutput} X-Frame-Options解除済みのHTML出力オブジェクト
 */
function doGet(e) {
  try {
    // 1. クエリパラメータの安全な取得
    const params = e && e.parameter ? e.parameter : {};
    const page = params.page ? String(params.page).trim() : 'index';
    const theme = params.theme ? String(params.theme).trim() : 'dark';

    // 2. HTMLテンプレートの解決と動的データの注入
    let htmlOutput;
    if (page === 'index' && typeof HtmlService.createTemplateFromFile === 'function') {
      try {
        const template = HtmlService.createTemplateFromFile('index');
        template.queryParamPage = page;
        template.queryParamTheme = theme;
        template.serverTimestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
        htmlOutput = template.evaluate();
      } catch (templateErr) {
        // テンプレートファイル未配備時の軽量フォールバック
        htmlOutput = HtmlService.createHtmlOutput(buildFallbackHtml_(page, theme));
      }
    } else {
      htmlOutput = HtmlService.createHtmlOutput(buildFallbackHtml_(page, theme));
    }

    // 3. 【最重要】iframe埋め込み許可設定とレスポンシブメタタグの付与
    return htmlOutput
      .setTitle('MyHome Hub Console')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // 外部オリジンでのiframe埋め込みを許可
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');

  } catch (err) {
    // 例外発生時も白画面やHTTP 500で放置せず、安全なエラーカードを返却
    return HtmlService.createHtmlOutput(`
      <div style="font-family:sans-serif; padding:16px; background:#fff1f2; color:#9f1239; border:1px solid #fecdd3; border-radius:8px;">
        <h4 style="margin:0 0 8px 0;">⚠️ ポータルハブ起動エラー</h4>
        <div style="font-size:12px;">${escapeHtml_(err.message)}</div>
      </div>
    `)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
}

/**
 * 外部埋め込み用フォールバックHTMLビルダー
 * @param {string} page 表示識別子
 * @param {string} theme テーマ識別子
 * @return {string} 完全なHTML文字列
 */
function buildFallbackHtml_(page, theme) {
  const isDark = theme !== 'light';
  const bgColor = isDark ? '#0f172a' : '#ffffff';
  const textColor = isDark ? '#f8fafc' : '#1e293b';
  const cardBg = isDark ? '#1e293b' : '#f8f9fa';
  const borderColor = isDark ? '#334155' : '#e2e8f0';

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <base target="_top">
  <meta charset="UTF-8">
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: ${bgColor};
      color: ${textColor};
      font-size: 13px;
    }
    .card {
      background: ${cardBg};
      border: 1px solid ${borderColor};
      border-radius: 8px;
      padding: 12px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .badge {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 999px;
      background: #064e3b;
      color: #a7f3d0;
      font-weight: bold;
    }
    button {
      background: #ea580c;
      color: #fff;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
      width: 100%;
      margin-top: 8px;
    }
    button:hover { filter: brightness(1.1); }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span style="font-weight:bold; color:#38bdf8;">🏠 MyHome Hub (${escapeHtml_(page)})</span>
      <span class="badge">ONLINE</span>
    </div>
    <div style="font-size:11px; color:#94a3b8; margin-bottom:8px;">
      埋め込みWebアプリが正常稼働中
    </div>
    <button type="button" onclick="pingServer()">⚡ サーバー応答テスト</button>
    <div id="status" style="margin-top:6px; font-size:11px; font-weight:bold;"></div>
  </div>

  <script>
    function pingServer() {
      const st = document.getElementById('status');
      st.textContent = '⏳ 処理中...';
      google.script.run
        .withSuccessHandler(function(res) {
          st.textContent = '✅ 応答OK: ' + res;
          st.style.color = '#34d399';
        })
        .withFailureHandler(function(err) {
          st.textContent = '❌ エラー: ' + err.message;
          st.style.color = '#f87171';
        })
        .apiPing();
    }
  </script>
</body>
</html>`;
}

/**
 * 動作確認用サーバーサイド関数
 * @return {string} 実行タイムスタンプ
 */
function apiPing() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Tokyo', 'HH:mm:ss');
}

/**
 * 文字列サニタイズヘルパー
 */
function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
```

---

## 3. デプロイ設定とセキュリティガバナンス

GASを外部ポータルへ埋め込むにあたり、コード自体の正しさと同等に極めて重要なのが「ウェブアプリとしての公開設定」です。設定の組み合わせを誤ると、埋め込み先でGoogleのログイン画面が無限ループしたり、権限不足エラー（403 Forbidden）が発生したりする原因となります。

### デプロイ権限の選択基準

GASエディタ右上の「デプロイ」から「新しいデプロイ」を開き、種類の歯車アイコンから「ウェブアプリ」を選択した際、以下の2項目の設定が決定的な役割を果たします。

| 設定項目 | 選択肢 | 推奨値と挙動の詳細 |
| :--- | :--- | :--- |
| **次のユーザーとして実行 (Execute as)** | **自分 (Me)** | **【強く推奨】** スクリプトの作成者（オーナー）の権限でコードが実行されます。埋め込み先を閲覧するエンドユーザーがGoogleアカウントを持っていなくても、あるいはスプレッドシートへの直接権限を持っていなくても、GAS経由で安全にデータを読み書きできます。 |
|  | **アクセスしているユーザー (User accessing the web app)** | 閲覧者自身のGoogle権限で実行されます。閲覧者全員に関連スプレッドシートやAPIのアクセス権を個別に付与する必要があり、Google Sites外やWorkAdventure等の匿名環境では認証が通らず動作しません。 |
| **アクセスできるユーザー (Who has access)** | **全員 (Anyone)** | **【外部・2Dメタバース埋め込み時】** Googleアカウントの有無を問わずアクセスを許可します。公開ポータルやWorkAdventure空間に埋め込む場合はこの設定が必須となります。機密データ保護はGAS側のロジックで制御します。 |
|  | **全員（Googleアカウント所有者）** | ログイン済みのGoogleユーザーのみに制限します。社内ポータル等で閲覧者を組織外に漏らしたくない場合に適しています。 |

### デプロイURLの構造と即時反映ルール

Webアプリとしてデプロイを完了すると、以下の形式のURLが発行されます。

*   **本番公開URL (`/exec`)**: `https://script.google.com/macros/s/AKfycb.../exec`
*   **テスト開発URL (`/dev`)**: `https://script.google.com/macros/s/AKfycb.../dev`

外部のWebサイトやiframeには、必ず `/exec` で終わる本番URLを埋め込みます。GASの仕様上、`/exec` の内容は固定されたバージョン（デプロイメント）を参照するため、コードを更新した際は「デプロイを管理」から**必ず「新バージョン」を発行してデプロイを更新**しなければ、外部の埋め込み画面に最新の変更が反映されません。

なお、クエリパラメータを渡すことで、同一のデプロイURLのまま表示内容や挙動を切り替えることが可能です。
例：`https://script.google.com/macros/s/AKfycb.../exec?page=inventory&theme=dark`

---

## 4. 主要ターゲット環境への埋め込みブループリント

完成した `doGet` 公開URLは、HTMLの `iframe` タグをサポートするあらゆるWebプラットフォームへシームレスに統合できます。代表的な3つのユースケースにおける具体的な組み込み手順を解説します。

### ブループリントA：Googleサイト（社内ポータル）への統合
Googleサイトは、組織内の業務ポータルを作成するための最も身近なプラットフォームです。

1. Googleサイトの編集画面を開き、右側サイドパネルの「挿入」タブから「埋め込み」アイコンをクリックします。
2. 「URLから」タブを選択し、発行されたGASの公開URL（`.../exec`）を貼り付けます。
3. プレビューが表示されたら「挿入」をクリックし、画面上で適切な幅と高さにコンテナサイズを拡大調整します。
4. これにより、全社ポータルのトップページ内に、常時稼働する業務実行コンソールが追加インフラ費ゼロで埋め込まれます。

### ブループリントB：WorkAdventure（2Dメタバース空間）への統合
WorkAdventureなどの仮想オフィスプラットフォームでは、マップ内の特定のオブジェクトやゾーンにURLを紐づけることで、アバターが近づいた際に自動ポップアップさせる動的ツールとして機能します。

マップエディタ（Tiled等）またはWorkAdventure Scripting APIにおいて、以下のプロパティを設定します。

```javascript
// WorkAdventure Scripting API による動的ポップアップ起動例
WA.room.onEnterZone('calc_room', () => {
  WA.ui.openPopup(
    'calc_popup',
    '社内計算コンソールを起動中...',
    [
      {
        label: '閉じる',
        className: 'secondary',
        callback: (popup) => { popup.close(); }
      }
    ]
  );
  
  // iframeモーダルとしてGAS Webアプリを画面右側へ展開
  WA.nav.openTab('https://script.google.com/macros/s/AKfycb.../exec?page=calc&theme=dark');
});
```

アバターが特定のデスクや部屋に歩いて入るだけで、スプレッドシート直結の業務ツールがパッと立ち上がり、作業が完了するとアバターが離れて閉じるという直感的な作業体験が実現します。

### ブループリントC：単一HTML母艦（Web IDE Studio）への組み込み
デスクトップやローカルブラウザで稼働する自作の単一HTMLポータルや母艦IDEにおいて、`doGet` Webアプリをiframeとして安全にホストするパターンです。

```html
<!-- 親Webページ / 単一HTML母艦側での埋め込み実装 -->
<div class="iframe-container" style="position:relative; width:100%; height:450px; border:1px solid #334155; border-radius:8px; overflow:hidden;">
  <iframe 
    src="https://script.google.com/macros/s/AKfycb.../exec?page=living"
    style="width:100%; height:100%; border:none;"
    allow="clipboard-read; clipboard-write;"
    sandbox="allow-scripts allow-same-origin allow-forms allow-popups">
  </iframe>
</div>
```

親フレームとの通信が必要な場合は、`postMessage` APIを併用することで、iframe内のGAS画面と親ポータル間で安全にイベントを送受信することが可能です。

---

## 5. 設計判断マトリクスと運用トラブルシューティング

システムのアーキテクチャを選定するにあたり、GASの `doGet` 埋め込みモデルと、従来のサーバーホスティング手法を比較した意思決定マトリクスを以下に示します。

インフラコスト、認証保守の手間、そして実行時間制約のトレードオフを理解することが、適切な技術選定の前提となります。

| 比較評価軸 | GAS doGet Webアプリ埋め込み | クラウドコンテナ (Cloud Run / ECS) | 静的ホスティング (Vercel / Pages) |
| :--- | :--- | :--- | :--- |
| **月額インフラ費用** | **完全0円（無制限）** | 従量課金または月額数千円〜 | 無料枠超過時に課金 |
| **ドメイン・SSL保守** | **不要（Google公式SSL完全保証）** | ドメイン管理・SSL更新が必須 | ドメイン設定が必要 |
| **Google環境との親和性** | **最高（Sheets/Drive等に直接アクセス）** | サービスアカウント認証の構築が必要 | バックエンドAPIが別途必要 |
| **初期デプロイ難易度** | **極めて容易（数クリックで完了）** | Dockerfile作成、CI/CD構築が必要 | Git連携・ビルド設定が必要 |
| **最大実行時間制約** | **1リクエストあたり最大6分** | 15分〜無制限 | 10秒〜60秒（関数制限） |
| **推奨適用シーン** | 社内ポータル、業務ツール、ダッシュボード | 大規模BtoCサービス、高頻度WebSocket | 公開ブログ、マーケティング静的LP |

### 実務で遭遇する代表的トラブルと回避策

運用現場においてiframe埋め込みが失敗する際、主な原因は以下の3点に集約されます。

1. **iframe内が真っ白になり「接続が拒否されました」と表示される**
   * **原因**: `setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)` の指定が漏れているか、メソッドチェーンの途中で失われています。
   * **対策**: `HtmlService.createHtmlOutput(...)` または `template.evaluate()` の直後で必ず上記メソッドを呼び出してください。
2. **「Googleにログインしてください」という画面がiframe内でループする**
   * **原因**: サードパーティCookieがブラウザ側（ChromeやSafari）でブロックされているか、デプロイのアクセス権が「自分のみ」になっています。
   * **対策**: デプロイ設定の「アクセスできるユーザー」を「全員（Anyone）」に変更し、更新デプロイを発行してください。
3. **コードを修正したのに埋め込み画面が以前のバージョンのまま変わらない**
   * **原因**: `/exec` の公開URLは、明示的にデプロイバージョンを更新しない限り古いスナップショットを実行し続けます。
   * **対策**: GASエディタの「デプロイ」➔「デプロイを管理」を開き、該当デプロイの鉛筆アイコンをクリックして「バージョン: 新バージョン」を選択した上で「保存」を実行してください。
