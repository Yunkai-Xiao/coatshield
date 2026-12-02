import type { QA } from "@/content/marketing";

/**
 * Visible FAQ; the same items feed the FAQPage JSON-LD, so the two never differ. Every answer stays
 * in the HTML (closed `<details>`). No own section or container: the caller provides them.
 * `split`: heading left 4/12, list right 8/12 at >=900px; `stack`: heading above the list.
 */
export function Faq({
  heading,
  items,
  layout,
  headingClassName = "section-title",
}: {
  heading: string;
  items: QA[];
  layout: "split" | "stack";
  headingClassName?: string;
}) {
  return (
    <div className={layout === "split" ? "split-12" : "stack-4"}>
      <h2 className={headingClassName}>{heading}</h2>
      <div className="faq">
        {items.map((item) => (
          <details key={item.q} className="faq-item">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
