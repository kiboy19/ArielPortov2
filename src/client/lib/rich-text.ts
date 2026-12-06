import { marked } from "marked";

const HTML_BLOCK_START = /^\s*<(?:p|h[1-6]|ul|ol|li|blockquote|pre|table|div|hr|img|figure)\b/i;

/** Detects whether stored content is already HTML (from TipTap) rather than legacy Markdown. */
export function isHtmlContent(raw: string): boolean {
  return HTML_BLOCK_START.test(raw);
}

/** Converts legacy Markdown to HTML once when loading into TipTap while passing existing HTML through unchanged. */
export function toEditorHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (isHtmlContent(trimmed)) return raw;
  const parsed = marked.parse(raw, { async: false, gfm: true, breaks: false });
  return typeof parsed === "string" ? parsed : raw;
}
