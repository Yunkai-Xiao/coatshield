import { NextResponse } from "next/server";
import { getSalonConfig, updateSalonConfig } from "@/lib/store";
import { getActiveProvider } from "@/lib/ai-provider";

export async function GET() {
  try {
    const salon = getSalonConfig();
    const activeProvider = getActiveProvider();
    return NextResponse.json({ salon, activeProvider });
  } catch (error) {
    console.error("GET salon error:", error);
    return NextResponse.json({ error: "Failed to load salon config" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const salon = updateSalonConfig(body);
    return NextResponse.json({ salon, activeProvider: getActiveProvider() });
  } catch (error) {
    console.error("PUT salon error:", error);
    return NextResponse.json({ error: "Failed to update salon config" }, { status: 500 });
  }
}
