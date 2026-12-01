"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** The only client code on template pages besides the navbar. */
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
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <button type="button" className="btn btn-secondary btn-sm no-print" onClick={handleCopy}>
        {status === "copied" ? <Check size={15} /> : <Copy size={15} />}
        {status === "copied" ? copiedLabel : label}
      </button>
      {status === "failed" && (
        <span role="alert" className="no-print" style={{ fontSize: "0.85rem", color: "var(--rust)" }}>
          {failedLabel}
        </span>
      )}
    </span>
  );
}
