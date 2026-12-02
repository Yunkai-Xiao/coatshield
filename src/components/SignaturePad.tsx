"use client";

import React, { useEffect, useRef, useState } from "react";
import { PenTool, Type, CheckCircle2 } from "lucide-react";
import { Locale } from "@/lib/types";

interface SignaturePadProps {
  onChange: (dataUrl: string) => void;
  clearLabel: string;
  hintLabel: string;
  defaultTypedName?: string;
  locale?: Locale;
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

export function SignaturePad({
  onChange,
  clearLabel,
  hintLabel,
  defaultTypedName = "",
  locale = "en",
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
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
    if (!hasStroke) setHasStroke(true);
  };

  const handlePointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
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
      setHasStroke(false);
      onChange("");
    } else {
      setTypedSig("");
      onChange("");
    }
  };

  const switchMode = (nextMode: "draw" | "type") => {
    setMode(nextMode);
    if (nextMode === "type") {
      const initial = typedSig || defaultTypedName;
      setTypedSig(initial);
      onChange(renderTypedSignatureToDataUrl(initial));
    } else {
      setHasStroke(false);
      onChange("");
    }
  };

  const isSigned = mode === "draw" ? hasStroke : typedSig.trim().length > 0;

  const drawLabel =
    locale === "zh"
      ? "手写签名"
      : locale === "ja"
        ? "手書きサイン"
        : locale === "ko"
          ? "직접 서명"
          : "Draw Signature";

  const typeLabel =
    locale === "zh"
      ? "输入姓名生成电子签"
      : locale === "ja"
        ? "名前入力で電子署名"
        : locale === "ko"
          ? "이름 입력 전자서명"
          : "Type to Sign";

  return (
    <div
      style={{
        border: "1px solid var(--border-strong)",
        borderRadius: 14,
        padding: 16,
        background: "var(--bg-surface)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{hintLabel}</span>
          {isSigned && (
            <span id="signature-signed-badge" className="badge badge-sage" style={{ fontSize: "0.72rem" }}>
              <CheckCircle2 size={12} />
              {locale === "zh" ? "已签字" : "Signed"}
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === "draw" ? "btn-primary" : "btn-secondary"}`}
            style={{ padding: "5px 12px", fontSize: "0.76rem" }}
            onClick={() => switchMode("draw")}
          >
            <PenTool size={13} />
            {drawLabel}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === "type" ? "btn-primary" : "btn-secondary"}`}
            style={{ padding: "5px 12px", fontSize: "0.76rem" }}
            onClick={() => switchMode("type")}
          >
            <Type size={13} />
            {typeLabel}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleClear}
            id="clear-signature-btn"
            style={{ fontSize: "0.76rem" }}
          >
            {clearLabel}
          </button>
        </div>
      </div>

      {mode === "draw" ? (
        <div className="sig-wrap" style={{ position: "relative" }}>
          <canvas
            ref={canvasRef}
            className="sig-canvas"
            id="waiver-signature-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />
          {!hasStroke && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--ink-muted)",
                fontSize: "0.84rem",
              }}
            >
              {locale === "zh"
                ? "× 请在此处用手指或鼠标手写签名"
                : locale === "ja"
                  ? "× ここに指またはマウスでご署名ください"
                  : locale === "ko"
                    ? "× 이곳에 손가락이나 마우스로 서명해 주세요"
                    : "× Sign here with finger or mouse"}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input
            type="text"
            className="input"
            placeholder={
              locale === "zh"
                ? "输入您的全名（如：Alex Chen）"
                : "Type your full legal name (e.g. Alex Chen)"
            }
            value={typedSig}
            onChange={(e) => {
              const val = e.target.value;
              setTypedSig(val);
              onChange(renderTypedSignatureToDataUrl(val));
            }}
          />
          <div
            style={{
              height: 84,
              borderRadius: 10,
              border: "1px dashed var(--border-strong)",
              background: "#ffffff",
              display: "flex",
              alignItems: "center",
              padding: "0 20px",
              fontFamily: "Georgia, 'Times New Roman', cursive, serif",
              fontStyle: "italic",
              fontSize: "1.75rem",
              color: typedSig.trim() ? "#1c1b19" : "var(--ink-muted)",
            }}
          >
            {typedSig.trim() || "Signature preview"}
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: 8,
          fontSize: "0.74rem",
          color: "var(--ink-muted)",
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <span>
          {locale === "zh"
            ? "电子签名受法律认可，提交后将自动附上时间戳并与本协议绑定保存。"
            : "Legally binding electronic signature — automatically timestamped and attached to your salon Prep Card."}
        </span>
      </div>
    </div>
  );
}
