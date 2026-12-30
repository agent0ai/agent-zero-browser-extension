import { useEffect, useRef, useState } from "preact/hooks";
import {
  CHROME_TAB_CONTRACT, CHROME_TAB_PORT, operationRequest, type ChromeOperation,
} from "./chrome-contract";

type SharedTab = { id: string; title: string };
type Pending = { request: ChromeOperation; port: MessagePort };

export function useChromeTab(origin: string | undefined) {
  const frame = useRef<HTMLIFrameElement>(null);
  const worker = useRef<chrome.runtime.Port>();
  const [candidate, setCandidate] = useState<{ offerId: string; title: string }>();
  const [shared, setShared] = useState<SharedTab>();
  const [coreReady, setCoreReady] = useState(false);
  const [attached, setAttached] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setCandidate(undefined);
    setShared(undefined);
    setCoreReady(false);
    setAttached(false);
    setError("");
    if (!origin) return;
    const port = chrome.runtime.connect({ name: CHROME_TAB_PORT });
    worker.current = port;
    let active = true;
    let corePort: MessagePort | undefined;
    let share: SharedTab | undefined;
    let activeInCore = false;
    const pending = new Map<string, Pending>();

    function toCore(type: string, data = {}) {
      corePort?.postMessage({ contract: CHROME_TAB_CONTRACT, type, ...data });
    }

    function revoke() {
      share = undefined;
      pending.clear();
      activeInCore = false;
      setShared(undefined);
      setAttached(false);
      toCore("revoke");
    }

    port.onMessage.addListener((message) => {
      if (message.type === "candidate") setCandidate(message.offerId ? { offerId: message.offerId, title: message.title } : undefined);
      if (message.type === "error") setError(message.error);
      if (message.type === "revoked") revoke();
      if (message.type === "shared") {
        share = { id: message.id, title: message.title };
        pending.clear();
        activeInCore = false;
        setShared(share);
        setAttached(false);
        setError("");
        toCore("share", { shareId: share.id });
      }
      if (message.type === "response") {
        const entry = pending.get(message.requestId);
        if (!entry || entry.port !== corePort || entry.request.chrome_share_id !== share?.id) return;
        pending.delete(message.requestId);
        const { op_id, context_id, chrome_share_id } = entry.request;
        toCore("result", {
          result: message.ok ? { op_id, context_id, chrome_share_id, ok: true, result: message.result }
            : { op_id, context_id, chrome_share_id, ok: false, error: message.error },
        });
      }
    });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (!active) return;
      if (worker.current === port) worker.current = undefined;
      if (share) setError("Chrome closed the connection to this tab. Reopen the sidebar to share it again.");
      revoke();
    });

    function receiveCoreReady(event: MessageEvent) {
      const peer = frame.current?.contentWindow;
      if (!peer || event.source !== peer || event.origin !== origin
          || event.data?.contract !== CHROME_TAB_CONTRACT || event.data?.type !== "ready") return;
      corePort?.close();
      pending.clear();
      activeInCore = false;
      setAttached(false);
      const channel = new MessageChannel();
      corePort = channel.port1;
      channel.port1.onmessage = ({ data }: MessageEvent) => {
        if (corePort !== channel.port1 || data?.contract !== CHROME_TAB_CONTRACT) return;
        if (data.type === "connected") {
          setCoreReady(true);
          if (share) toCore("share", { shareId: share.id });
        }
        if (data.type === "status") {
          activeInCore = data.attached === true;
          setAttached(activeInCore);
          setError(typeof data.reason === "string" ? data.reason : "");
        }
        if (data.type !== "operation" || !share || !activeInCore || !worker.current) return;
        const request = operationRequest(data.operation, share.id);
        if (!request) return;
        for (const [id, entry] of pending) {
          if (entry.request.deadline_ms <= Date.now()) pending.delete(id);
        }
        if (pending.size >= 16) return;
        const requestId = crypto.randomUUID();
        pending.set(requestId, { request, port: channel.port1 });
        worker.current.postMessage({ type: "operation", requestId, operation: request });
      };
      peer.postMessage({ contract: CHROME_TAB_CONTRACT, type: "connect" }, origin!, [channel.port2]);
    }

    window.addEventListener("message", receiveCoreReady);
    void chrome.windows.getCurrent().then(({ id }) => {
      if (active && typeof id === "number") port.postMessage({ type: "init", windowId: id });
    }).catch(() => undefined);
    const heartbeat = setInterval(() => {
      if (active && worker.current === port) port.postMessage({ type: "heartbeat" });
    }, 20_000);
    return () => {
      active = false;
      clearInterval(heartbeat);
      window.removeEventListener("message", receiveCoreReady);
      toCore("revoke");
      corePort?.close();
      pending.clear();
      if (worker.current === port) worker.current = undefined;
      port.disconnect();
    };
  }, [origin]);

  function choose(action: "share" | "revoke") {
    setError("");
    if (!worker.current) {
      setError("Reopen the Agent Zero sidebar to manage the shared tab.");
      return;
    }
    worker.current.postMessage({ type: action, offerId: candidate?.offerId });
  }

  return { frame, coreReady, candidate, shared, attached, error, choose };
}
