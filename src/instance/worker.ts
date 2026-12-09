import { offerChromeTab, registerChromeTabWorker } from "./chrome-tab-worker";

void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }).catch(() => undefined);

chrome.runtime.onInstalled.addListener(() => {
  // An upgrade from the companion release may still hold its all-site grants.
  void chrome.permissions.getAll().then(({ origins = [] }) => {
    const broadOrigins = origins.filter((origin) => /^https?:\/\/\*\/\*$/.test(origin) || origin === "<all_urls>");
    if (broadOrigins.length) return chrome.permissions.remove({ origins: broadOrigins });
  }).catch(() => undefined);
});

chrome.action.onClicked.addListener((tab) => {
  // The action click grants activeTab and is also the gesture for sidePanel.open.
  void chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => undefined);
  void offerChromeTab(tab).catch(() => undefined);
});
registerChromeTabWorker();
