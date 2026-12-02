import { Check } from "lucide-react";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { MARKETING } from "@/content/marketing";

/**
 * Home hero visual: a preview of the groomer's prep card (values from seed card cs-102), the
 * product's own element instead of a stock photo frame.
 */
export function PrepCardPreview({ locale }: { locale: Locale }) {
  const c = UI[locale].home.prepCard;
  return (
    <div className="panel panel-floating prep-card">
      <img
        src="/images/marketing/mochi-1280.webp"
        srcSet="/images/marketing/mochi-640.webp 640w, /images/marketing/mochi-1280.webp 1200w"
        sizes="(max-width: 900px) 100vw, 560px"
        width={1200}
        height={896}
        alt={MARKETING[locale].heroAlt}
        fetchPriority="high"
        decoding="async"
      />
      <div className="prep-card-body">
        <div className="prep-card-head">
          <div>
            <p className="prep-card-name">{c.name}</p>
            <p className="case-breed">{c.breed}</p>
          </div>
          <span className="badge badge-sage">{c.badge}</span>
        </div>
        <dl className="estimate">
          <div>
            <dt>{c.priceLabel}</dt>
            <dd className="num">{c.price}</dd>
          </div>
          <div>
            <dt>{c.timeLabel}</dt>
            <dd className="num">{c.time}</dd>
          </div>
        </dl>
        <ul className="check-list">
          {c.facts.map((fact) => (
            <li key={fact}>
              <Check size={16} aria-hidden="true" />
              <span>{fact}</span>
            </li>
          ))}
        </ul>
        <p className="prep-card-foot">{c.salon}</p>
      </div>
    </div>
  );
}
