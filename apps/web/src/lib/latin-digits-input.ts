import { toLatinDigits } from "@magic-cottage/shared";

const SKIP_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

export function latinDigitFromKey(key: string): string | null {
  if (key.length !== 1) return null;
  const latin = toLatinDigits(key);
  return latin !== key && /^[0-9]$/.test(latin) ? latin : null;
}

export function isAdminTextField(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (target instanceof HTMLTextAreaElement) return !target.readOnly && !target.disabled;
  if (!(target instanceof HTMLInputElement) || target.readOnly || target.disabled) return false;
  return !SKIP_INPUT_TYPES.has(target.type);
}

function nativeValueSetter(el: HTMLInputElement | HTMLTextAreaElement) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  return Object.getOwnPropertyDescriptor(proto, "value")?.set;
}

export function insertAtCaret(el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  el.focus();
  if (text && document.execCommand("insertText", false, text)) return;

  const setter = nativeValueSetter(el);
  let start: number | null = null;
  let end: number | null = null;
  try {
    start = el.selectionStart;
    end = el.selectionEnd;
  } catch {
    start = null;
    end = null;
  }

  const next =
    start != null && end != null ? `${el.value.slice(0, start)}${text}${el.value.slice(end)}` : `${el.value}${text}`;

  if (el.maxLength >= 0 && next.length > el.maxLength) return;

  setter?.call(el, next);
  el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
  if (start != null) {
    const caret = start + text.length;
    try {
      el.setSelectionRange(caret, caret);
    } catch {
      /* number/date inputs */
    }
  }
}

export function onAdminLatinDigitKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const digit = latinDigitFromKey(event.key);
  if (!digit || !isAdminTextField(event.target)) return;
  event.preventDefault();
  insertAtCaret(event.target, digit);
}

export function onAdminLatinDigitPaste(event: ClipboardEvent) {
  if (event.defaultPrevented || !isAdminTextField(event.target)) return;
  const raw = event.clipboardData?.getData("text/plain");
  if (!raw) return;
  const converted = toLatinDigits(raw);
  if (converted === raw) return;
  event.preventDefault();
  insertAtCaret(event.target, converted);
}

export function onAdminLatinDigitBeforeInput(event: InputEvent) {
  if (event.defaultPrevented || !event.data || !isAdminTextField(event.target)) return;
  if (event.inputType !== "insertText" && event.inputType !== "insertCompositionText") return;
  const converted = toLatinDigits(event.data);
  if (converted === event.data) return;
  event.preventDefault();
  insertAtCaret(event.target, converted);
}
