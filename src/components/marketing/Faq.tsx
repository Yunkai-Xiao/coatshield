import type { QA } from "@/content/marketing";

/** Visible FAQ; the same items feed the FAQPage JSON-LD, so the two never differ. */
export function Faq({ heading, items }: { heading: string; items: QA[] }) {
  return (
    <section className="section-band">
      <div className="container" style={{ maxWidth: 820 }}>
        <h2 className="section-title">{heading}</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 18 }}>
          {items.map((item) => (
            <div key={item.q}>
              <h3 className="card-title">{item.q}</h3>
              <p style={{ color: "var(--ink-secondary)", marginTop: 6, lineHeight: 1.65 }}>{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
