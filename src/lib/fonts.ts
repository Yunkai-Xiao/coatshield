import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";

// Shared by both root layouts ((default) and [lang]).
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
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
