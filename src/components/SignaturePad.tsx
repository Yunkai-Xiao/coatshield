"use client";

import React, { useEffect, useRef, useState } from "react";
import { PenTool, Type, CheckCircle2 } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";

/**
 * What the pad holds. A typed signature is the signer's name itself (the owner-name field), so it
 * carries no image and can never show a different name from the one recorded (A2).
 */
export type IntakeSignature = { method: "drawn"; dataUrl: string } | { method: "typed" };

interface SignaturePadProps {
  /** The one signer name (the intake's owner-name field). Type mode shows exactly this. */
  signerName: string;
  /** While the form is being sent: no drawing, no mode switch, no clearing. */
  disabled?: boolean;
  onChange: (signature: IntakeSignature | null) => void;
}

/** Draw or type a signature. Labels follow the page language (`intake.sig*`). */
export function SignaturePad({ signerName, disabled = false, onChange }: SignaturePadProps) {
  const { t } = useLocale();
  const s = t.intake;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  // Whether the canvas holds a drawn mark: a tap without movement is not a signature.
  const stroked = useRef(false);
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [hasStroke, setHasStroke] = useState(false);
  const typedName = signerName.trim();

  useEffect(() => {
    if (mode !== "draw") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, rect.width) * dpr;
    canvas.height = Math.max(130, rect.height) * dpr;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1c1b19";
    }
  }, [mode]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawing.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    stroked.current = true;
    if (!hasStroke) setHasStroke(true);
  };

  const handlePointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && stroked.current) {
      onChange({ method: "drawn", dataUrl: canvas.toDataURL("image/png") });
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    stroked.current = false;
    setHasStroke(false);
  };

  // Clear empties the pad: in Type mode it goes back to Draw, unsigned.
  const handleClear = () => {
    if (mode === "draw") clearCanvas();
    else setMode("draw");
    onChange(null);
  };

  const switchMode = (nextMode: "draw" | "type") => {
    if (nextMode === mode) return;
    setMode(nextMode);
    stroked.current = false;
    setHasStroke(false);
    onChange(nextMode === "type" ? { method: "typed" } : null);
  };

  const isSigned = mode === "draw" ? hasStroke : typedName.length > 0;

  return (
    <div className="stack-3">
      <div className="sig-toolbar">
        <span className="sig-label" id="signature-label">
          {s.signBelow}
          {isSigned && (
            <span id="signature-signed-badge" className="badge badge-sage">
              <CheckCircle2 size={12} aria-hidden="true" />
              {s.sigSigned}
            </span>
          )}
        </span>

        <div className="cluster-tight">
          <div className="segmented" role="group" aria-label={s.sigMethod}>
            <button
              type="button"
              id="signature-mode-draw"
              aria-pressed={mode === "draw"}
              disabled={disabled}
              onClick={() => switchMode("draw")}
            >
              <PenTool size={13} aria-hidden="true" /> {s.sigDraw}
            </button>
            <button
              type="button"
              id="signature-mode-type"
              aria-pressed={mode === "type"}
              disabled={disabled}
              onClick={() => switchMode("type")}
            >
              <Type size={13} aria-hidden="true" /> {s.sigType}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={handleClear}
            id="clear-signature-btn"
            disabled={disabled}
          >
            {s.clearSig}
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="sig-wrap">
          <canvas
            ref={canvasRef}
            className="sig-canvas"
            id="waiver-signature-canvas"
            aria-labelledby="signature-label"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />
          {!hasStroke && <div className="sig-placeholder">{s.sigPlaceholder}</div>}
        </div>
      ) : (
        <div className="stack-2">
          <div id="signature-typed-preview" className={`sig-typed${typedName ? "" : " is-empty"}`}>
            {typedName || s.sigTypedEmpty}
          </div>
          <p className="field-help">{s.sigTypedHelp}</p>
        </div>
      )}

      <p className="field-help">{s.sigLegal}</p>
    </div>
  );
}
