import { useEffect, useRef, useState } from "preact/hooks";
import type { JSX } from "preact";
import { AgentZeroLogo } from "../ui/AgentZeroLogo";
import {
  baseFromTab, hostAccess, instanceUrl, observeInstance, releaseUnusedAccess,
  removeInstance, savedInstance, saveInstance, verifyInstance,
} from "./connection";
import { useChromeTab } from "./useChromeTab";
import "./styles.css";

export function InstanceApp({ options = false }: { options?: boolean }) {
  const [instance, setInstance] = useState<URL>();
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [editing, setEditing] = useState(false);
  const [address, setAddress] = useState("");
  const [currentTab, setCurrentTab] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actionPending = useRef(false);

  useEffect(() => {
    let active = true;
    let revision = 0;
    async function read() {
      const version = revision;
      const url = await savedInstance();
      const allowed = !!url && await chrome.permissions.contains(hostAccess(url));
      if (!active || version !== revision) return;
      setInstance(url);
      setConnected(allowed);
      setReady(true);
    }
    function refresh() {
      const version = ++revision;
      void read().catch(() => {
        if (!active || version !== revision) return;
        setReady(true);
        setConnected(false);
        setError("Couldn’t read extension settings. Close and reopen Agent Zero to retry.");
      });
    }
    const stop = observeInstance(refresh);
    refresh();
    if (!options) {
      void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (active && tab?.url) setCurrentTab(baseFromTab(tab.url));
      }).catch(() => undefined);
    }
    return () => { active = false; stop(); };
  }, [options]);

  async function connect(input: string) {
    if (actionPending.current) return;
    setError("");
    let url: URL;
    try {
      url = instanceUrl(input);
    } catch (reason) {
      setError((reason as Error).message);
      return;
    }
    actionPending.current = true;
    setBusy(true);
    try {
      // Start this request directly from the submit/click gesture.
      if (!(await chrome.permissions.request(hostAccess(url)))) {
        setError("Chrome access was declined. Select Connect to try again.");
        return;
      }
      await verifyInstance(url);
      await saveInstance(url);
      setInstance(url);
      setConnected(true);
      setAddress(url.href);
      setEditing(false);
    } catch (reason) {
      await releaseUnusedAccess(url).catch(() => undefined);
      setError(reason instanceof Error ? reason.message : "Couldn’t connect to Agent Zero.");
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  function submit(event: JSX.TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void connect(new FormData(event.currentTarget).get("address") as string);
  }

  async function disconnect() {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    setError("");
    try {
      await removeInstance();
      setAddress(instance?.href ?? "");
      setEditing(false);
    } catch {
      setError("Couldn’t remove the saved instance. Try again.");
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  function openInTab() {
    if (instance) void chrome.tabs.create({ url: instance.href }).catch(() => {
      setError("Chrome couldn’t open the instance in a tab.");
    });
  }

  const showingWebUi = ready && connected && instance && !editing && !options;
  const chromeTab = useChromeTab(showingWebUi ? instance.origin : undefined);
  return <div class={`instance-shell${showingWebUi ? " has-web-ui" : ""}`}>
    <header class="instance-header">
      <div class="instance-brand"><AgentZeroLogo /><strong>Agent Zero</strong></div>
      {showingWebUi && <nav aria-label="Instance controls">
        <button type="button" class="quiet-button" onClick={openInTab}>Open in tab</button>
        <button type="button" class="quiet-button" onClick={() => {
          setAddress(instance.href);
          setError("");
          setEditing(true);
        }}>Settings</button>
      </nav>}
    </header>
    {!ready ? <main class="instance-card" aria-busy="true"><p role="status">Loading Agent Zero…</p></main>
      : showingWebUi ? <main class="instance-web-ui">
        {error && <p class="instance-error" role="alert">{error}</p>}
        {chromeTab.coreReady && (chromeTab.candidate || chromeTab.shared || chromeTab.error) &&
          <div class="instance-tab-share">
            <div class="instance-tab-label">
              <strong>{chromeTab.shared?.title || chromeTab.candidate?.title}</strong>
              <span>{chromeTab.shared
                ? (chromeTab.attached ? "Connected to Agent Zero" : "Shared for Chrome Browser mode")
                : "Chrome tab"}</span>
            </div>
            {chromeTab.shared && <button type="button" class="quiet-button"
              onClick={() => chromeTab.choose("revoke")}>Stop sharing</button>}
            {!chromeTab.shared && chromeTab.candidate && <button type="button" class="quiet-button"
              onClick={() => chromeTab.choose("share")}>Share this tab</button>}
            {chromeTab.error && <p class="instance-error" role="alert">{chromeTab.error}</p>}
          </div>}
        <iframe
          key={instance.href}
          ref={chromeTab.frame}
          title={`Agent Zero at ${instance.host}`}
          src={instance.href}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
          allow="clipboard-write; microphone; fullscreen"
        />
      </main> : <main class="instance-card">
        <h1>{connected ? "Instance settings" : "Connect to Agent Zero"}</h1>
        {connected
          ? <p class="instance-description">Saved instance <strong>{instance?.host}</strong></p>
          : <p class="instance-description">Enter your instance URL, then sign in with your usual Agent Zero account.</p>}
        <form onSubmit={submit} aria-busy={busy}>
          <label for="instance-address">Instance URL</label>
          <input id="instance-address" name="address" type="url" required
            placeholder="http://localhost:50080" autoComplete="url" spellcheck={false}
            value={address || (!editing ? instance?.href ?? "" : "")} disabled={busy}
            onInput={(event) => {
              setEditing(true);
              setAddress(event.currentTarget.value);
              setError("");
            }} />
          {error && <p class="instance-error" role="alert">{error}</p>}
          <div class="instance-actions">
            <button type="submit" class="primary-button" disabled={busy}>{busy ? "Working…" : "Connect"}</button>
            {!connected && currentTab && <button type="button" class="quiet-button" disabled={busy}
              onClick={() => { setAddress(currentTab); void connect(currentTab); }}>Use current tab</button>}
            {connected && !options && <button type="button" class="quiet-button" disabled={busy}
              onClick={() => { setError(""); setEditing(false); }}>Back to Agent Zero</button>}
            {options && connected && <button type="button" class="quiet-button" disabled={busy} onClick={openInTab}>Open in tab</button>}
          </div>
        </form>
        {instance && <button type="button" class="quiet-button is-danger instance-forget" disabled={busy}
          onClick={() => void disconnect()}>Forget instance</button>}
      </main>}
  </div>;
}
