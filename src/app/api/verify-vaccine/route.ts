import { NextResponse } from "next/server";
import { verifyVaccineReceipt } from "@/lib/ai-provider";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const vaccine = await verifyVaccineReceipt(
      typeof body.imageDataUrl === "string" ? body.imageDataUrl : undefined
    );
    return NextResponse.json({ vaccine });
  } catch (error) {
    console.error("verify-vaccine error:", error);
    return NextResponse.json(
      { error: "Failed to verify vaccination receipt" },
      { status: 500 }
    );
  }
}
