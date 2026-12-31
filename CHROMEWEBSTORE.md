# Chrome Web Store record

What the publisher needs to submit and maintain the listing. Update it with
every upload.

## Item

- Item ID: `nhliclifilepdkoolioacpjpijomfplj`, publisher account `chadwick.jones`.
- The public key in `src/production-identity.json` produces that ID. Its
  SHA-256 is `d7b82b858b4f3aeeb8e02f9f89ec5fb97e3209a3d742f2d5d62248071df57459`.
- [Public listing](https://chromewebstore.google.com/detail/agent-zero-chrome-bridge/nhliclifilepdkoolioacpjpijomfplj)
- Category: Developer Tools (Productivity). Language: English (United States).

| Version | Date | Status |
| --- | --- | --- |
| 0.1.0 | 2026-09-05 | Draft uploaded, never submitted for review. |
| 0.1.1 | 2026-10-04 | Previous public Store version. |
| 0.3.0 | 2026-12-31 | Submitted 2026-12-30. Approved and published to the same public item. |

The [0.3.0 release](https://github.com/agent0ai/agent-zero-browser-extension/releases/tag/extension-v0.3.0)
and the Store package were built from
[`2e20541`](https://github.com/agent0ai/agent-zero-browser-extension/commit/2e20541d9d1ba8c59e45496281b5037bf341b13c).
The Store ZIP SHA-256 is
`be6f6832ff9d2c665c254e04e9fababdafe3463f4ef178a0a5e34819df490486`.

## Before submitting

- Agent Zero must have a public release with the **Chrome side panel** Browser
  runtime. Older releases cannot show their Web UI inside the side panel, so a
  reviewer could not test the extension.
- Build the ZIP as described in [RELEASING.md](RELEASING.md) and upload the
  `store-candidate.zip`.
- Take the screenshots from the uploaded build (1280x800 or 640x400): the
  connection screen, the Web UI in the side panel, and a shared tab.
- The privacy policy link must describe this version. [docs/PRIVACY.md](docs/PRIVACY.md)
  does. The earlier policy described pairing and a companion app that no longer
  exist.

## Listing

- Name: the manifest name, currently **Agent Zero Chrome Bridge**.
- Short description: the manifest description, **Use your Agent Zero instance
  and its tools directly in the Chrome side panel.**
- Homepage and support: this repository and its issues.
- Setup guide: [docs/INSTALL.md](docs/INSTALL.md).

Description:

> Open your own Agent Zero instance in Chrome's side panel. You get the same
> chats, projects, settings and permissions as in the Web UI, next to the page
> you are working on.
>
> Share a tab when you want Agent Zero to work with it. Click the Agent Zero
> toolbar icon on that page and choose Share this tab. Agent Zero's Browser tool
> can then read the page, use its visible controls and move around that site.
> It works on that one tab only, and you can stop sharing at any time.
>
> You need a running Agent Zero instance with the Chrome side panel Browser
> runtime. Enter its address once and sign in as usual. A local instance works
> over http://localhost. A remote instance needs HTTPS.
>
> The extension has no accounts, analytics or servers of its own. What it reads
> from a shared tab goes only to the Agent Zero instance you connected.

## Single purpose

Use your own Agent Zero instance from Chrome's side panel, and let it work with
the one tab you choose to share.

## Permission justifications

| Permission | Why it is needed |
| --- | --- |
| `sidePanel` | Shows the connected instance's Web UI beside the current page. |
| `storage` | Saves the address of the connected instance on this device. Remembers, until Chrome closes, which tab the toolbar icon was last clicked on. |
| `activeTab` | Clicking the toolbar icon gives access to that tab only. The extension uses it to show the tab's title in the side panel, to offer the tab's address on the connection screen (**Use current tab**) and, after **Share this tab**, to act on that tab. |
| `scripting` | Runs the packaged page tools in the shared tab to read its text and controls and to scroll, click, type, reload or navigate within the same site. |
| Optional `http://*/*`, `https://*/*` | Nothing is granted at install. On **Connect**, Chrome asks for the single host the user typed. Instances are self-hosted, so the host cannot be known in advance. The grant lets the extension check that the address is an Agent Zero instance and load it in the side panel with its existing session. It is removed when the user forgets or changes the instance. |

Remote code: none. All scripts are in the package. The Web UI in the side panel
is a web page served by the user's own instance, shown in a sandboxed frame with
no access to extension APIs. It exchanges fixed-format messages with the panel
over a message channel bound to the saved instance address.

Web-accessible resources: the two packaged page-tool modules, so the shared tab
can import them.

Not requested: history, bookmarks, cookies, downloads, clipboard, notifications,
native messaging, debugger. The extension is not allowed in incognito windows.

## Data use disclosure

The extension handles user data, so do not select "no data collected".

| Data | What happens |
| --- | --- |
| Website content | After **Share this tab**, the text of that tab and the labels of its visible controls are sent to the connected instance when its Browser tool asks. Limited to 24,000 characters and 128 controls per read. |
| Web history | The title and address (without query string) of the shared tab are sent to the connected instance. No other tab or history is read. |
| Authentication information | Not handled. Sign-in happens on the instance's own page. The typing action refuses password, payment and one-time-code fields. |

Page content can include personal information that is visible on the shared
page. The instance may pass what it receives to the AI providers its owner
configured.

All three certifications apply: data is not sold, not used for anything other
than the single purpose, and not used for creditworthiness or lending. There is
no analytics, advertising or developer-operated server.

## Reviewer instructions

The extension needs an Agent Zero instance with a model configured. Give
reviewers one they can reach, with a test account, or these steps:

1. Start Agent Zero with Docker, publishing its Web UI on `http://localhost:50080`.
2. Click the Agent Zero toolbar icon, enter `http://localhost:50080`, choose
   **Connect** and allow the host.
3. In Agent Zero's Browser settings select **Chrome side panel**.
4. Open any website, click the toolbar icon, choose **Share this tab**, and ask
   Agent Zero in the side panel to read the page.
