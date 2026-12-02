import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";

// Shared by both root layouts ((default) and [lang]).
// The display face is used for h1/h2 and the brand only, all at 600 (docs/design/design-system.md).
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-cormorant",
  display: "swap",
});

export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const fontClassName = `${cormorant.variable} ${jakarta.variable}`;
