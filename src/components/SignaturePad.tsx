"use client";

import React, { useEffect, useRef, useState } from "react";
import { PenTool, Type, CheckCircle2 } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";

interface SignaturePadProps {
  onChange: (dataUrl: string) => void;
  defaultTypedName?: string;
}

function renderTypedSignatureToDataUrl(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed || typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#e5dfd5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 138);
  ctx.lineTo(604, 138);
  ctx.stroke();

  ctx.save();
  ctx.translate(48, 114);
  ctx.rotate(-0.025);
  ctx.fillStyle = "#1c1b19";
  ctx.font = "italic 52px Georgia, 'Times New Roman', cursive, serif";
  ctx.fillText(trimmed, 0, 0, 540);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

/** Draw or type a signature. Labels follow the page language (`intake.sig*`). */
export function SignaturePad({ onChange, defaultTypedName = "" }: SignaturePadProps) {
  const { t } = useLocale();
  const s = t.intake;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  // Whether the canvas holds a drawn mark: a tap without movement is not a signature.
  const stroked = useRef(false);
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [hasStroke, setHasStroke] = useState(false);
  const [typedSig, setTypedSig] = useState("");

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
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const handleClear = () => {
    if (mode === "draw") {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      stroked.current = false;
      setHasStroke(false);
      onChange("");
    } else {
      setTypedSig("");
      onChange("");
    }
  };

  const switchMode = (nextMode: "draw" | "type") => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === "type") {
      const initial = typedSig || defaultTypedName;
      setTypedSig(initial);
      onChange(renderTypedSignatureToDataUrl(initial));
    } else {
      stroked.current = false;
      setHasStroke(false);
      onChange("");
    }
  };

  const isSigned = mode === "draw" ? hasStroke : typedSig.trim().length > 0;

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
            <button type="button" aria-pressed={mode === "draw"} onClick={() => switchMode("draw")}>
              <PenTool size={13} aria-hidden="true" /> {s.sigDraw}
            </button>
            <button type="button" aria-pressed={mode === "type"} onClick={() => switchMode("type")}>
              <Type size={13} aria-hidden="true" /> {s.sigType}
            </button>
          </div>
          <button type="button" className="btn btn-quiet btn-sm" onClick={handleClear} id="clear-signature-btn">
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
          <div className="field">
            <label htmlFor="signature-typed-name">{s.sigTypeLabel}</label>
            <input
              id="signature-typed-name"
              type="text"
              className="input"
              autoComplete="name"
              placeholder={s.ownerNamePlaceholder}
              value={typedSig}
              onChange={(e) => {
                const val = e.target.value;
                setTypedSig(val);
                onChange(renderTypedSignatureToDataUrl(val));
              }}
            />
          </div>
          <div className={`sig-typed${typedSig.trim() ? "" : " is-empty"}`} aria-hidden="true">
            {typedSig.trim() || s.sigPreview}
          </div>
        </div>
      )}

      <p className="field-help">{s.sigLegal}</p>
    </div>
  );
}
