// ツールバーの拡張機能アイコンをクリックしたら、どの画面でもそのままサイドパネルを開く
function setupSidePanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((err) => console.error("setPanelBehavior error:", err));
  }
}

chrome.runtime.onInstalled.addListener(() => {
  setupSidePanelBehavior();

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "myhome_send_selection",
      title: "🏠 選択内容を Myホーム へ送る",
      contexts: ["selection", "page"]
    });
  });
});

chrome.runtime.onStartup.addListener(() => {
  setupSidePanelBehavior();
});

// 右クリックメニューが押されたら選択テキストを一時保存してサイドパネルを開く
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "myhome_send_selection") {
    const draftText = info.selectionText ? info.selectionText.trim() : "";
    const pageTitle = tab && tab.title ? tab.title : "";
    const pageUrl = tab && tab.url ? tab.url : "";

    chrome.storage.local.set(
      {
        myhome_draft_selection: draftText,
        myhome_draft_page_title: pageTitle,
        myhome_draft_page_url: pageUrl,
        myhome_draft_ts: Date.now()
      },
      () => {
        if (tab && tab.windowId && chrome.sidePanel && chrome.sidePanel.open) {
          chrome.sidePanel
            .open({ windowId: tab.windowId })
            .catch((err) => console.error("sidePanel.open error:", err));
        }
      }
    );
  }
});
