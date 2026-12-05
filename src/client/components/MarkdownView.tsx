import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import { isSafeMediaUrl, isSafeUrl } from "./landing/bento-shared";

export interface MarkdownViewProps {
  content: string;
  className?: string;
}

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
};

/** Renders Markdown safely by sanitizing AST nodes before syntax highlighting (zero raw HTML XSS). */
export function MarkdownView({ content, className }: MarkdownViewProps) {
  return (
    <div className={className ? `markdown-prose ${className}` : "markdown-prose"}>
      <ReactMarkdown
        rehypePlugins={[rehypeSanitize, rehypeHighlight]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
