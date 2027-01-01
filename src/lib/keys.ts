import type { TargetKey } from "./types";

interface KeyDescriptor {
  vk: number;
  shortcutToken: string;
  label: string;
  extended?: boolean;
}

const CODE_MAP: Record<string, KeyDescriptor> = {
  Space: { vk: 0x20, shortcutToken: "Space", label: "Space" },
  Enter: { vk: 0x0d, shortcutToken: "Enter", label: "Enter" },
  NumpadEnter: { vk: 0x0d, shortcutToken: "Enter", label: "Num Enter", extended: true },
  Tab: { vk: 0x09, shortcutToken: "Tab", label: "Tab" },
  Backspace: { vk: 0x08, shortcutToken: "Backspace", label: "Backspace" },
  Escape: { vk: 0x1b, shortcutToken: "Escape", label: "Esc" },
  Insert: { vk: 0x2d, shortcutToken: "Insert", label: "Insert", extended: true },
  Delete: { vk: 0x2e, shortcutToken: "Delete", label: "Delete", extended: true },
  Home: { vk: 0x24, shortcutToken: "Home", label: "Home", extended: true },
  End: { vk: 0x23, shortcutToken: "End", label: "End", extended: true },
  PageUp: { vk: 0x21, shortcutToken: "PageUp", label: "PageUp", extended: true },
  PageDown: { vk: 0x22, shortcutToken: "PageDown", label: "PageDown", extended: true },
  ArrowUp: { vk: 0x26, shortcutToken: "Up", label: "↑", extended: true },
  ArrowDown: { vk: 0x28, shortcutToken: "Down", label: "↓", extended: true },
  ArrowLeft: { vk: 0x25, shortcutToken: "Left", label: "←", extended: true },
  ArrowRight: { vk: 0x27, shortcutToken: "Right", label: "→", extended: true },
  Pause: { vk: 0x13, shortcutToken: "Pause", label: "Pause" },
  ScrollLock: { vk: 0x91, shortcutToken: "ScrollLock", label: "ScrLk" },
  CapsLock: { vk: 0x14, shortcutToken: "CapsLock", label: "Caps" },
  Minus: { vk: 0xbd, shortcutToken: "-", label: "-" },
  Equal: { vk: 0xbb, shortcutToken: "=", label: "=" },
  BracketLeft: { vk: 0xdb, shortcutToken: "[", label: "[" },
  BracketRight: { vk: 0xdd, shortcutToken: "]", label: "]" },
  Backslash: { vk: 0xdc, shortcutToken: "\\", label: "\\" },
  Semicolon: { vk: 0xba, shortcutToken: ";", label: ";" },
  Quote: { vk: 0xde, shortcutToken: "'", label: "'" },
  Backquote: { vk: 0xc0, shortcutToken: "`", label: "`" },
  Comma: { vk: 0xbc, shortcutToken: ",", label: "," },
  Period: { vk: 0xbe, shortcutToken: ".", label: "." },
  Slash: { vk: 0xbf, shortcutToken: "/", label: "/" },
  NumpadAdd: { vk: 0x6b, shortcutToken: "numadd", label: "Num +" },
  NumpadSubtract: { vk: 0x6d, shortcutToken: "numsub", label: "Num -" },
  NumpadMultiply: { vk: 0x6a, shortcutToken: "nummult", label: "Num *" },
  NumpadDivide: { vk: 0x6f, shortcutToken: "numdiv", label: "Num /", extended: true },
  NumpadDecimal: { vk: 0x6e, shortcutToken: "numdec", label: "Num ." },
};

const MODIFIER_CODES = new Set([
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

function resolveDescriptor(code: string): KeyDescriptor | null {
  if (CODE_MAP[code]) return CODE_MAP[code];

  if (/^Key([A-Z])$/.test(code)) {
    const ch = code.slice(3);
    return {
      vk: ch.charCodeAt(0),
      shortcutToken: ch,
      label: ch,
    };
  }

  if (/^Digit([0-9])$/.test(code)) {
    const d = code.slice(5);
    return {
      vk: 0x30 + Number(d),
      shortcutToken: d,
      label: d,
    };
  }

  if (/^Numpad([0-9])$/.test(code)) {
    const d = code.slice(6);
    return {
      vk: 0x60 + Number(d),
      shortcutToken: `num${d}`,
      label: `Num ${d}`,
    };
  }

  const fnMatch = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code);
  if (fnMatch) {
    const num = Number(fnMatch[1]);
    return {
      vk: 0x6f + num, // F1 = 0x70
      shortcutToken: `F${num}`,
      label: `F${num}`,
    };
  }

  return null;
}

export function isModifierOnlyEvent(e: KeyboardEvent): boolean {
  return MODIFIER_CODES.has(e.code);
}

/** Captures a global hotkey combo for Tauri global-shortcut registration. */
export function captureHotkeyFromEvent(
  e: KeyboardEvent,
): { shortcut: string; vk: number } | null {
  if (isModifierOnlyEvent(e)) return null;
  const desc = resolveDescriptor(e.code);
  if (!desc) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Control");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(desc.shortcutToken);

  return {
    shortcut: parts.join("+"),
    vk: desc.vk,
  };
}

/** Captures a target keyboard key (with optional modifiers) to click automatically. */
export function captureTargetKeyFromEvent(e: KeyboardEvent): TargetKey | null {
  if (isModifierOnlyEvent(e)) return null;
  const desc = resolveDescriptor(e.code);
  if (!desc) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(desc.label);

  return {
    label: parts.join(" + "),
    vk: desc.vk,
    extended: Boolean(desc.extended),
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    alt: e.altKey,
  };
}

/** Splits a shortcut string into display keycap tokens. */
export function splitShortcutTokens(shortcut: string): string[] {
  return shortcut
    .split("+")
    .map((token) => {
      const t = token.trim();
      if (t === "Control" || t === "CommandOrControl") return "Ctrl";
      if (t === "Alt") return "Alt";
      if (t === "Shift") return "Shift";
      if (t === "Super" || t === "Meta") return "Win";
      return t;
    })
    .filter(Boolean);
}

export const QUICK_TARGET_KEYS: TargetKey[] = [
  { label: "Space", vk: 0x20, extended: false, ctrl: false, shift: false, alt: false },
  { label: "Enter", vk: 0x0d, extended: false, ctrl: false, shift: false, alt: false },
  { label: "E", vk: 0x45, extended: false, ctrl: false, shift: false, alt: false },
  { label: "F", vk: 0x46, extended: false, ctrl: false, shift: false, alt: false },
  { label: "Tab", vk: 0x09, extended: false, ctrl: false, shift: false, alt: false },
  { label: "1", vk: 0x31, extended: false, ctrl: false, shift: false, alt: false },
];

export const QUICK_HOTKEYS: Array<{ label: string; shortcut: string; vk: number }> = [
  { label: "F6", shortcut: "F6", vk: 0x75 },
  { label: "F7", shortcut: "F7", vk: 0x76 },
  { label: "F8", shortcut: "F8", vk: 0x77 },
  { label: "Ctrl + F6", shortcut: "Control+F6", vk: 0x75 },
  { label: "Alt + X", shortcut: "Alt+X", vk: 0x58 },
];
