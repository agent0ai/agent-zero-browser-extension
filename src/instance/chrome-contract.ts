export const CHROME_TAB_CONTRACT = "a0.chrome-tab.v1";
export const CHROME_TAB_PORT = "a0.chrome-tab.sidebar";

export type TabDescription = { id: string; url: string; title: string; active: boolean };
export type ChromeOperation = {
  op_id: string;
  context_id: string;
  chrome_share_id: string;
  deadline_ms: number;
  action: string;
  browser_id?: string | number | null;
  ref?: string;
  text?: string;
  url?: string;
};

export function pageUrl(value: unknown): URL | undefined {
  if (typeof value !== "string" || value.length > 2_048) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url;
  } catch {
    return undefined;
  }
}

export function operationRequest(value: unknown, shareId: string): ChromeOperation | undefined {
  if (!value || typeof value !== "object") return undefined;
  const request = value as ChromeOperation;
  if (request.chrome_share_id !== shareId
      || typeof request.op_id !== "string" || !/^[a-f0-9-]{36}$/.test(request.op_id)
      || typeof request.context_id !== "string" || !request.context_id || request.context_id.length > 160
      || typeof request.action !== "string" || request.action.length > 32
      || !Number.isSafeInteger(request.deadline_ms) || request.deadline_ms <= Date.now()
      || request.deadline_ms > Date.now() + 15_000
      || (request.browser_id != null && request.browser_id !== shareId)) return undefined;
  return request;
}
