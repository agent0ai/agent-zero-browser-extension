export function renderGuide() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Set up Agent Zero in Chrome</title>
<style>
@font-face{font-family:Rubik;src:url(extension/fonts/rubik-variable.ttf)}
:root{color-scheme:dark;font-family:Rubik,system-ui,sans-serif;background:#131313;color:#eee;line-height:1.6}
*{box-sizing:border-box}body{margin:0}main{max-width:680px;margin:auto;padding:40px 24px 64px}
header{display:flex;gap:14px;align-items:center;border-bottom:1px solid #383838;padding-bottom:24px}header img{width:40px;height:40px}
h1{font-size:25px;line-height:1.25;margin:0}h2{font-size:18px;margin:0 0 12px}
p,li{font-size:14px}section{padding:24px 0;border-bottom:1px solid #383838}
ol{padding-left:24px}li{padding-block:3px}code{background:#242424;padding:3px 5px;border-radius:4px;overflow-wrap:anywhere}
</style></head>
<body><main>
<header><img src="extension/icons/icon48.png" alt=""><h1>Agent Zero in Chrome</h1></header>
<section><h2>Add the extension</h2>
<p>This package works in desktop Chrome on Windows, macOS, and Linux.</p>
<ol><li>Extract the entire ZIP to a folder you can keep.</li>
<li>Open <code>chrome://extensions</code> and turn on <strong>Developer mode</strong>.</li>
<li>Choose <strong>Load unpacked</strong> and select the <strong>extension</strong> folder containing <code>manifest.json</code>.</li>
<li>Pin Agent Zero in Chrome’s extensions menu if you want it in the toolbar.</li></ol></section>
<section><h2>Sign in to your instance</h2>
<ol><li>Click Agent Zero in the Chrome toolbar.</li>
<li>Enter your instance URL, choose <strong>Connect</strong>, and allow Chrome access to the selected host.</li>
<li>Sign in on the Agent Zero screen with the credentials you already use.</li></ol>
<p>For a local Docker or Launcher instance, use its published Web UI address, such as <code>http://localhost:50080</code>. Use HTTPS for a remote instance.</p>
<p>The sidebar uses the same chats and permissions as the Agent Zero Web UI.</p></section>
<section><h2>Share a Chrome tab</h2>
<ol><li>Select <strong>Chrome side panel</strong> in Agent Zero’s Browser settings.</li>
<li>Open the page to use and click Agent Zero in the Chrome toolbar.</li>
<li>Select <strong>Share this tab</strong>, then ask Agent Zero to use it in chat.</li></ol>
<p>Share one site at a time. Select <strong>Stop sharing</strong> or close the sidebar to end access. Your instance must support the Chrome side panel runtime.</p></section>
<section><h2>Manage your connection</h2>
<p>Use <strong>Settings</strong> to change or forget the saved address. Use <strong>Open in tab</strong> for a full-width view or when a reverse proxy blocks the embedded view.</p></section>
</main></body></html>`;
}
