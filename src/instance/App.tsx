import { useEffect, useRef, useState } from "preact/hooks";
import type { JSX } from "preact";
import {
  baseFromTab, hostAccess, instanceUrl, observeInstance, releaseUnusedAccess,
  removeInstance, savedInstance, saveInstance, verifyInstance,
} from "./connection";
import { useChromeTab } from "./useChromeTab";
import "./styles.css";

// Outline of the settings icon in Core's Material Symbols font, so the gear matches the Web UI.
const SETTINGS_ICON = "M370 880 354 752Q341 747 329.5 740Q318 733 307 725L188 775L78 585L181 507Q180 500 180 493.5Q180 487 180 480Q180 473 180 466.5Q180 460 181 453L78 375L188 185L307 235Q318 227 330 220Q342 213 354 208L370 80H590L606 208Q619 213 630.5 220Q642 227 653 235L772 185L882 375L779 453Q780 460 780 466.5Q780 473 780 480Q780 487 780 493.5Q780 500 778 507L881 585L771 775L653 725Q642 733 630 740Q618 747 606 752L590 880ZM440 800H519L533 694Q564 686 590.5 670.5Q617 655 639 633L738 674L777 606L691 541Q696 527 698 511.5Q700 496 700 480Q700 464 698 448.5Q696 433 691 419L777 354L738 286L639 328Q617 305 590.5 289.5Q564 274 533 266L520 160H441L427 266Q396 274 369.5 289.5Q343 305 321 327L222 286L183 354L269 418Q264 433 262 448Q260 463 260 480Q260 496 262 511Q264 526 269 541L183 606L222 674L321 632Q343 655 369.5 670.5Q396 686 427 694ZM482 620Q540 620 581 579Q622 538 622 480Q622 422 581 381Q540 340 482 340Q423 340 382.5 381Q342 422 342 480Q342 538 382.5 579Q423 620 482 620Z";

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

  const panel = ready && connected && instance && !options;
  const chromeTab = useChromeTab(panel ? instance.origin : undefined);
  const tab = chromeTab.coreReady ? chromeTab.shared ?? chromeTab.candidate : undefined;
  return <div class="instance-shell">
    {panel && <header class="instance-bar">
      <div class="instance-tab-label" title={tab?.title}>
        <strong>{tab?.title ?? instance.host}</strong>
        <span>{chromeTab.shared
          ? (chromeTab.attached ? "Connected to Agent Zero" : "Ready for Agent Zero")
          : tab ? "Chrome tab" : chromeTab.coreReady && "Click the toolbar icon on a tab to share it"}</span>
      </div>
      {tab && <button type="button" class="button"
        onClick={() => chromeTab.choose(chromeTab.shared ? "revoke" : "share")}>
        {chromeTab.shared ? "Stop sharing" : "Share this tab"}</button>}
      <button type="button" class="button icon-button" title="Settings" aria-label="Settings"
        aria-expanded={editing} onClick={() => {
          setAddress(instance.href);
          setError("");
          setEditing(!editing);
        }}>
        <svg viewBox="0 0 960 960" fill="currentColor" aria-hidden="true"><path d={SETTINGS_ICON} /></svg>
      </button>
      {chromeTab.error && <p class="instance-error" role="alert">{chromeTab.error}</p>}
    </header>}
    {/* Settings hides the Web UI instead of unloading it, so the chat and the shared tab survive. */}
    {panel && <iframe
      key={instance.href}
      ref={chromeTab.frame}
      hidden={editing}
      title={`Agent Zero at ${instance.host}`}
      src={instance.href}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
      allow="clipboard-write; microphone; fullscreen"
    />}
    {!ready ? <main class="instance-card" aria-busy="true"><p role="status">Loading Agent Zero…</p></main>
      : (!panel || editing) && <main class="instance-card">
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
            <button type="submit" class="button confirm" disabled={busy}>{busy ? "Working…" : "Connect"}</button>
            {!connected && currentTab && <button type="button" class="button" disabled={busy}
              onClick={() => { setAddress(currentTab); void connect(currentTab); }}>Use current tab</button>}
            {panel && <button type="button" class="button" disabled={busy}
              onClick={() => { setError(""); setEditing(false); }}>Back to Agent Zero</button>}
          </div>
        </form>
        {instance && <button type="button" class="button cancel instance-forget" disabled={busy}
          onClick={() => void disconnect()}>Forget instance</button>}
      </main>}
  </div>;
}
