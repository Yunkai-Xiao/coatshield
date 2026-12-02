"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** The only client code on template pages besides the header. */
export function CopyButton({
  text,
  label,
  copiedLabel,
  failedLabel,
}: {
  text: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      // Clipboard blocked (insecure context or permission): the text stays selectable on the page.
      setStatus("failed");
    }
  };

  return (
    <span className="copy-control no-print">
      <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
        {status === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {status === "copied" ? copiedLabel : label}
      </button>
      {status === "failed" && (
        <span role="alert" className="copy-error">
          {failedLabel}
        </span>
      )}
    </span>
  );
}
