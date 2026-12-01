import { NextResponse } from "next/server";
import { deleteIntake, updateIntake } from "@/lib/store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = updateIntake(id, {
      status: body.status,
      internalGroomerNote: body.internalGroomerNote,
    });
    if (!updated) {
      return NextResponse.json({ error: "Intake not found" }, { status: 404 });
    }
    return NextResponse.json({ intake: updated });
  } catch (error) {
    console.error("PATCH intake error:", error);
    return NextResponse.json({ error: "Failed to update intake" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const removed = deleteIntake(id);
    if (!removed) {
      return NextResponse.json({ error: "Intake not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE intake error:", error);
    return NextResponse.json({ error: "Failed to delete intake" }, { status: 500 });
  }
}
