import pageModule from "./tab-page.ts?script&module";
import { savedInstance } from "./connection";
import {
  CHROME_TAB_CONTRACT, CHROME_TAB_PORT, operationRequest, pageUrl, type TabDescription,
} from "./chrome-contract";

type Candidate = { offerId: string; tabId: number; windowId: number; origin: string; title: string };
type Share = Candidate & { id: string; instance: string; completed: Map<string, number> };
type Viewer = { port: chrome.runtime.Port; windowId: number; share?: Share; busy: boolean };
const viewers = new Set<Viewer>();
const candidateKey = (id: number) => `chrome-tab-candidate-${id}`;
const pageActions = new Set(["content", "detail", "scroll", "click", "type"]);

function post(viewer: Viewer, type: string, data = {}) {
  if (viewers.has(viewer)) viewer.port.postMessage({ type, ...data });
}

function revoke(viewer: Viewer) {
  if (!viewer.share) return;
  viewer.share = undefined;
  post(viewer, "revoked");
}

async function readCandidate(windowId: number): Promise<Candidate | undefined> {
  const key = candidateKey(windowId);
  return (await chrome.storage.session.get(key))[key];
}

export async function offerChromeTab(tab: chrome.tabs.Tab) {
  const url = pageUrl(tab.url);
  const key = candidateKey(tab.windowId);
  const instance = await savedInstance();
  if (!url || tab.id == null || tab.incognito || url.origin === instance?.origin || !tab.active) {
    await chrome.storage.session.remove(key);
    for (const viewer of viewers) {
      if (viewer.windowId === tab.windowId) post(viewer, "candidate");
    }
    return;
  }
  const candidate: Candidate = {
    offerId: crypto.randomUUID(), tabId: tab.id, windowId: tab.windowId, origin: url.origin, title: (tab.title || url.host).slice(0, 180),
  };
  await chrome.storage.session.set({ [key]: candidate });
  for (const viewer of viewers) {
    if (viewer.windowId === candidate.windowId) post(viewer, "candidate", { offerId: candidate.offerId, title: candidate.title });
  }
}

async function exactTab(candidate: Candidate): Promise<chrome.tabs.Tab & { id: number }> {
  const tab = await chrome.tabs.get(candidate.tabId);
  if (tab.id !== candidate.tabId || tab.windowId !== candidate.windowId || tab.incognito
      || pageUrl(tab.url)?.origin !== candidate.origin
      || (tab.pendingUrl && pageUrl(tab.pendingUrl)?.origin !== candidate.origin)) {
    throw new Error("Chrome access ended when the shared tab moved or changed sites. Share it again to continue.");
  }
  return tab as chrome.tabs.Tab & { id: number };
}

async function shareCandidate(viewer: Viewer, offerId: unknown) {
  const candidate = await readCandidate(viewer.windowId);
  if (!candidate || typeof offerId !== "string" || candidate.offerId !== offerId) throw new Error("Chrome switched to another tab. Select it from the toolbar again.");
  const instance = await savedInstance();
  if (!instance || instance.origin === candidate.origin) throw new Error("Choose a page outside the Agent Zero instance.");
  await exactTab(candidate);
  await probeDocument(candidate);
  const latest = await readCandidate(viewer.windowId);
  if (!viewers.has(viewer)) return;
  if (latest?.offerId !== offerId) throw new Error("Chrome switched to another tab. Try again.");
  const share = { ...candidate, id: crypto.randomUUID(), instance: instance.href, completed: new Map<string, number>() };
  viewer.share = share;
  post(viewer, "shared", { id: share.id, title: share.title });
}

async function probeDocument(candidate: Candidate): Promise<string> {
  const [document] = await chrome.scripting.executeScript({
    target: { tabId: candidate.tabId, frameIds: [0] },
    world: "ISOLATED",
    func: () => location.origin,
  });
  if (!document?.documentId || document.frameId !== 0 || document.result !== candidate.origin) {
    throw new Error("Chrome could not identify the shared top-level page.");
  }
  return document.documentId;
}

function describeTab(tab: chrome.tabs.Tab, share: Share): TabDescription {
  const url = pageUrl(tab.url)!;
  return { id: share.id, url: `${url.origin}${url.pathname}`, title: (tab.title || "").slice(0, 180), active: tab.active };
}

async function perform(viewer: Viewer, value: unknown, requestId: string) {
  const share = viewer.share;
  const request = share && operationRequest(value, share.id);
  if (!share || !request) {
    post(viewer, "response", { requestId, ok: false, error: "Chrome's tab share, target, or deadline changed." });
    return;
  }
  function current() {
    if (!viewers.has(viewer) || viewer.share !== share || Date.now() >= request!.deadline_ms) {
      throw new Error("The shared Chrome tab or action deadline changed.");
    }
  }
  if (viewer.busy) {
    post(viewer, "response", { requestId, ok: false, error: "Chrome is finishing another action on this tab." });
    return;
  }
  viewer.busy = true;
  try {
    for (const [id, expiry] of share.completed) {
      if (expiry <= Date.now()) share.completed.delete(id);
    }
    if (share.completed.has(request.op_id) || share.completed.size >= 256) {
      throw new Error("Chrome rejected a repeated or excessive action request.");
    }
    share.completed.set(request.op_id, Date.now() + 60_000);
    const instance = await savedInstance();
    if (instance?.href !== share.instance || instance.origin === share.origin) throw new Error("The Agent Zero instance changed.");
    const tab = await exactTab(share);
    current();
    let result: unknown;
    if (request.action === "list") {
      result = { browsers: [describeTab(tab, share)], last_interacted_browser_id: share.id };
    } else if (request.action === "state") {
      result = describeTab(tab, share);
    } else if (request.action === "set_active") {
      const active = await chrome.tabs.update(share.tabId, { active: true });
      if (active.id !== share.tabId || active.windowId !== share.windowId) throw new Error("The tab was moved.");
      result = { id: share.id, active: active.active };
    } else if (request.action === "navigate" || request.action === "reload") {
      const destination = request.action === "navigate" ? pageUrl(request.url) : undefined;
      if (request.action === "navigate" && destination?.origin !== share.origin) throw new Error("Navigate within the shared site. For another site, open and share its tab in Chrome.");
      const documentId = await probeDocument(share);
      current();
      const [effect] = await chrome.scripting.executeScript({
        target: { tabId: share.tabId, documentIds: [documentId] },
        world: "ISOLATED",
        func: (origin: string, address: string | null, deadline: number) => {
          if (location.origin !== origin || Date.now() >= deadline) return false;
          if (address) location.assign(address);
          else location.reload();
          return true;
        },
        args: [share.origin, destination?.href ?? null, request.deadline_ms],
      });
      if (effect?.result !== true) throw new Error("Chrome could not confirm navigation.");
      result = { id: share.id, navigation_started: true };
    } else if (pageActions.has(request.action)) {
      const documentId = await probeDocument(share);
      current();
      const [loaded] = await chrome.scripting.executeScript({
        target: { tabId: share.tabId, documentIds: [documentId] },
        world: "ISOLATED",
        func: async (path: string) => {
          await import(/* @vite-ignore */ chrome.runtime.getURL(path));
          return true;
        },
        args: [pageModule],
      });
      if (loaded?.result !== true || loaded.documentId !== documentId) throw new Error("Chrome could not load the packaged page tools.");
      current();
      const reply = await chrome.tabs.sendMessage(share.tabId, {
        contract: CHROME_TAB_CONTRACT, origin: share.origin, deadline: request.deadline_ms,
        action: request.action, ref: request.ref, text: request.text,
      }, { documentId });
      if (reply?.ok !== true) throw new Error(reply?.error || "The shared page rejected the action.");
      if (request.action !== "click") {
        await exactTab(share);
        if (await probeDocument(share) !== documentId) throw new Error("The shared document changed during the action.");
      }
      result = reply.result;
    } else {
      throw new Error("That action is unavailable on a shared Chrome tab.");
    }
    current();
    post(viewer, "response", { requestId, ok: true, result });
  } catch (error) {
    post(viewer, "response", { requestId, ok: false, error: error instanceof Error ? error.message : "The Chrome action was interrupted." });
  } finally {
    viewer.busy = false;
  }
}

export function registerChromeTabWorker() {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== CHROME_TAB_PORT || port.sender?.url !== chrome.runtime.getURL("sidepanel.html")) return;
    const viewer: Viewer = { port, windowId: -1, busy: false };
    viewers.add(viewer);
    port.onDisconnect.addListener(() => viewers.delete(viewer));
    port.onMessage.addListener((message) => {
      if (message?.type === "init" && viewer.windowId === -1 && Number.isInteger(message.windowId)) {
        viewer.windowId = message.windowId;
        void readCandidate(viewer.windowId).then((candidate) => {
          post(viewer, "candidate", { offerId: candidate?.offerId, title: candidate?.title });
        }).catch(() => undefined);
      } else if (message?.type === "share") {
        void shareCandidate(viewer, message.offerId).catch((error: Error) => post(viewer, "error", { error: error.message }));
      } else if (message?.type === "revoke") {
        revoke(viewer);
      } else if (message?.type === "operation" && typeof message.requestId === "string") {
        void perform(viewer, message.operation, message.requestId);
      }
    });
  });
  chrome.tabs.onRemoved.addListener((id) => {
    for (const viewer of viewers) if (viewer.share?.tabId === id) revoke(viewer);
  });
  chrome.tabs.onDetached.addListener((id) => {
    for (const viewer of viewers) if (viewer.share?.tabId === id) revoke(viewer);
  });
  chrome.tabs.onUpdated.addListener((id, change, tab) => {
    if (!change.url && change.status !== "complete") return;
    for (const viewer of viewers) {
      if (viewer.share?.tabId === id && viewer.share.origin !== pageUrl(tab.url)?.origin) revoke(viewer);
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && "a0Instance" in changes) for (const viewer of viewers) revoke(viewer);
  });
}
