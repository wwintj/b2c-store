"use client";
/* eslint-disable @next/next/no-img-element */

import { Fragment, type ReactNode, useRef, useState } from "react";
import { BlogMediaPicker } from "@/components/admin/blog/blog-media-picker";

type MarkdownEditorProps = {
  name: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
};

type ToolbarAction =
  | "bold"
  | "italic"
  | "h2"
  | "h3"
  | "quote"
  | "unordered"
  | "ordered"
  | "link"
  | "image"
  | "code"
  | "divider";

const toolbarItems: Array<{ action: ToolbarAction; label: string; title: string }> = [
  { action: "bold", label: "B", title: "加粗" },
  { action: "italic", label: "I", title: "斜體" },
  { action: "h2", label: "H2", title: "二級標題" },
  { action: "h3", label: "H3", title: "三級標題" },
  { action: "quote", label: "引用", title: "引用" },
  { action: "unordered", label: "• 列表", title: "無序列表" },
  { action: "ordered", label: "1. 列表", title: "有序列表" },
  { action: "link", label: "連結", title: "插入連結" },
  { action: "image", label: "圖片", title: "插入圖片" },
  { action: "code", label: "代碼", title: "代碼塊" },
  { action: "divider", label: "分割線", title: "插入分割線" }
];

function safeUrl(value: string, image = false) {
  const url = value.trim();
  if (url.startsWith("/") || (!image && url.startsWith("#"))) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || (!image && parsed.protocol === "mailto:")) return url;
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
      nodes.push(src ? <img key={`${match.index}-image`} src={src} alt={image[1] || "image"} className="my-4 max-h-96 max-w-full rounded-md border object-contain" /> : token);
    } else if (link) {
      const href = safeUrl(link[2]);
      nodes.push(href ? <a key={`${match.index}-link`} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined} className="text-primary underline underline-offset-4">{link[1]}</a> : token);
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={`${match.index}-strong`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*")) {
      nodes.push(<em key={`${match.index}-em`}>{token.slice(1, -1)}</em>);
    } else {
      nodes.push(<code key={`${match.index}-code`} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">{token.slice(1, -1)}</code>);
    }
    cursor = match.index + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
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
      blocks.push(<pre key={`code-${index}`} className="overflow-x-auto rounded-md bg-slate-950 p-4 text-sm text-slate-100"><code data-language={language || undefined}>{code.join("\n")}</code></pre>);
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const children = renderInline(heading[2]);
      blocks.push(heading[1].length === 1 ? <h1 key={`h-${index}`} className="text-3xl font-bold">{children}</h1> : heading[1].length === 2 ? <h2 key={`h-${index}`} className="text-2xl font-semibold">{children}</h2> : <h3 key={`h-${index}`} className="text-xl font-semibold">{children}</h3>);
      index += 1;
      continue;
    }
    if (/^\s*(---|___|\*\*\*)\s*$/.test(line)) { blocks.push(<hr key={`hr-${index}`} className="border-border" />); index += 1; continue; }
    if (/^>\s?/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) { quoted.push(lines[index].replace(/^>\s?/, "")); index += 1; }
      blocks.push(<blockquote key={`quote-${index}`} className="border-s-4 border-primary/40 ps-4 italic text-muted-foreground">{quoted.map((item, itemIndex) => <Fragment key={itemIndex}>{itemIndex ? <br /> : null}{renderInline(item)}</Fragment>)}</blockquote>);
      continue;
    }
    if (/^\s*[-+*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-+*]\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*[-+*]\s+/, "")); index += 1; }
      blocks.push(<ul key={`ul-${index}`} className="list-disc space-y-1 ps-6">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) { items.push(lines[index].replace(/^\s*\d+\.\s+/, "")); index += 1; }
      blocks.push(<ol key={`ol-${index}`} className="list-decimal space-y-1 ps-6">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ol>);
      continue;
    }
    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^(#{1,3})\s+|^\s*```|^\s*(?:>|[-+*]\s+|\d+\.\s+)/.test(lines[index])) { paragraph.push(lines[index]); index += 1; }
    blocks.push(<p key={`p-${index}`} className="leading-7">{paragraph.map((item, itemIndex) => <Fragment key={itemIndex}>{itemIndex ? <br /> : null}{renderInline(item)}</Fragment>)}</p>);
  }

  if (!blocks.length) return <p className="text-sm text-muted-foreground">尚無可預覽的正文。</p>;
  return <div className="space-y-5 text-foreground">{blocks}</div>;
}

export function MarkdownEditor({ name, value, onChange, onFocus }: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [imageMenuOpen, setImageMenuOpen] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [imageFeedback, setImageFeedback] = useState("");

  function replaceSelection(prefix: string, suffix = "", placeholder = "文字") {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const nextValue = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
    onChange(nextValue);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  }

  function prefixLines(prefix: string, placeholder: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const replacement = selected.split("\n").map((line) => `${prefix}${line}`).join("\n");
    onChange(`${value.slice(0, start)}${replacement}${value.slice(end)}`);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start, start + replacement.length);
    });
  }

  function insertTemplate(template: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}${template}${value.slice(end)}`);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + template.length, start + template.length);
    });
  }

  function runAction(action: ToolbarAction) {
    if (action === "bold") return replaceSelection("**", "**", "加粗文字");
    if (action === "italic") return replaceSelection("*", "*", "斜體文字");
    if (action === "h2") return prefixLines("## ", "二級標題");
    if (action === "h3") return prefixLines("### ", "三級標題");
    if (action === "quote") return prefixLines("> ", "引用內容");
    if (action === "unordered") return prefixLines("- ", "列表項");
    if (action === "ordered") return prefixLines("1. ", "列表項");
    if (action === "code") return replaceSelection("\n```\n", "\n```\n", "代碼內容");
    if (action === "divider") return replaceSelection("\n\n---\n\n", "", "");
    if (action === "link") {
      const selected = textareaRef.current ? value.slice(textareaRef.current.selectionStart, textareaRef.current.selectionEnd) : "";
      const label = window.prompt("連結文字", selected || "連結文字");
      if (label === null) return;
      const url = window.prompt("URL（https:// 或站內路徑）", "https://");
      if (!url?.trim()) return;
      return insertTemplate(`[${label || "連結"}](${url.trim()})`);
    }
    setImageMenuOpen(true);
  }

  function insertImageUrl() {
    setImageMenuOpen(false);
    const imageUrl = window.prompt("圖片 URL", "https://");
    if (!imageUrl?.trim()) return;
    const url = safeUrl(imageUrl, true);
    if (!url) {
      setImageFeedback("图片 URL 无效，请使用 https://、http:// 或站内路径。");
      return;
    }
    const alt = (window.prompt("ALT 文本", "image")?.trim() || "image").replace(/[\[\]\r\n]/g, " ");
    insertTemplate(`![${alt}](${url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`);
    setImageFeedback("图片已插入正文。");
  }

  function insertMediaImage(image: { url: string; alt: string; title: string; displayName: string; fileName: string }) {
    const url = safeUrl(image.url, true);
    if (!url) return;
    const alt = (image.alt || image.title || image.displayName || image.fileName || "image").replace(/[\[\]\r\n]/g, " ").trim() || "image";
    const markdownUrl = url.replace(/\(/g, "%28").replace(/\)/g, "%29");
    insertTemplate(`![${alt}](${markdownUrl})`);
    setImageFeedback("媒体库图片已插入正文。");
    setMediaPickerOpen(false);
    setImageMenuOpen(false);
  }

  return <div className="overflow-hidden rounded-md border bg-background">
    <div className="flex flex-col gap-2 border-b bg-muted/30 p-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-1">
        {toolbarItems.map((item) => <button key={item.action} type="button" title={item.title} aria-label={item.title} onClick={() => runAction(item.action)} className="h-8 rounded border bg-background px-2 text-xs font-medium hover:bg-muted disabled:opacity-50" disabled={mode === "preview"}>{item.label}</button>)}
      </div>
      <div className="flex shrink-0 rounded-md border bg-background p-0.5">
        <button type="button" onClick={() => setMode("edit")} className={mode === "edit" ? "rounded px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground" : "rounded px-3 py-1.5 text-xs text-muted-foreground"}>編輯</button>
        <button type="button" onClick={() => setMode("preview")} className={mode === "preview" ? "rounded px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground" : "rounded px-3 py-1.5 text-xs text-muted-foreground"}>預覽</button>
      </div>
    </div>
    {imageMenuOpen && mode === "edit" ? <div className="flex flex-wrap items-center gap-2 border-b bg-muted/20 px-3 py-2 text-sm"><span className="text-muted-foreground">插入图片：</span><button type="button" onClick={insertImageUrl} className="rounded-md border bg-background px-3 py-1.5 hover:bg-muted">输入 URL</button><button type="button" onClick={() => setMediaPickerOpen(true)} className="rounded-md border bg-background px-3 py-1.5 hover:bg-muted">从媒体库选择</button><button type="button" onClick={() => setImageMenuOpen(false)} className="ms-auto px-2 py-1 text-muted-foreground hover:text-foreground">取消</button></div> : null}
    {imageFeedback ? <p className="border-b bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{imageFeedback}</p> : null}
    {mode === "edit" ? <textarea ref={textareaRef} name={name} value={value} onChange={(event) => onChange(event.target.value)} onFocus={onFocus} rows={18} className="min-h-[28rem] w-full resize-y border-0 bg-background px-3 py-3 font-mono text-sm leading-7 outline-none focus:ring-2 focus:ring-inset focus:ring-ring" /> : <div className="min-h-[28rem] px-5 py-5"><input type="hidden" name={name} value={value} /><MarkdownPreview content={value} /></div>}
    <BlogMediaPicker open={mediaPickerOpen} onClose={() => setMediaPickerOpen(false)} onSelect={insertMediaImage} />
  </div>;
}
