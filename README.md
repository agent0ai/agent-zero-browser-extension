# Agent Zero for Chrome

Open your Agent Zero instance in the Chrome side panel. Use your existing
chats, projects, settings, and permissions in the same Web UI that runs on
your instance.

1. Click **Agent Zero** in the Chrome toolbar.
2. Enter the instance URL and choose **Connect**, or use the current tab if
   you opened Agent Zero there first.
3. Allow Chrome access to the selected host, then sign in with your usual
   Agent Zero credentials in the sidebar. If Chrome already has a valid
   session for this instance, Core can reuse it.

For a local Docker or Launcher instance, use the Web UI address that opens in
Chrome, such as `http://localhost:50080`. For remote instances, use HTTPS.
The sidebar settings let you change or forget the saved address. **Open in
tab** opens the same instance at full width.

The extension embeds Core's Web UI. Core handles sign-in, session expiry,
chat execution, its browser tools, and all existing tool permissions.
The extension stores the instance address in this Chrome profile. The
instance receives the password through its own login form.

## Use your Chrome tab

In Agent Zero's **Browser settings**, choose **Chrome side panel**. On the
page to use, click the Agent Zero toolbar icon, then select **Share this tab**.
Ask Agent Zero to use the page in a sidebar chat. The Browser tool can read the
page, use visible controls, and navigate within the site. Select **Stop sharing**
or close the sidebar to end access. Open and share the new site when switching
sites. This mode requires an Agent Zero release with the Chrome side panel
runtime.

See [installation](docs/INSTALL.md) and [release preparation](RELEASING.md).

## Development

```sh
npm ci
npm test
npm run build
npx tsc --noEmit
```

Load `dist/` as an unpacked extension. The development build uses a different
extension ID and writes to `dist-development/`. Run `npm run e2e` with
`A0_EXTENSION_LIVE_URL`, `A0_EXTENSION_LIVE_USER`, and
`A0_EXTENSION_LIVE_PASSWORD` set for a disposable Agent Zero instance.

The preceding companion release is documented in its
[0.1.1 release](https://github.com/agent0ai/agent-zero-browser-extension/releases/tag/extension-v0.1.1-prestore).
