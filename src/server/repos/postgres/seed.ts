// Writes the demo salon and its sample cards as shared rows (sandbox_id is null). Idempotent: run
// by `npm run db:seed`, the production migration workflow and the database tests. It never
// touches sandboxed rows, and it is the only code that writes shared rows.
// No server-only import: scripts and tests call it outside Next.
import type { Sql } from "postgres";
import type { IntakeRecord, SalonConfig } from "@/lib/types";
import { DEMO_SALON, DEMO_SALON_ID, DEMO_SEED_INTAKES } from "@/server/demo/seed-data";
import { INTAKE_DATA_COLUMNS, intakeToRow, SALON_DATA_COLUMNS, salonToRow } from "./mapping";

export interface SeedOptions {
  salonId?: string;
  salon?: SalonConfig;
  intakes?: IntakeRecord[];
}

export async function seedDemo(sql: Sql, opts: SeedOptions = {}): Promise<{ salon: 1; intakes: number }> {
  const salonId = opts.salonId ?? DEMO_SALON_ID;
  const salon = opts.salon ?? DEMO_SALON;
  const intakes = opts.intakes ?? DEMO_SEED_INTAKES;

  await sql.begin(async (tx) => {
    const salonRow = salonToRow(salon);
    await tx`
      insert into app.salons ${tx({ id: salonId, ...salonRow, is_demo: true })}
      on conflict (id) do update
      set ${tx(salonRow, SALON_DATA_COLUMNS)}, is_demo = true, updated_at = now()
    `;

    for (const intake of intakes) {
      const dataRow = intakeToRow(intake);
      await tx`
        insert into app.intakes ${tx({ ...dataRow, salon_id: salonId, sandbox_id: null, source: "seed" })}
        on conflict (salon_id, public_id) where sandbox_id is null do update
        set ${tx(dataRow, INTAKE_DATA_COLUMNS)}, source = 'seed', updated_at = now()
      `;
    }

    const ids = intakes.map((intake) => intake.id);
    await tx`
      delete from app.intakes
      where salon_id = ${salonId} and sandbox_id is null and source = 'seed'
        and public_id <> all(${ids}::text[])
    `;
  });

  return { salon: 1, intakes: intakes.length };
}
