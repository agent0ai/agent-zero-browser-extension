import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { launchBuiltExtension } from "./extension-harness";
import { hostAccess, instanceUrl } from "../../src/instance/connection";

const coreUrl = process.env.A0_EXTENSION_LIVE_URL;
const username = process.env.A0_EXTENSION_LIVE_USER;
const password = process.env.A0_EXTENSION_LIVE_PASSWORD;
const expectedReply = process.env.A0_EXTENSION_LIVE_REPLY;

test.use({ trace: "off" });

test("connects a clean extension to Agent Zero and reuses the authenticated Web UI", async ({}, testInfo) => {
  test.skip(!coreUrl || !username || !password, "Set the isolated Agent Zero URL and test login.");
  test.setTimeout(150_000);
  // Headless Chromium can't accept native permission dialogs. The temporary
  // package holds the one test host; headed mode uses the real connect prompt.
  const headless = process.env.A0_EXTENSION_E2E_HEADLESS !== "0";
  const testHost = hostAccess(instanceUrl(coreUrl!)).origins![0];
  const browser = await launchBuiltExtension(headless ? testHost : undefined);
  if (browser.kind === "unavailable") throw new Error(browser.reason);
  const panelUrl = `chrome-extension://${browser.extensionId}/sidepanel.html`;
  try {
    const panel = await browser.context.newPage();
    await panel.setViewportSize({ width: 360, height: 820 });
    await panel.goto(panelUrl);
    await expect(panel.getByRole("heading", { name: "Connect to Agent Zero" })).toBeVisible();
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await panel.screenshot({ path: testInfo.outputPath("connect.png") });
    await panel.getByLabel("Instance URL").fill("http://a0.example");
    await panel.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(panel.getByRole("alert")).toContainText("HTTPS");
    await panel.getByLabel("Instance URL").fill(coreUrl!);
    await panel.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(panel.locator("iframe")).toBeVisible({ timeout: headless ? 15_000 : 90_000 });
    const frame = panel.frameLocator("iframe");
    await expect(frame.locator('input[name="username"]')).toBeVisible({ timeout: 15_000 });
    await frame.locator('input[name="username"]').fill(username!);
    await frame.locator('input[name="password"]').fill("this-is-not-the-test-password");
    await frame.locator('button[type="submit"], input[type="submit"]').first().click();
    await expect(frame.getByText("Invalid Credentials. Please try again.")).toBeVisible();
    await frame.locator('input[name="username"]').fill(username!);
    await frame.locator('input[name="password"]').fill(password!);
    await frame.locator('button[type="submit"], input[type="submit"]').first().click();
    await expect(frame.locator("#chat-input")).toBeVisible({ timeout: 20_000 });
    if (expectedReply) {
      await frame.locator("#chat-input").fill(`Reply with exactly this text: ${expectedReply}`);
      await frame.locator("#send-button").click();
      await expect(frame.getByText(expectedReply, { exact: true }).first())
        .toBeVisible({ timeout: 40_000 });
    }
    await panel.screenshot({ path: testInfo.outputPath("web-ui.png") });

    // The panel's buttons must render like Core's own .button (webui/css/buttons.css).
    const look = ["height", "padding", "border", "border-radius", "background-color", "color",
      "font-family", "font-size", "font-weight", "line-height", "min-height"];
    const read = (button: Element, names: string[]) => names.map((name) => getComputedStyle(button).getPropertyValue(name));
    await frame.locator("body").evaluate((body) => {
      const probe = body.appendChild(document.createElement("button"));
      probe.className = "button";
      probe.textContent = "Back to Agent Zero";
      probe.style.position = "fixed";
    });
    const core = await frame.locator("body > button.button").evaluate(read, look);
    await panel.getByRole("button", { name: "Settings" }).click();
    expect(await panel.getByRole("button", { name: "Back to Agent Zero" }).evaluate(read, look)).toEqual(core);
    await panel.screenshot({ path: testInfo.outputPath("settings.png") });
    await panel.getByRole("button", { name: "Back to Agent Zero" }).click();

    await panel.reload();
    await expect(panel.frameLocator("iframe").locator("#chat-input")).toBeVisible({ timeout: 20_000 });
    const options = await browser.context.newPage();
    await options.goto(`chrome-extension://${browser.extensionId}/options.html`);
    await expect(options.getByRole("heading", { name: "Instance settings" })).toBeVisible();
    await options.getByRole("button", { name: "Forget instance" }).click();
    await expect(panel.getByRole("heading", { name: "Connect to Agent Zero" })).toBeVisible();
    await expect(panel.locator("iframe")).toHaveCount(0);
    if (!headless) {
      await expect.poll(() => options.evaluate(async () => (await chrome.permissions.getAll()).origins))
        .toEqual([]);
    }
  } finally {
    await browser.close();
  }
});

test("the authenticated Browser tool reads and acts only on the shared Chrome tab", async ({}, testInfo) => {
  test.skip(!coreUrl || !username || !password || !process.env.A0_EXTENSION_CHROME_E2E,
    "Set the isolated instance login and configure the Chrome tool test provider.");
  test.setTimeout(120_000);
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end('<!doctype html><title>Chrome tool test page</title><h1>Review queue</h1>'
      + '<details><summary>Review details</summary><p>CHROME_PAGE_DETAIL</p></details>');
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test page address");
  const url = `http://localhost:${address.port}/`;
  const browser = await launchBuiltExtension([hostAccess(instanceUrl(coreUrl!)).origins![0], "http://localhost/*"]);
  try {
    if (browser.kind === "unavailable") throw new Error(browser.reason);
    const target = await browser.context.newPage();
    const untouched = await browser.context.newPage();
    await target.goto(url + "shared");
    await untouched.goto(url + "unshared");
    const panel = await browser.context.newPage();
    await panel.setViewportSize({ width: 400, height: 900 });
    await panel.goto(`chrome-extension://${browser.extensionId}/sidepanel.html`);

    // Browser automation cannot invoke Chrome's toolbar action or grant activeTab.
    // Seed its exact tab selection in the isolated test package.
    await panel.evaluate(async ({ targetUrl, origin }) => {
      const [tab] = await chrome.tabs.query({ url: targetUrl });
      if (tab?.id == null) throw new Error("Missing shared tab");
      await chrome.storage.session.set({
        [`chrome-tab-candidate-${tab.windowId}`]: {
          offerId: crypto.randomUUID(), tabId: tab.id, windowId: tab.windowId, origin, title: tab.title,
        },
      });
    }, { targetUrl: target.url(), origin: new URL(url).origin });
    await panel.getByLabel("Instance URL").fill(coreUrl!);
    await panel.getByRole("button", { name: "Connect", exact: true }).click();
    const frame = panel.frameLocator("iframe");
    await frame.locator('input[name="username"]').fill(username!);
    await frame.locator('input[name="password"]').fill(password!);
    await frame.locator('button[type="submit"], input[type="submit"]').first().click();
    await expect(frame.locator("#chat-input")).toBeVisible({ timeout: 20_000 });
    // A newer toolbar offer can reach storage before the sidebar redraws.
    const previous = await panel.evaluate(async () => {
      const { id } = await chrome.windows.getCurrent();
      const key = `chrome-tab-candidate-${id}`;
      const entry = (await chrome.storage.session.get(key))[key];
      await chrome.storage.session.set({ [key]: { ...entry, offerId: crypto.randomUUID() } });
      return { [key]: entry };
    });
    await panel.getByRole("button", { name: "Share this tab" }).click();
    await expect(panel.getByRole("alert")).toContainText("Select it from the toolbar again");
    await expect(panel.getByRole("button", { name: "Stop sharing" })).toHaveCount(0);
    await panel.evaluate(data => chrome.storage.session.set(data), previous);
    await panel.getByRole("button", { name: "Share this tab" }).click();
    await expect(panel.getByRole("button", { name: "Stop sharing" })).toBeVisible();
    await frame.locator("#chat-input").fill("CHROME_TAB_E2E Open Review details on the shared tab.");
    // Settings hides the Web UI without unloading it: the draft survives, and the
    // agent keeps working on the shared tab while the frame is out of view.
    await panel.getByRole("button", { name: "Settings" }).click();
    await expect(panel.getByRole("heading", { name: "Instance settings" })).toBeVisible();
    await expect(panel.locator("iframe")).toBeHidden();
    await expect(panel.getByRole("button", { name: "Stop sharing" })).toBeVisible();
    await frame.locator("#send-button").evaluate((button: HTMLElement) => button.click());
    await expect(target.getByText("CHROME_PAGE_DETAIL")).toBeVisible({ timeout: 15_000 });
    await expect(untouched.getByText("CHROME_PAGE_DETAIL")).toBeHidden();
    await panel.getByRole("button", { name: "Back to Agent Zero" }).click();
    await expect(frame.getByText("CHROME_TAB_E2E_OK", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(frame.getByRole("button", { name: "Open Browser", exact: true })).toHaveCount(0);
    await panel.screenshot({ path: testInfo.outputPath("chrome-tab-shared.png") });
    await panel.getByRole("button", { name: "Stop sharing" }).click();
    await expect(panel.getByRole("button", { name: "Share this tab" })).toBeVisible();
  } finally {
    if (browser.kind === "ready") await browser.close();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
