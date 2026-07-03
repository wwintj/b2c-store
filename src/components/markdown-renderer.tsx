/* eslint-disable @next/next/no-img-element */

import { Fragment, type ReactNode } from "react";
import { CodeBlockWithCopy } from "@/components/blog/code-block-with-copy";
import { sanitizeHtml } from "@/lib/html-sanitize";

function safeUrl(value: string, image = false) {
  const url = value.trim();
  if (url.startsWith("/")) return url;
  if (!image && url.startsWith("#")) return url;
  try {
    const parsed = new URL(url);
    if (["http:", "https:"].includes(parsed.protocol) || (!image && parsed.protocol === "mailto:")) return url;
  } catch {
    return null;
  }
  return null;
}

function renderInline(text: string): ReactNode[] {
  const tokenPattern = /(!?\[[^\]]*\]\([^)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(text))) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const token = match[0];
    const image = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (image) {
      const src = safeUrl(image[2], true);
      nodes.push(src ? <img key={`${match.index}-image`} src={src} alt={image[1] || "image"} loading="lazy" className="my-5 h-auto max-w-full rounded-lg border bg-muted/20 object-contain" /> : token);
    } else if (link) {
      const href = safeUrl(link[2]);
      const external = Boolean(href?.startsWith("http"));
      nodes.push(href ? <a key={`${match.index}-link`} href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} className="font-medium text-primary underline underline-offset-4">{link[1]}</a> : token);
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={`${match.index}-strong`} className="font-semibold text-foreground">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      nodes.push(<em key={`${match.index}-em`}>{token.slice(1, -1)}</em>);
    } else {
      nodes.push(<code key={`${match.index}-code`} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em] text-foreground">{token.slice(1, -1)}</code>);
    }
    cursor = match.index + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function splitTableRow(line: string) {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

function isTableDivider(line: string) {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function cleanHeadingText(value: string) {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_~`#]/g, "").trim();
}

function createHeadingId(value: string, fallback: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s_-]+/g, "-") || fallback;
}

export function MarkdownRenderer({ content, className = "", allowLegacyHtml = false }: { content: string; className?: string; allowLegacyHtml?: boolean }) {
  if (!content.trim()) return null;
  if (allowLegacyHtml && /<\/?[a-z][^>]*>/i.test(content)) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }} />;
  }

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  const headingCounts = new Map<string, number>();
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }
    if (line.trim().startsWith("```")) {
      const language = line.trim().slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) { code.push(lines[index]); index += 1; }
      if (index < lines.length) index += 1;
      blocks.push(<CodeBlockWithCopy key={`code-${index}`} code={code.join("\n")} language={language || undefined} />);
      continue;
    }
    const heading = line.match(/^(#{2,4})\s+(.+)$/);
    if (heading) {
      const children = renderInline(heading[2]);
      const cleanText = cleanHeadingText(heading[2]);
      const baseId = createHeadingId(cleanText, `heading-${headingCounts.size + 1}`);
      const count = (headingCounts.get(baseId) ?? 0) + 1;
      const headingId = count === 1 ? baseId : `${baseId}-${count}`;
      headingCounts.set(baseId, count);
      blocks.push(heading[1].length === 2 ? <h2 id={headingId} key={`h-${index}`} className="scroll-mt-24 pt-3 text-2xl font-semibold leading-tight text-foreground">{children}</h2> : heading[1].length === 3 ? <h3 id={headingId} key={`h-${index}`} className="scroll-mt-24 pt-2 text-xl font-semibold text-foreground">{children}</h3> : <h4 id={headingId} key={`h-${index}`} className="scroll-mt-24 pt-1 text-lg font-semibold text-foreground">{children}</h4>);
      index += 1;
      continue;
    }
    if (/^\s*(---|___|\*\*\*)\s*$/.test(line)) { blocks.push(<hr key={`hr-${index}`} className="my-7 border-border" />); index += 1; continue; }
    if (/^>\s?/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) { quoted.push(lines[index].replace(/^>\s?/, "")); index += 1; }
      blocks.push(<blockquote key={`quote-${index}`} className="rounded-e-md border-s-4 border-primary/40 bg-muted/40 px-4 py-3 text-muted-foreground">{quoted.map((item, itemIndex) => <Fragment key={itemIndex}>{itemIndex ? <br /> : null}{renderInline(item)}</Fragment>)}</blockquote>);
      continue;
    }
    if (line.includes("|") && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      const headers = splitTableRow(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) { rows.push(splitTableRow(lines[index])); index += 1; }
      blocks.push(<div key={`table-${index}`} className="max-w-full overflow-x-auto rounded-lg border"><table className="w-full min-w-[34rem] border-collapse text-sm"><thead className="bg-muted/60"><tr>{headers.map((cell, cellIndex) => <th key={cellIndex} className="border-b px-4 py-3 text-start font-semibold text-foreground">{renderInline(cell)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className="border-b last:border-0">{headers.map((_, cellIndex) => <td key={cellIndex} className="px-4 py-3 align-top">{renderInline(row[cellIndex] ?? "")}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (/^\s*[-+*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-+*]\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*[-+*]\s+/, "")); index += 1; }
      blocks.push(<ul key={`ul-${index}`} className="list-disc space-y-2 ps-6 marker:text-primary">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*\d+\.\s+/, "")); index += 1; }
      blocks.push(<ol key={`ol-${index}`} className="list-decimal space-y-2 ps-6 marker:font-semibold marker:text-primary">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ol>);
      continue;
    }
    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^(#{2,4})\s+|^\s*```|^\s*(?:>|[-+*]\s+|\d+\.\s+|---|___|\*\*\*)/.test(lines[index]) && !(lines[index].includes("|") && index + 1 < lines.length && isTableDivider(lines[index + 1]))) { paragraph.push(lines[index]); index += 1; }
    blocks.push(<p key={`p-${index}`} className="leading-7">{paragraph.map((item, itemIndex) => <Fragment key={itemIndex}>{itemIndex ? <br /> : null}{renderInline(item)}</Fragment>)}</p>);
  }

  return <div className={`space-y-5 break-words [overflow-wrap:anywhere] ${className}`}>{blocks}</div>;
}
