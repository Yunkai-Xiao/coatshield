import Link from "next/link";
import { ArrowRight, ShieldCheck, Languages, FileCheck2, Sparkles } from "lucide-react";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import { faqLd, JsonLd, organizationLd, softwareLd, websiteLd } from "@/lib/seo/jsonld";
import { Faq } from "./Faq";

const HERO_CAPTION: Record<Locale, string> = {
  en: "Mochi · Toy Poodle (8 lbs)",
  zh: "Mochi · 玩具贵宾（8 磅）",
  ja: "Mochi・トイプードル（8ポンド）",
  ko: "Mochi · 토이 푸들 (8파운드)",
};

const SCENARIO_BREEDS: Record<Locale, [string, string, string]> = {
  en: ["Medium Goldendoodle · 38 lbs", "Toy Poodle · 8 lbs", "Senior Maltese · 12 yrs"],
  zh: ["中型金贵宾 · 38 磅", "玩具贵宾 · 8 磅", "老年马尔济斯 · 12 岁"],
  ja: ["ミディアム ゴールデンドゥードル・38ポンド", "トイプードル・8ポンド", "シニア マルチーズ・12歳"],
  ko: ["미디엄 골든두들 · 38파운드", "토이 푸들 · 8파운드", "노령 말티즈 · 12세"],
};

/** Server-rendered home page body, shared by / and /zh, /ja, /ko. */
export function HomeView({ locale }: { locale: Locale }) {
  const t = UI[locale];
  const m = MARKETING[locale];

  const scenarios = [
    {
      id: "cs-101",
      name: "Boba",
      breed: SCENARIO_BREEDS[locale][0],
      img: "/images/marketing/boba-640.webp",
      badgeClass: "badge-rust",
      badgeText: t.risk.high,
      langTag: "EN → JA / ZH",
      meta:
        locale === "zh"
          ? "10周未修剪 · 预留 +45 分钟开结 · 已签人道剃短协议"
          : locale === "ja"
            ? "10週経過・毛玉枠 +45分確保・同意書サイン済"
            : locale === "ko"
              ? "10주 경과 · 엉킴 +45분 확보 · 전자 동의서 완료"
              : "10 wks overdue · +45m demat buffer · Shave-down waiver signed",
    },
    {
      id: "cs-102",
      name: "Mochi",
      breed: SCENARIO_BREEDS[locale][1],
      img: "/images/marketing/mochi-640.webp",
      badgeClass: "badge-sage",
      badgeText: t.risk.low,
      langTag: "中文 → EN / JA",
      meta:
        locale === "zh"
          ? "每日梳毛 · 日式精修圆头泰迪 · 疫苗 OCR 已核验"
          : locale === "ja"
            ? "毎日ブラッシング済・日式テディカット・ワクチン確認済"
            : locale === "ko"
              ? "매일 빗질 · 재패니즈 테디 컷 · 접종표 확인 완료"
              : "Brushed daily · Japanese Master round trim · Vaccines verified",
    },
    {
      id: "cs-103",
      name: "Yuzu",
      breed: SCENARIO_BREEDS[locale][2],
      img: "/images/marketing/yuzu-640.webp",
      badgeClass: "badge-amber",
      badgeText:
        locale === "zh"
          ? "老年犬 · 安静一对一"
          : locale === "ja"
            ? "シニア犬・静か1対1枠"
            : locale === "ko"
              ? "노령견 · 1:1 조용한 타임"
              : "Senior · Quiet 1-on-1 Slot",
      langTag: "한국어 → EN / JA",
      meta:
        locale === "zh"
          ? "怕吹水机 · 老年舒适优先协议已签 · 狂犬疫苗临期提醒"
          : locale === "ja"
            ? "ドライヤー苦手・シニア安全同意済・狂犬病期限アラート"
            : locale === "ko"
              ? "드라이어 민감 · 노령견 동의 완료 · 광견병 만료 알림"
              : "Dryer-sensitive · Senior comfort waiver signed · Rabies expiry alert",
    },
  ];

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">{t.home.eyebrow}</p>
            <h1 className="display-title" style={{ marginTop: 14 }}>
              {t.home.headline}
            </h1>
            <p className="lead-copy" style={{ marginTop: 20, maxWidth: 580 }}>
              {t.home.subheadline}
            </p>
            <div className="hero-actions">
              <Link
                href="/intake/kumo-atelier"
                className="btn btn-accent"
                id="hero-cta-intake"
              >
                {t.home.ctaPrimary}
                <ArrowRight size={17} />
              </Link>
              <Link
                href="/dashboard"
                className="btn btn-secondary"
                id="hero-cta-dashboard"
              >
                {t.home.ctaSecondary}
              </Link>
              <Link
                href={localizedPath(locale, "/waiver-generator")}
                className="btn btn-ghost"
                id="hero-cta-waiver"
              >
                {t.home.ctaWaiver}
              </Link>
            </div>
            <p className="hero-trust">{t.home.trustLine}</p>
          </div>

          <div className="hero-visual-frame">
            <img
              src="/images/marketing/mochi-1280.webp"
              srcSet="/images/marketing/mochi-640.webp 640w, /images/marketing/mochi-1280.webp 1200w"
              sizes="(max-width: 900px) 100vw, 560px"
              width={1200}
              height={896}
              alt={m.heroAlt}
              fetchPriority="high"
              decoding="async"
            />
            <div className="hero-caption-strip">
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>
                  {HERO_CAPTION[locale]}
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                  Kumo Pet Atelier · Cambie Village, Vancouver
                </div>
              </div>
              <span className="badge badge-sage">
                <ShieldCheck size={14} />
                {t.risk.low}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div style={{ maxWidth: 640 }}>
            <h2 className="section-title">{t.home.howTitle}</h2>
            <p className="lead-copy" style={{ marginTop: 10 }}>
              {t.home.howSubtitle}
            </p>
          </div>
          <div className="steps-grid">
            {t.home.steps.map((step) => (
              <article key={step.num} className="surface-card step-card">
                <span className="step-num">{step.num}</span>
                <h3 className="card-title">{step.title}</h3>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.93rem" }}>
                  {step.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div className="two-col-grid">
            <article className="surface-card step-card">
              <h2 className="card-title">{m.whatIsTitle}</h2>
              {m.entityLong.map((para) => (
                <p key={para} style={{ color: "var(--ink-secondary)", fontSize: "0.93rem" }}>
                  {para}
                </p>
              ))}
            </article>
            <article className="surface-card step-card">
              <h2 className="card-title">{m.worksAlongside.title}</h2>
              <p style={{ color: "var(--ink-secondary)", fontSize: "0.93rem" }}>
                {m.worksAlongside.body}
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: 16,
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <h2 className="section-title">{t.home.scenariosTitle}</h2>
              <p className="lead-copy" style={{ marginTop: 10 }}>
                {t.home.scenariosSubtitle}
              </p>
            </div>
            <Link href="/dashboard" className="btn btn-secondary btn-sm">
              {t.home.ctaSecondary}
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="scenario-grid">
            {scenarios.map((s) => (
              <article key={s.id} className="surface-card scenario-card">
                <img
                  src={s.img}
                  alt={s.name}
                  className="scenario-card-img"
                  width={640}
                  height={478}
                  loading="lazy"
                  decoding="async"
                />
                <div className="scenario-card-body">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span className={`badge ${s.badgeClass}`}>{s.badgeText}</span>
                    <span className="badge badge-neutral">
                      <Languages size={13} />
                      {s.langTag}
                    </span>
                  </div>
                  <h3 className="card-title" style={{ marginTop: 4 }}>
                    {s.name}
                  </h3>
                  <div style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                    {s.breed}
                  </div>
                  <p
                    style={{
                      fontSize: "0.88rem",
                      color: "var(--ink-secondary)",
                      flex: 1,
                    }}
                  >
                    {s.meta}
                  </p>
                  <Link
                    href={`/dashboard?selected=${s.id}`}
                    className="btn btn-ghost btn-sm"
                    style={{ alignSelf: "flex-start", paddingLeft: 0 }}
                  >
                    {t.home.tryScenario}
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <h2 className="section-title">{m.templatesIndex.title}</h2>
          <ul style={{ marginTop: 14, paddingLeft: 20, lineHeight: 1.9 }}>
            {TEMPLATE_SLUGS.map((slug) => (
              <li key={slug}>
                <Link href={localizedPath(locale, `/templates/${slug}`)}>
                  {getTemplateCopy(locale, slug).title}
                </Link>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: 10 }}>
            <Link href={localizedPath(locale, "/templates")}>{m.templateUi.allTemplates}</Link>
          </p>
        </div>
      </section>

      <Faq heading={m.templateUi.faqHeading} items={m.homeFaq} />

      <section className="section-band">
        <div className="container">
          <div
            className="surface-muted"
            style={{
              padding: "28px 32px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 20,
            }}
          >
            <div style={{ maxWidth: 680 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontWeight: 600,
                  fontSize: "0.95rem",
                }}
              >
                <Sparkles size={16} color="var(--accent)" />
                {t.home.apiNoteTitle}
              </div>
              <p
                style={{
                  marginTop: 6,
                  fontSize: "0.9rem",
                  color: "var(--ink-secondary)",
                }}
              >
                {t.home.apiNoteBody}
              </p>
            </div>
            <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-primary btn-sm">
              <FileCheck2 size={15} />
              {t.home.ctaWaiver}
            </Link>
          </div>
        </div>
      </section>

      <JsonLd data={organizationLd()} />
      <JsonLd data={websiteLd(locale)} />
      <JsonLd data={softwareLd(locale)} />
      <JsonLd data={faqLd(m.homeFaq)} />
    </>
  );
}
