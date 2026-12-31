# Release preparation

The Chrome package opens the actual Agent Zero Web UI in its side panel.
It uses the existing store item identity. Keep the public manifest key and
increment the manifest and package versions together for future uploads.

## Validate packages

Run the unit suite, build, type check, and run the Chrome suite against an
isolated Agent Zero instance with authentication enabled. Verify sign-in,
reopening the panel, settings, and forgetting the instance.

Headless Chromium uses a temporary test package with the test host granted.
Set `A0_EXTENSION_E2E_HEADLESS=0` and allow the selected host at Chrome's
prompt to test the unchanged release build. Set `A0_EXTENSION_LIVE_REPLY`
when the instance has a configured model to also send a chat and check its
reply. Use disposable credentials for this run.

For Chrome tab control, run against a Core build with the **Chrome side panel**
Browser runtime. Start `tests/e2e/fixtures/chrome_provider.py` inside the test
instance, and configure its Main Model to use the OpenAI API at
`http://127.0.0.1:6765/v1` with a dummy key and model `gpt-4o-mini`. Set
`A0_EXTENSION_CHROME_E2E=1` and provide `A0_EXTENSION_LIVE_URL`,
`A0_EXTENSION_LIVE_USER`, and `A0_EXTENSION_LIVE_PASSWORD` for the isolated
instance. Run `npm run e2e` after a production build. The test provider loads
the Browser skill before reading and clicking the test page. Chromium automation seeds
the toolbar selection in its temporary profile. Also load the unchanged
release build in Chrome and use the toolbar and **Share this tab** to verify
the browser's actual active-tab grant.

Use Python 3 and Node.js to make both packages from the repository root:

```sh
node scripts/package-store-candidate.mjs /absolute/new/store-candidate
node scripts/package-unpacked.mjs /absolute/new/store-candidate /absolute/new/unpacked
```

The dashboard ZIP has `manifest.json` at its root. The guided ZIP wraps the
same verified extension files and an offline setup guide. The scripts reject
unexpected files and validate every archived file. They produce candidates
for review. Publication and the source and asset review in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) are separate release steps.

Attach the guided ZIP to the version's GitHub release. Upload the Store ZIP to
the [existing Chrome Web Store item](https://chromewebstore.google.com/detail/agent-zero-chrome-bridge/nhliclifilepdkoolioacpjpijomfplj).
Record the submission and publication dates in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md).
After publication, check the public version and the package Chrome serves.
Keep the Store link and unpacked instructions in [docs/INSTALL.md](docs/INSTALL.md)
current.

The Windows native signing work and the previous browser bridge protocol
belong to version 0.1 and its associated repositories.
