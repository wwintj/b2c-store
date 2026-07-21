"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

export function CopyMediaSnippetButton({
  text,
  label,
  size = "sm",
  className
}: {
  text: string;
  label: string;
  size?: ButtonProps["size"];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      className={className}
      onClick={handleCopy}
    >
      {copied ? "已复制" : label}
    </Button>
  );
}
