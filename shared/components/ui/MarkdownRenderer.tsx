"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { cn } from "@/lib/utils";
import { decodeUnicodeEscapes } from "@/features/curriculum/utils/math-format";
import { slugifyLessonHeading } from "@/features/curriculum/utils/lesson-sections";

interface MarkdownRendererProps {
  content?: string | null;
  className?: string;
  inline?: boolean;
  enableHeadingIds?: boolean;
}

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractTextContent).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return "";
}

export function MarkdownRenderer({
  content,
  className,
  inline = false,
  enableHeadingIds = false,
}: MarkdownRendererProps) {
  if (!content) return null;

  const sanitizedContent = decodeUnicodeEscapes(content);
  const headingSeen = new Map<string, number>();

  const nextHeadingId = (children: React.ReactNode): string | undefined => {
    if (!enableHeadingIds) return undefined;
    const base = slugifyLessonHeading(extractTextContent(children));
    const count = headingSeen.get(base) ?? 0;
    headingSeen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  if (inline) {
    return (
      <span className={cn("prose-sm dark:prose-invert max-w-none break-words leading-relaxed inline", className)}>
        <ReactMarkdown
          remarkPlugins={[remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            p: ({ children }) => <span className="inline leading-relaxed">{children}</span>,
            strong: ({ children }) => <strong className="font-bold text-inherit">{children}</strong>,
            em: ({ children }) => <em className="italic text-inherit">{children}</em>,
            code: ({ children }) => (
              <code className="rounded bg-muted/80 px-1 py-0.5 text-[11px] font-mono text-foreground border border-border/40">
                {children}
              </code>
            ),
          }}
        >
          {sanitizedContent}
        </ReactMarkdown>
      </span>
    );
  }

  return (
    <div className={cn("prose-sm dark:prose-invert max-w-full min-w-0 break-words leading-relaxed", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="my-2 ml-4 list-disc space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 ml-4 list-decimal space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-bold text-inherit">{children}</strong>,
          em: ({ children }) => <em className="italic text-inherit">{children}</em>,
          table: ({ children }) => (
            <div className="my-3 w-full max-w-full overflow-x-auto rounded-lg border border-border/60">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-muted/60 px-3 py-2 font-semibold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border/40 px-3 py-2 align-top">{children}</td>
          ),
          pre: ({ children }) => (
            <pre className="my-2 max-w-full overflow-x-auto rounded-lg bg-muted/90 p-2.5 text-xs font-mono text-foreground border border-border/50">
              {children}
            </pre>
          ),
          code: ({ children, className }) => {
            const isBlock = className?.includes("language-");
            if (isBlock) {
              return <code className="font-mono text-xs">{children}</code>;
            }
            return (
              <code className="rounded bg-muted/80 px-1 py-0.5 text-[11px] font-mono text-foreground border border-border/40">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-primary/50 pl-3 italic text-muted-foreground">
              {children}
            </blockquote>
          ),
          h1: ({ children }) => <h1 className="text-base font-bold my-2">{children}</h1>,
          h2: ({ children }) => (
            <h2 id={nextHeadingId(children)} className="scroll-mt-24 text-base font-bold my-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 id={nextHeadingId(children)} className="scroll-mt-24 text-sm font-semibold my-1.5">
              {children}
            </h3>
          ),
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}
