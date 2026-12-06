import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { isSafeMediaUrl, isSafeUrl } from "./landing/bento-shared";

export interface MarkdownViewProps {
  content: string;
  className?: string;
}

const SAFE_TEXT_ALIGN = /^(left|center|right|justify)$/i;
const SAFE_COLOR_VALUE =
  /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\))$/;
const SAFE_FONT_SIZE = /^(\d{1,2}(?:\.\d+)?px|\d(?:\.\d+)?rem)$/;

interface HastNode {
  type?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function sanitizeInlineStyle(rawStyle: string): string | null {
  const kept: string[] = [];
  for (const part of rawStyle.split(";")) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!val) continue;
    if (prop === "text-align" && SAFE_TEXT_ALIGN.test(val)) {
      kept.push(`text-align: ${val.toLowerCase()}`);
    } else if ((prop === "color" || prop === "background-color") && SAFE_COLOR_VALUE.test(val)) {
      kept.push(`${prop}: ${val}`);
    } else if (prop === "font-size" && SAFE_FONT_SIZE.test(val)) {
      kept.push(`font-size: ${val}`);
    }
  }
  return kept.length > 0 ? kept.join("; ") : null;
}

function walkHast(node: HastNode): void {
  if (node.type === "element" && node.properties) {
    if (typeof node.properties.style === "string") {
      const safe = sanitizeInlineStyle(node.properties.style);
      if (safe) {
        node.properties.style = safe;
      } else {
        delete node.properties.style;
      }
    }
    if (node.tagName === "input") {
      if (node.properties.type === "checkbox") {
        node.properties.disabled = true;
      } else {
        node.tagName = "span";
        node.properties = {};
      }
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      walkHast(child);
    }
  }
}

/** Rehype plugin that strips every CSS property except safe text-align, color, background-color, and font-size. */
function rehypeFilterSafeStyles() {
  return (tree: HastNode) => {
    walkHast(tree);
  };
}

const richTextSanitizeSchema = {
  ...defaultSchema,
  tagNames: Array.from(
    new Set([
      ...(defaultSchema.tagNames ?? []),
      "u",
      "s",
      "mark",
      "span",
      "div",
      "label",
      "input",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "colgroup",
      "col",
    ])
  ),
  attributes: {
    ...(defaultSchema.attributes ?? {}),
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "style", "dataType", "dataChecked", "dataColor"],
    ul: [...(defaultSchema.attributes?.ul ?? []), "dataType"],
    li: [...(defaultSchema.attributes?.li ?? []), "dataType", "dataChecked"],
    mark: ["style", "dataColor"],
    span: ["style", "className"],
    code: [...(defaultSchema.attributes?.code ?? []), "className"],
    th: [...(defaultSchema.attributes?.th ?? []), "colSpan", "rowSpan", "style"],
    td: [...(defaultSchema.attributes?.td ?? []), "colSpan", "rowSpan", "style"],
    input: [["type", "checkbox"], "checked", "disabled"],
  },
};

const markdownComponents: Components = {
  a: ({ node: _node, href, children, ...props }) => {
    const safeHref = href && (href.startsWith("#") || isSafeUrl(href)) ? href : null;
    if (!safeHref) {
      return <span>{children}</span>;
    }
    const isExternal = safeHref.startsWith("http://") || safeHref.startsWith("https://");
    return (
      <a
        {...props}
        href={safeHref}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
      >
        {children}
      </a>
    );
  },
  img: ({ node: _node, src, alt, ...props }) => {
    if (!isSafeMediaUrl(src)) return null;
    return <img {...props} src={src} alt={alt ?? ""} loading="lazy" />;
  },
  table: ({ node: _node, children, ...props }) => (
    <div className="markdown-table-wrap">
      <table {...props}>{children}</table>
    </div>
  ),
  input: ({ node: _node, type, checked, ...props }) => {
    if (type !== "checkbox") return null;
    return <input {...props} type="checkbox" checked={Boolean(checked)} disabled readOnly />;
  },
};

/** Renders both legacy Markdown and TipTap rich HTML safely with strict style & XSS sanitization and syntax highlighting. */
export function MarkdownView({ content, className }: MarkdownViewProps) {
  return (
    <div className={className ? `markdown-prose ${className}` : "markdown-prose"}>
      <ReactMarkdown
        rehypePlugins={[
          rehypeRaw,
          rehypeFilterSafeStyles,
          [rehypeSanitize, richTextSanitizeSchema],
          rehypeHighlight,
        ]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
