import { ElementReferenceRegistry, inspectSemanticDocument, semanticName, semanticRole, visiblePointForRect } from "../content/semantics";
import { CHROME_TAB_CONTRACT, pageUrl } from "./chrome-contract";

let references = new ElementReferenceRegistry("chrome", document);

function visible(element: HTMLElement): boolean {
  if (element.matches(":disabled, [aria-disabled='true']") || element.closest("[hidden], [inert], [aria-hidden='true']")) return false;
  const style = getComputedStyle(element);
  if (style.visibility !== "visible" || style.pointerEvents === "none" || Number(style.opacity) === 0) return false;
  const target = visiblePointForRect(element.getBoundingClientRect(), { width: innerWidth, height: innerHeight });
  if (!target.ok) return false;
  const hit = document.elementFromPoint(target.point.x, target.point.y);
  return Boolean(hit && element.contains(hit));
}

function activate(element: HTMLElement): boolean {
  if (element instanceof HTMLAnchorElement) {
    const url = pageUrl(element.href);
    if (url?.origin !== location.origin || element.hasAttribute("download")
        || (element.target && element.target !== "_self")) return false;
  } else {
    const role = semanticRole(element);
    if (role !== "button" && role !== "checkbox" && role !== "radio" && role !== "switch" && role !== "tab"
        && !(element.tagName === "SUMMARY" && element.parentElement?.tagName === "DETAILS")) return false;
    if (element instanceof HTMLInputElement && ["file", "image"].includes(element.type)) return false;
  }
  element.click();
  return true;
}

function enterText(element: HTMLElement, text: unknown): boolean {
  if (typeof text !== "string" || !text || text.length > 4_096) return false;
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)
      || element.readOnly || element.value) return false;
  if (element instanceof HTMLInputElement && (!["text", "search"].includes(element.type) || text.includes("\n"))) return false;
  if ((element.autocomplete && !["off", "on"].includes(element.autocomplete))
      || element.form?.querySelector("input[type='password'], [autocomplete*='cc-'], [autocomplete='one-time-code']")) {
    return false;
  }
  const label = [element.name, element.id, semanticName(element)].join(" ");
  if (/pass(word|code)?|credential|credit.card|cvv|one.time|secret|token|payment/i.test(label)) return false;
  const prototype = element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, text);
  element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
  return true;
}

async function perform(message: Record<string, unknown>) {
  if (message.origin !== location.origin || typeof message.deadline !== "number" || message.deadline <= Date.now()) {
    throw new Error("The shared page or action deadline changed.");
  }
  if (message.action === "content") {
    references.invalidate();
    references = new ElementReferenceRegistry("chrome", document);
    const snapshot = await inspectSemanticDocument(document, references, { yieldControl: async () => undefined });
    const controls = snapshot.nodes.map(({ role, ref, name }) => `[${role} ${ref}] ${name}`);
    return { document: [snapshot.text, ...controls].join("\n") };
  }
  const result = references.resolve(typeof message.ref === "string" ? message.ref : "");
  if (!result.ok || !(result.element instanceof HTMLElement)) throw new Error("Read the current page before using an element reference.");
  const element = result.element;
  if (message.action === "detail") return { role: semanticRole(element), name: semanticName(element), ref: message.ref };
  if (message.action === "scroll") {
    element.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    return { scrolled: true };
  }
  if (!visible(element)) throw new Error("That element is obscured or offscreen. Scroll to it, then retry.");
  if (message.action === "click" && activate(element)) return { clicked: true };
  if (message.action === "type" && enterText(element, message.text)) return { typed: true };
  throw new Error("This element cannot be acted on through the shared tab.");
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.tab || message?.contract !== CHROME_TAB_CONTRACT) return;
  void perform(message).then(
    (result) => reply({ ok: true, result }),
    (error: Error) => reply({ ok: false, error: error.message }),
  );
  return true;
});
