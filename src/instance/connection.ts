const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const KEY = "a0Instance";
const HEALTH_RESPONSE_LIMIT = 32_768;

export function instanceUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Enter the full Agent Zero URL, including http:// or https://.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Enter the instance address without credentials, a query, or a fragment.");
  }
  if (url.protocol !== "https:" && (url.protocol !== "http:" || !LOCAL_HOSTS.has(url.hostname))) {
    throw new Error("Use HTTPS for remote instances. On this computer, HTTP is allowed for localhost.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "") + "/";
  return url;
}

export function baseFromTab(input: string): string | undefined {
  try {
    const url = new URL(input);
    if (url.username || url.password) return undefined;
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/(?:ui\/index|index\.html|safe|login)\/?$/, "/");
    return instanceUrl(url.href).href;
  } catch {
    return undefined;
  }
}

export function hostAccess(url: URL): chrome.permissions.Permissions {
  return { origins: [`${url.protocol}//${url.hostname}/*`] };
}

export async function savedInstance(): Promise<URL | undefined> {
  const saved = (await chrome.storage.local.get(KEY))[KEY];
  if (typeof saved !== "string") return undefined;
  try {
    return instanceUrl(saved);
  } catch {
    return undefined;
  }
}

export async function verifyInstance(url: URL, request = fetch): Promise<void> {
  const notAgentZero = "No Agent Zero instance responded at this address.";
  let response: Response;
  try {
    response = await request(new URL("api/health", url), {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new Error("Couldn’t reach this instance. Check the address and whether Agent Zero is running.");
  }
  if (!response.ok || !response.headers.get("content-type")?.startsWith("application/json") || !response.body) {
    throw new Error(notAgentZero);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > HEALTH_RESPONSE_LIMIT) throw new Error(notAgentZero);
      body += decoder.decode(value, { stream: true });
    }
    const result = JSON.parse(body + decoder.decode());
    if (typeof result?.gitinfo?.version !== "string" || !Object.hasOwn(result, "error")) {
      throw new Error(notAgentZero);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    throw new Error(notAgentZero);
  } finally {
    reader.releaseLock();
  }
}

// Keep all changes to the saved endpoint ordered across options and side panels.
export async function saveInstance(url: URL): Promise<void> {
  await navigator.locks.request(KEY, async () => {
    const previous = await savedInstance();
    const permission = hostAccess(url);
    if (!(await chrome.permissions.contains(permission))) {
      throw new Error("Chrome access to this instance was removed. Connect again to continue.");
    }
    await chrome.storage.local.set({ [KEY]: url.href });
    if (previous && hostAccess(previous).origins?.[0] !== permission.origins?.[0]) {
      await chrome.permissions.remove(hostAccess(previous));
    }
  });
}

export async function removeInstance(): Promise<void> {
  await navigator.locks.request(KEY, async () => {
    const previous = await savedInstance();
    await chrome.storage.local.remove(KEY);
    if (previous) await chrome.permissions.remove(hostAccess(previous));
  });
}

export async function releaseUnusedAccess(url: URL): Promise<void> {
  await navigator.locks.request(KEY, async () => {
    const saved = await savedInstance();
    const permission = hostAccess(url);
    if (!saved || hostAccess(saved).origins?.[0] !== permission.origins?.[0]) {
      await chrome.permissions.remove(permission);
    }
  });
}

export function observeInstance(listener: () => void): () => void {
  const onStorage: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === "local" && KEY in changes) listener();
  };
  chrome.storage.onChanged.addListener(onStorage);
  chrome.permissions.onRemoved.addListener(listener);
  chrome.permissions.onAdded.addListener(listener);
  return () => {
    chrome.storage.onChanged.removeListener(onStorage);
    chrome.permissions.onRemoved.removeListener(listener);
    chrome.permissions.onAdded.removeListener(listener);
  };
}
