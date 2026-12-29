# Agent Zero Chrome Extension

## Ownership

The current package is an Agent Zero Web UI client. The side panel hosts the
connected instance's UI, and both extension pages share the connection surface
in `src/instance/`. Agent Zero owns authentication, sessions, chat execution,
tool permissions, and any runtime connectivity provided by Core and Launcher.

The earlier companion architecture, with its source and plans, is preserved at
the `extension-v0.1.1-prestore` tag.

## Connection and privacy

- Keep application code bundled. The sandboxed, cross-origin frame renders the
  Web UI served by the selected instance. Bind the Chrome tab channel to the
  selected frame and origin. Package only the two page runtime modules as
  web-accessible resources. The page must be explicitly shared before injection.
- Allow HTTPS instance URLs and loopback HTTP URLs. Reject credentials, queries,
  and fragments in configuration. Preserve the instance port and base path.
- Request only the selected host in response to Connect. Use Core's public
  `api/health` response to confirm the server without credentials or redirects.
  The Web UI itself owns login and receives the password through its own form.
- Save the instance address only. Retiring a saved instance removes that host's
  extension permission. Only user invocation can use Chrome's temporary
  active-tab access for the current address or the explicitly shared tab.
  A Share click confirms the toolbar offer displayed in that panel. A newer
  offer invalidates the previous selection even when the titles match.
  Release updates remove inherited all-site grants from the companion package.
- Keep the side-panel branding, fonts, colors, and focus treatment shared with
  `src/ui/`. Reuse the instance's actual Web UI for chat and permissions.
- Use the existing Chrome Web Store public key and keep the development build
  identity isolated. Match Chrome's declared permissions in the package
  inspector.

## Verification

Run `npm test`, `npx tsc --noEmit`, and `npm run build`. Follow
[RELEASING.md](RELEASING.md) for the live Chromium test and ZIP validation.
Keep [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) and [docs/PRIVACY.md](docs/PRIVACY.md)
true to the manifest and to what the extension reads and sends.
