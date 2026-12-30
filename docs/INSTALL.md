# Install Agent Zero in Chrome

## Install the extension

Until the Chrome Web Store listing is live, download the unpacked ZIP for
version 0.3.0 or newer from this repository's
[Releases](https://github.com/agent0ai/agent-zero-browser-extension/releases)
page and extract it to a folder you can keep. Open
`chrome://extensions`, enable **Developer mode**, and click **Load unpacked**.
Choose the `extension` folder containing `manifest.json`. Pin **Agent Zero**
using Chrome's extensions menu if you want it visible in your toolbar.

## Connect your instance

Click the Agent Zero toolbar icon. Enter the address normally used for its Web
UI or select **Use current tab** when that Web UI is already open in Chrome.
Click **Connect** and allow access to the selected host. Chrome needs that
access to load the instance with its existing session.

- For Docker or Launcher, use the host's published Web UI address. For example,
  `http://localhost:50080` works when the instance is published there.
- Use HTTPS for remote instances. Include any base path used by your reverse
  proxy, such as `https://a0.example.com/agent-zero/`.
- Enter your usual username and password on the Agent Zero sign-in screen if it
  appears. Your instance verifies the credentials and owns the session.
- Use the gear button in the sidebar to switch or forget the saved instance.
  Forgetting removes the saved address and the extension's host access. Use
  Agent Zero's own **Sign out** action to end the Web UI session.

## Share a Chrome tab

1. In Agent Zero's **Browser settings**, select **Chrome side panel** and save.
2. Visit the page you want to use, then click **Agent Zero** in Chrome's toolbar.
3. Check the page title in the sidebar and click **Share this tab**.
4. Ask Agent Zero to use the page from your sidebar chat.

Agent Zero applies the usual Browser tool permissions. A share lasts while
the sidebar is open and the selected tab stays on that site. Click **Stop
sharing** or close the sidebar to end it. For another site, open it in Chrome
and share the tab again. Your instance must support the Chrome side panel
runtime for the share control to appear.

If a reverse proxy blocks framing, the sidebar stays empty. Open the instance
address in a normal tab instead. Frame access is set by the instance or its
administrator.
