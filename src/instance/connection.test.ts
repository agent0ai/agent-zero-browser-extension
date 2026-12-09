import { afterEach, describe, expect, it, vi } from "vitest";
import { baseFromTab, hostAccess, instanceUrl, removeInstance, savedInstance, saveInstance, verifyInstance } from "./connection";

describe("Agent Zero instance addresses", () => {
  it("preserves reverse proxy base paths and ports", () => {
    const url = instanceUrl(" https://a0.example:8443/work/ ");
    expect(url.href).toBe("https://a0.example:8443/work/");
    expect(hostAccess(url)).toEqual({ origins: ["https://a0.example/*"] });
  });

  it("allows local HTTP and rejects plaintext remote credentials", () => {
    expect(instanceUrl("http://127.0.0.1:50080").href).toBe("http://127.0.0.1:50080/");
    expect(() => instanceUrl("http://a0.example")).toThrow("HTTPS");
    expect(() => instanceUrl("https://user:password@a0.example/")).toThrow("without credentials");
    expect(() => instanceUrl("https://a0.example/?key=value")).toThrow("without credentials");
    expect(() => instanceUrl("file:///C:/test")).toThrow("HTTPS");
  });

  it("derives an address from the user-invoked tab without retaining page parameters", () => {
    expect(baseFromTab("https://a0.example/work/login?next=%2Fui%2Findex#top")).toBe("https://a0.example/work/");
    expect(baseFromTab("chrome://extensions/")).toBeUndefined();
  });
});

describe("saved Agent Zero instance", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps a shared host grant while switching ports and removes retired grants", async () => {
    const data: Record<string, string> = {};
    const remove = vi.fn(async () => true);
    vi.stubGlobal("navigator", { locks: { request: async (_: string, action: () => Promise<void>) => action() } });
    vi.stubGlobal("chrome", {
      storage: { local: {
        get: async () => data,
        set: async (values: Record<string, string>) => { Object.assign(data, values); },
        remove: async (key: string) => { delete data[key]; },
      } },
      permissions: { contains: async () => true, remove },
    });

    await saveInstance(instanceUrl("http://localhost:50080"));
    await saveInstance(instanceUrl("http://localhost:55225"));
    expect(await savedInstance()).toEqual(new URL("http://localhost:55225/"));
    expect(remove).not.toHaveBeenCalled();

    await saveInstance(instanceUrl("https://a0.example/"));
    expect(remove).toHaveBeenLastCalledWith({ origins: ["http://localhost/*"] });

    await removeInstance();
    expect(await savedInstance()).toBeUndefined();
    expect(remove).toHaveBeenLastCalledWith({ origins: ["https://a0.example/*"] });
  });
});

describe("Agent Zero health check", () => {
  it("uses the built-in instance health route without credentials or redirects", async () => {
    const request = vi.fn(async () => Response.json({
      gitinfo: { version: "v3", commit_time: "2026-12-03" }, error: null,
    }));
    await verifyInstance(instanceUrl("https://a0.example/work"), request);
    expect(request).toHaveBeenCalledWith(
      new URL("https://a0.example/work/api/health"),
      expect.objectContaining({ cache: "no-store", credentials: "omit", redirect: "error" }),
    );
  });

  it("rejects unrelated sites, oversized and invalid responses", async () => {
    const target = instanceUrl("https://a0.example");
    for (const response of [
      new Response("<title>Another site</title>"),
      Response.json({ status: "ok" }),
      Response.json({ gitinfo: { version: "v3" }, error: "x".repeat(33_000) }),
    ]) {
      await expect(verifyInstance(target, async () => response)).rejects.toThrow("No Agent Zero");
    }
  });
});
