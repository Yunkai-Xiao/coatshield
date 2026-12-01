import { verifyVaccineReceipt } from "@/lib/ai-provider";
import { BODY_LIMITS, VerifyVaccineRequestSchema } from "@/shared/schemas";
import { errorResponse, jsonNoStore, parseBody, readJsonBody } from "@/server/http";

export async function POST(request: Request) {
  try {
    const input = parseBody(
      VerifyVaccineRequestSchema,
      await readJsonBody(request, BODY_LIMITS.verifyVaccine)
    );
    const vaccine = await verifyVaccineReceipt(input.imageDataUrl);
    return jsonNoStore({ vaccine });
  } catch (error) {
    return errorResponse(error, "verify-vaccine error:");
  }
}
