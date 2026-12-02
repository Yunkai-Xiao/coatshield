import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/seo/site";

// One site-wide social preview image. Latin text only: the default font has no CJK glyphs
// (per-locale images with bundled CJK fonts are Phase 1b).
export const alt = `${SITE_NAME} — pre-groom intake and matting waivers for pet grooming salons`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Colours copied from the custom properties in src/app/globals.css.
const PAPER = "#faf8f4";
const INK = "#1c1b19";
const INK_SECONDARY = "#59554e";
const ACCENT = "#a65836";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px 96px",
          background: PAPER,
          color: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 20,
              background: INK,
              color: PAPER,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 52,
              fontWeight: 700,
            }}
          >
            G
          </div>
          <div style={{ fontSize: 64, fontWeight: 700 }}>{SITE_NAME}</div>
        </div>
        <div style={{ marginTop: 48, fontSize: 46, lineHeight: 1.25, maxWidth: 980 }}>
          Pre-groom intake &amp; matting waivers for pet grooming salons
        </div>
        <div style={{ marginTop: 36, fontSize: 30, color: INK_SECONDARY, display: "flex", gap: 16 }}>
          <span style={{ color: ACCENT }}>●</span>
          English · Chinese · Japanese · Korean
        </div>
      </div>
    ),
    size
  );
}
