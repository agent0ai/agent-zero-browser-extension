import { expect, test } from "@playwright/test";
import { launchBuiltExtension, openExtensionPage } from "./extension-harness";

test("the production package opens both connection pages without an instance", async () => {
  const browser = await launchBuiltExtension();
  if (browser.kind === "unavailable") throw new Error(browser.reason);
  try {
    expect(browser.extensionId).toBe("nhliclifilepdkoolioacpjpijomfplj");
    for (const name of ["sidepanel.html", "options.html"] as const) {
      const page = await openExtensionPage(browser.context, browser.extensionId, name);
      await expect(page.getByRole("heading", { name: "Connect to Agent Zero" })).toBeVisible();
      await expect(page.getByLabel("Instance URL")).toBeEditable();
    }
  } finally {
    await browser.close();
  }
});
