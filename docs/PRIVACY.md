# Privacy

This policy covers the Agent Zero extension for Chrome, version 0.3.0 and later.
The Agent Zero instance you connect, the AI providers it uses and the websites
you visit have their own practices.

## What the extension stores

- The address of your Agent Zero instance, in Chrome's local extension storage
  on this device. It is not synced.
- Until Chrome closes: the title and site of the tab on which you last clicked
  the Agent Zero toolbar icon, so the side panel can offer it for sharing.

It stores no passwords, page content or chat history.

## What it sends, and where

Everything goes to the Agent Zero instance you connected, and nowhere else.

- When you choose **Connect**, it asks that address whether it is an Agent Zero
  instance. No credentials are sent.
- The side panel shows your instance's own Web UI. You sign in on that page, and
  your chats stay between that page and your instance. The extension does not
  read them.
- After you choose **Share this tab**, your instance's Browser tool can ask for
  that tab's title, address (without the query string), text and the labels of
  its controls. It can also bring the tab to the front, scroll, click, type into
  plain text fields, reload the page and move within the same site.

A shared page can show personal information. Share only pages you are happy for
your Agent Zero instance, and the AI providers it is set up with, to receive.

## What it does not do

- It does not read tabs you have not shared, your history, bookmarks, cookies or
  saved passwords.
- It does not type into password, payment or one-time-code fields.
- It does not run in incognito windows.
- It has no analytics, advertising or telemetry, and its developers operate no
  server that receives your data. Nothing is sold.

## Your controls

- **Stop sharing**, closing the side panel, closing the tab or leaving the site
  ends access to a shared tab.
- The gear button, then **Forget instance** removes the saved address and
  Chrome's access to that host.
- Removing the extension deletes what it stored. Data already held by your
  Agent Zero instance stays there.

Questions: open an issue in
[this repository](https://github.com/agent0ai/agent-zero-browser-extension/issues).
Do not include private data in an issue.
