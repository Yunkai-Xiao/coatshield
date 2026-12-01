import { NextResponse } from "next/server";
import { analyzeCoatPhoto } from "@/lib/ai-provider";
import { getSalonConfig } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const salon = getSalonConfig();
    const assessment = await analyzeCoatPhoto({
      breed: String(body.breed || ""),
      weightLbs: Number(body.weightLbs || 20),
      ageYears: Number(body.ageYears || 3),
      weeksSinceLastGroom: Number(body.weeksSinceLastGroom || 6),
      brushFrequency:
        body.brushFrequency === "daily" ||
        body.brushFrequency === "weekly" ||
        body.brushFrequency === "rarely"
          ? body.brushFrequency
          : "weekly",
      imageDataUrl: typeof body.imageDataUrl === "string" ? body.imageDataUrl : undefined,
      dematRatePer15Min: salon.dematRatePer15Min,
    });
    return NextResponse.json({ assessment });
  } catch (error) {
    console.error("analyze-coat error:", error);
    return NextResponse.json(
      { error: "Failed to analyze coat photo" },
      { status: 500 }
    );
  }
}
