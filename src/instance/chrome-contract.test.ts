import { describe, expect, it } from "vitest";
import { operationRequest, pageUrl } from "./chrome-contract";

describe("shared Chrome tab boundary", () => {
  const share = "123";
  const request = () => ({
    chrome_share_id: share, context_id: "chat", op_id: "abcde000-0000-4000-8000-0123456789ab",
    deadline_ms: Date.now() + 10_000, browser_id: share, action: "content",
  });

  it("accepts only current, bounded requests for the opaque shared tab", () => {
    expect(operationRequest(request(), share)).toEqual(expect.objectContaining({ action: "content" }));
    expect(operationRequest(request(), "previous-share")).toBeUndefined();
    expect(operationRequest({ ...request(), browser_id: 23 }, share)).toBeUndefined();
    expect(operationRequest({ ...request(), deadline_ms: Date.now() - 1 }, share)).toBeUndefined();
    expect(operationRequest({ ...request(), deadline_ms: Date.now() + 120_000 }, share)).toBeUndefined();
  });

  it("permits web documents and rejects browser pages and credentials in URLs", () => {
    expect(pageUrl("https://example.test/a")?.origin).toBe("https://example.test");
    for (const url of ["https://user:pass@example.test", "chrome://settings", "file:///test", "javascript:void(0)"]) {
      expect(pageUrl(url)).toBeUndefined();
    }
  });
});
