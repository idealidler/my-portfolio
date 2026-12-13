"use client";

import { ArrowUpRight } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type BotMessageMarkdownProps = {
  content: string;
};

export function normalizeBotMarkdown(content: string) {
  const hasEscapedLineBreaks = content.includes("\\n");
  const hasActualLineBreaks = content.includes("\n");

  const unescaped = content
    .trimStart()
    .replace(hasEscapedLineBreaks && !hasActualLineBreaks ? /\\n/g : /$^/, "\n")
    .replace(/\\([*_`\[\]()#+\-.!>])/g, "$1");

  // A model can occasionally wrap an entire answer in a fenced code block; unwrap it so
  // bold/italic/list Markdown still renders instead of showing as flat, unstyled code text.
  const fullMessageFence = unescaped.trim().match(/^```[a-zA-Z]*\n?([\s\S]*?)\n?```$/);
  return fullMessageFence ? fullMessageFence[1] : unescaped;
}

function getSafeHref(href: string | undefined) {
  if (!href) {
    return undefined;
  }

  if (href.startsWith("/") || href.startsWith("#") || href.startsWith("mailto:")) {
    return href;
  }

  try {
    const url = new URL(href);
    return url.protocol === "https:" ? href : undefined;
  } catch {
    return undefined;
  }
}

export function BotMessageMarkdown({ content }: BotMessageMarkdownProps) {
  const normalizedContent = normalizeBotMarkdown(content);

  return (
    <div className="max-w-none text-ink-secondary">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node: _node, ...props }) => (
            <h1 className="mb-3 mt-5 text-xl font-semibold tracking-tight text-ink" {...props} />
          ),
          h2: ({ node: _node, ...props }) => (
            <h2 className="mb-2.5 mt-5 text-lg font-semibold tracking-tight text-ink" {...props} />
          ),
          h3: ({ node: _node, ...props }) => (
            <h3 className="mb-2 mt-4 text-base font-semibold text-ink" {...props} />
          ),
          p: ({ node: _node, ...props }) => (
            <p className="my-2.5 text-sm leading-6 text-ink-secondary" {...props} />
          ),
          ul: ({ node: _node, ...props }) => (
            <ul
              className="my-2.5 list-disc space-y-1.5 pl-5 text-sm leading-6 marker:text-accent"
              {...props}
            />
          ),
          ol: ({ node: _node, ...props }) => (
            <ol
              className="my-2.5 list-decimal space-y-1.5 pl-5 text-sm leading-6 marker:font-medium marker:text-accent"
              {...props}
            />
          ),
          li: ({ node: _node, ...props }) => <li className="pl-1 text-ink-secondary" {...props} />,
          strong: ({ node: _node, ...props }) => (
            <strong className="font-semibold text-ink" {...props} />
          ),
          blockquote: ({ node: _node, ...props }) => (
            <blockquote
              className="my-3 border-l-2 border-accent bg-surface-subtle py-1.5 pl-4 pr-3 text-sm italic leading-6 text-ink-secondary"
              {...props}
            />
          ),
          code: ({ node: _node, className, children, ...props }) => {
            const isBlock = typeof className === "string" && className.includes("language-");

            if (isBlock) {
              return (
                <code
                  className="block overflow-x-auto rounded-md bg-ink px-4 py-3 font-mono text-xs leading-6 text-canvas"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            return (
              <code
                className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[0.86em] text-ink"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ node: _node, ...props }) => <pre className="my-3 overflow-x-auto" {...props} />,
          a: ({ node: _node, children, href, ...props }) => {
            const safeHref = getSafeHref(href);
            const isExternal = safeHref?.startsWith("https://");

            if (!safeHref) {
              return <span>{children}</span>;
            }

            return (
              <a
                {...props}
                href={safeHref}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noreferrer noopener" : undefined}
                className="inline-flex items-center gap-0.5 font-medium text-accent underline underline-offset-4 transition-colors hover:text-accent-hover"
              >
                <span>{children}</span>
                {isExternal ? <ArrowUpRight className="h-3.5 w-3.5 shrink-0" /> : null}
              </a>
            );
          },
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
}
