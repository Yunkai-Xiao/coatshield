import { NextResponse } from "next/server";
import { addIntake, listIntakes } from "@/lib/store";
import { translateCustomNotes } from "@/lib/ai-provider";
import { IntakeRecord, Locale } from "@/lib/types";

export async function GET() {
  try {
    const intakes = listIntakes();
    return NextResponse.json({ intakes });
  } catch (error) {
    console.error("GET intakes error:", error);
    return NextResponse.json({ error: "Failed to fetch intakes" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const clientLocale: Locale =
      body.clientLocale === "zh" ||
      body.clientLocale === "ja" ||
      body.clientLocale === "ko"
        ? body.clientLocale
        : "en";

    const translatedNotes = await translateCustomNotes(
      String(body.styleSpec?.customNotes || ""),
      clientLocale
    );

    const record: IntakeRecord = {
      id: `cs-${Date.now().toString(36)}`,
      salonSlug: String(body.salonSlug || "kumo-atelier"),
      createdAt: new Date().toISOString(),
      status:
        body.temperament?.isSenior || body.temperament?.isAnxious
          ? "quiet_slot"
          : body.assessment?.mattingRisk === "high"
            ? "call_needed"
            : "pending",
      clientLocale,
      ownerName: String(body.ownerName || "Pet Parent"),
      ownerPhone: String(body.ownerPhone || ""),
      ownerEmail: String(body.ownerEmail || ""),
      preferredDate: String(body.preferredDate || "Next Available"),
      petName: String(body.petName || "Companion"),
      petBreed: String(body.petBreed || "Mixed Breed"),
      petWeightLbs: Number(body.petWeightLbs || 20),
      petAgeYears: Number(body.petAgeYears || 3),
      weeksSinceLastGroom: Number(body.weeksSinceLastGroom || 6),
      brushFrequency: body.brushFrequency || "weekly",
      coatPhotoUrl: String(body.coatPhotoUrl || "/images/mochi.jpg"),
      assessment: body.assessment,
      temperament: body.temperament,
      styleSpec: {
        ...body.styleSpec,
        translatedNotes,
      },
      vaccine: body.vaccine,
      waiver: {
        ...body.waiver,
        signedAt: new Date().toISOString(),
      },
    };

    const saved = addIntake(record);
    return NextResponse.json({ intake: saved }, { status: 201 });
  } catch (error) {
    console.error("POST intakes error:", error);
    return NextResponse.json(
      { error: "Failed to create intake prep card" },
      { status: 500 }
    );
  }
}
