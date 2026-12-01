import { NextResponse } from "next/server";
import { detectBreedWithLLM } from "@/lib/ai-provider";
import { BREED_OPTIONS } from "@/lib/breeds";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const imageDataUrl =
      typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!imageDataUrl) {
      return NextResponse.json({ providerUsed: "demo", petFound: false });
    }
    const result = await detectBreedWithLLM(
      imageDataUrl,
      BREED_OPTIONS.map((b) => b.id)
    );
    return NextResponse.json(result);
  } catch (error) {
    console.error("detect-breed error:", error);
    return NextResponse.json({ providerUsed: "demo", petFound: false });
  }
}
