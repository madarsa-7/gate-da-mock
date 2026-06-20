"use client";

import { useEffect, useRef } from "react";
import katex from "katex";

interface LatexRendererProps {
  content: string;
  className?: string;
  block?: boolean;
}

/**
 * Renders text with LaTeX math expressions.
 * Supports $...$ for inline and $$...$$ for block math.
 */
export default function LatexRenderer({ content, className = "", block = false }: LatexRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !content) return;

    // Split content by LaTeX delimiters and render
    const html = renderLatex(content);
    containerRef.current.innerHTML = html;
  }, [content]);

  if (!content) return null;

  return (
    <div
      ref={containerRef}
      className={`latex-content ${block ? "block" : "inline"} ${className}`}
    />
  );
}

function renderLatex(text: string): string {
  // Replace $$...$$ with block math
  let result = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: true,
        throwOnError: false,
        trust: true,
      });
    } catch {
      return `<span class="text-red-500">[Math Error: ${math}]</span>`;
    }
  });

  // Replace $...$ with inline math (but not $$)
  result = result.replace(/(?<!\$)\$(?!\$)(.*?)(?<!\$)\$(?!\$)/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: false,
        throwOnError: false,
        trust: true,
      });
    } catch {
      return `<span class="text-red-500">[Math Error: ${math}]</span>`;
    }
  });

  // Also handle \( ... \) and \[ ... \] delimiters
  result = result.replace(/\\\((.*?)\\\)/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      return math;
    }
  });

  result = result.replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return math;
    }
  });

  return result;
}
