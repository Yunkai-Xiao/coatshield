"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  PhoneCall,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { apiPaths } from "@/shared/api/paths";
import type { IntakeDTO } from "@/shared/api/dto";
import { isPastDate, seniorClauseApplies, vaccineStatusOn, type VaccineStatus } from "@/shared/intake-rules";
import { fmt, LOCALE_FULL_NAMES, LOCALE_LABELS, STYLE_PRESET_LABELS, UI } from "@/lib/i18n";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";
import { BREED_OPTIONS } from "@/lib/breeds";
import { absoluteUrl } from "@/lib/seo/site";
import { HTML_LANG } from "@/lib/seo/locales";
import { IntakeStatus, Locale, MattingRisk, SalonConfig } from "@/lib/types";

/** A card as the API sends it: the stored record plus the agreement check (A2). */
type IntakeRecord = IntakeDTO;

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];
type Filter = "all" | "high_mat" | "quiet" | "pending";

const RISK_BADGE: Record<MattingRisk, string> = {
  high: "badge-rust",
  moderate: "badge-amber",
  low: "badge-sage",
};

function endPrintIsolation() {
  document.documentElement.classList.remove("print-isolate");
}

/** The vaccine record's status today (F1): a card verified last month can be expired now. */
function vaxStatusToday(vaccine: IntakeRecord["vaccine"]): VaccineStatus {
  return vaccine.status === "missing" ? "missing" : vaccineStatusOn(vaccine, new Date());
}

/** A vaccine expiry date; a date that has passed says so in words, not only in colour. */
function VaccineDate({ date, expiredLabel }: { date: string; expiredLabel: string }) {
  const expired = isPastDate(date, new Date());
  return <dd className={`num${expired ? " is-expired" : ""}`}>{expired ? fmt(expiredLabel, { date }) : date}</dd>;
}

function needsQuietSlot(item: IntakeRecord): boolean {
  return item.temperament.isSenior || item.temperament.isAnxious || item.temperament.reactiveToDogs;
}

function DashboardContent() {
  const searchParams = useSearchParams();
  const initialSelected = searchParams.get("selected");
  const { locale, t } = useLocale();
  const d = t.dashboard;

  const [tab, setTab] = useState<"queue" | "settings">("queue");
  const [filter, setFilter] = useState<Filter>("all");
  const [intakes, setIntakes] = useState<IntakeRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected);
  const [cardLangState, setCardLangState] = useState<{ base: Locale; lang: Locale }>({
    base: locale,
    lang: locale,
  });
  const cardLang = cardLangState.base === locale ? cardLangState.lang : locale;
  const setCardLang = (next: Locale) => setCardLangState({ base: locale, lang: next });
  const [salon, setSalon] = useState<SalonConfig | null>(null);
  // Settings form edits a draft; `salon` stays the server-confirmed policy used everywhere else.
  const [salonDraft, setSalonDraft] = useState<SalonConfig | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [savingSalon, setSavingSalon] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [showSignedWaiverDoc, setShowSignedWaiverDoc] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
  // A failed load (e.g. 503 while the database is down) is not an empty queue: it shows an error
  // with a retry, and no counts.
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const loaded = loadState === "ready";

  useEffect(() => {
    let cancelled = false;
    const getJson = async (url: string) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error("load failed");
      return r.json();
    };
    Promise.all([getJson(apiPaths.intakes), getJson(apiPaths.salon)])
      .then(([intakeData, salonData]) => {
        if (!Array.isArray(intakeData?.intakes) || !salonData?.salon) {
          throw new Error("load failed");
        }
        if (cancelled) return;
        setIntakes(intakeData.intakes);
        setSelectedId((prev) => {
          if (prev && intakeData.intakes.some((x: IntakeRecord) => x.id === prev)) {
            return prev;
          }
          return intakeData.intakes[0]?.id || null;
        });
        setSalon(salonData.salon);
        setSalonDraft(salonData.salon);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const retryLoad = () => {
    setLoadState("loading");
    setLoadAttempt((n) => n + 1);
  };
  /** A count, or a dash while the queue has not loaded. */
  const shown = (n: number) => (loaded ? n : "—");

  const intakeShareUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return absoluteUrl(`/intake/${salon?.slug || "kumo-atelier"}`);
    }
    return `${window.location.origin}/intake/${salon?.slug || "kumo-atelier"}`;
  }, [salon?.slug]);

  useEffect(() => {
    QRCode.toDataURL(intakeShareUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#1c1b19", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [intakeShareUrl]);

  const filteredIntakes = useMemo(() => {
    return intakes.filter((item) => {
      if (filter === "high_mat") {
        return item.assessment.mattingRisk === "high" || item.assessment.mattingRisk === "moderate";
      }
      // Pets that need a quiet slot, and pets already given one.
      if (filter === "quiet") return needsQuietSlot(item) || item.status === "quiet_slot";
      if (filter === "pending") {
        return item.status === "pending" || item.status === "call_needed";
      }
      return true;
    });
  }, [intakes, filter]);

  // Selection follows the filter: the detail panel only ever shows a card that is in the list.
  const selectedCard = useMemo(
    () => filteredIntakes.find((i) => i.id === selectedId) ?? filteredIntakes[0] ?? null,
    [selectedId, filteredIntakes]
  );

  const selectCard = (id: string) => {
    setSelectedId(id);
    // One column below 900px: bring the detail panel (under the queue) into view.
    if (window.matchMedia("(max-width: 899px)").matches) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById("prep-card-detail")
        ?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
    }
  };

  const updateStatus = async (id: string, status: IntakeStatus) => {
    setRequestFailed(false);
    try {
      const res = await fetch(apiPaths.intake(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestFailed(true);
      } else if (data.intake) {
        setIntakes((prev) => prev.map((x) => (x.id === id ? data.intake : x)));
      }
    } catch {
      setRequestFailed(true);
    }
  };

  const handleSaveSalon = async () => {
    if (!salonDraft) return;
    setSavingSalon(true);
    setRequestFailed(false);
    try {
      // Only the policy fields; the server ignores everything else on SalonConfig.
      const res = await fetch(apiPaths.salon, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: salonDraft.name,
          city: salonDraft.city,
          dematRatePer15Min: salonDraft.dematRatePer15Min,
          cancellationHours: salonDraft.cancellationHours,
          noShowFeePercent: salonDraft.noShowFeePercent,
          seniorSurcharge: salonDraft.seniorSurcharge,
          threeStrikeMattingRule: salonDraft.threeStrikeMattingRule,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestFailed(true);
      } else if (data.salon) {
        setSalon(data.salon);
        setSalonDraft(data.salon);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2200);
      }
    } catch {
      setRequestFailed(true);
    } finally {
      setSavingSalon(false);
    }
  };

  const handleCopyShareLink = async () => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(intakeShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  };

  const statusLabel = (s: IntakeStatus) => {
    if (s === "approved") return { text: d.statusApproved, cls: "badge-sage" };
    if (s === "quiet_slot") return { text: d.statusQuiet, cls: "badge-amber" };
    if (s === "call_needed") return { text: d.statusCall, cls: "badge-rust" };
    return { text: d.statusPending, cls: "badge-neutral" };
  };

  const highMatCount = intakes.filter((i) => i.assessment.mattingRisk === "high").length;
  const quietCount = intakes.filter(needsQuietSlot).length;
  const verifiedVaxCount = intakes.filter((i) => vaxStatusToday(i.vaccine) === "verified").length;

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: d.filterAll },
    { key: "high_mat", label: d.filterHighMat },
    { key: "quiet", label: d.filterQuiet },
    { key: "pending", label: d.filterPending },
  ];

  const salonName = salon?.name || "Kumo Pet Atelier";

  return (
    <section className="dash-shell">
      <div className="container stack-6">
        <DemoBanner />
        {requestFailed && (
          <p className="notice notice-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{t.demo.requestError}</span>
          </p>
        )}
        {loadState === "error" && (
          <div id="dash-load-error" className="notice notice-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <div className="cluster grow">
              <span>{t.demo.loadError}</span>
              <button type="button" id="dash-retry-btn" className="btn btn-secondary btn-sm" onClick={retryLoad}>
                {t.demo.retry}
              </button>
            </div>
          </div>
        )}

        <div className="split split-end">
          <div className="stack-1">
            <h1 className="page-title">{d.title}</h1>
            <p className="text-sm text-muted">{salonName}</p>
          </div>
          <div className="tabs" role="tablist" aria-label={d.title}>
            <button
              type="button"
              role="tab"
              id="dash-tab-queue"
              className="tab"
              aria-selected={tab === "queue"}
              aria-controls="dash-tabpanel-queue"
              onClick={() => setTab("queue")}
            >
              {d.tabQueue} <span className="num">({shown(intakes.length)})</span>
            </button>
            <button
              type="button"
              role="tab"
              id="dash-tab-settings"
              className="tab"
              aria-selected={tab === "settings"}
              aria-controls="dash-tabpanel-settings"
              onClick={() => setTab("settings")}
            >
              {d.tabSettings}
            </button>
          </div>
        </div>

        {tab === "queue" ? (
          <div id="dash-tabpanel-queue" role="tabpanel" aria-labelledby="dash-tab-queue" className="stack-4">
            <div className="split">
              <div className="chip-row" role="group" aria-label={d.filterLabel}>
                {filters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    id={`dash-filter-${f.key}`}
                    className="chip"
                    aria-pressed={filter === f.key}
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <dl className="summary-row" aria-label={d.summaryLabel}>
                <div>
                  <dt>{d.statTotal}</dt>
                  <dd id="dash-stat-total">{shown(intakes.length)}</dd>
                </div>
                <div>
                  <dt>{d.statMatting}</dt>
                  <dd>{shown(highMatCount)}</dd>
                </div>
                <div>
                  <dt>{d.statQuiet}</dt>
                  <dd>{shown(quietCount)}</dd>
                </div>
                <div>
                  <dt>{d.statVerified}</dt>
                  <dd id="dash-stat-verified">{shown(verifiedVaxCount)}</dd>
                </div>
              </dl>
            </div>

            {loaded && filteredIntakes.length === 0 ? (
              <p className="panel-muted text-secondary" id="dash-empty-filter">
                {d.emptyFilter}
              </p>
            ) : (
              <div className="dash-split">
                <ul className="queue-list" aria-label={d.tabQueue}>
                  {filteredIntakes.map((item) => {
                    const st = statusLabel(item.status);
                    const isSel = selectedCard?.id === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          id={`queue-item-${item.id}`}
                          onClick={() => selectCard(item.id)}
                          className="queue-item"
                          aria-current={isSel ? "true" : undefined}
                        >
                          <img src={item.coatPhotoUrl} alt="" className="queue-thumb" />
                          <span className="grow stack-1">
                            <span className="queue-line">
                              <span className="queue-name truncate">{item.petName}</span>
                              <span className={`badge ${RISK_BADGE[item.assessment.mattingRisk]}`}>
                                {t.risk.short[item.assessment.mattingRisk]}
                              </span>
                            </span>
                            <span className="queue-sub truncate">
                              {item.petBreed}, {fmt(d.valueLbs, { n: item.petWeightLbs })}
                            </span>
                            <span className="queue-line">
                              <span className="queue-sub truncate">{item.ownerName}</span>
                              <span className={`badge ${st.cls}`}>{st.text}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {selectedCard && (
                  <PrepCardDetail
                    key={selectedCard.id}
                    card={selectedCard}
                    cardLang={cardLang}
                    setCardLang={setCardLang}
                    salon={salon}
                    showSignedWaiverDoc={showSignedWaiverDoc}
                    setShowSignedWaiverDoc={setShowSignedWaiverDoc}
                    statusLabel={statusLabel}
                    onStatus={(status) => updateStatus(selectedCard.id, status)}
                  />
                )}
              </div>
            )}
          </div>
        ) : (
          <div id="dash-tabpanel-settings" role="tabpanel" aria-labelledby="dash-tab-settings">
            {salonDraft && (
              <div className="desk-settings">
                <section className="panel stack-4" aria-labelledby="desk-policies-title">
                  <h2 className="card-title" id="desk-policies-title">
                    {d.policiesTitle}
                  </h2>
                  {/* Frozen while saving, so an edit made meanwhile is never overwritten by the response. */}
                  <fieldset className="stack-4" disabled={savingSalon}>
                    <div className="field">
                      <label htmlFor="desk-salon-name">{d.fieldSalonName}</label>
                      <input
                        id="desk-salon-name"
                        className="input"
                        autoComplete="organization"
                        value={salonDraft.name}
                        onChange={(e) => setSalonDraft({ ...salonDraft, name: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="desk-city">{d.fieldCity}</label>
                      <input
                        id="desk-city"
                        className="input"
                        value={salonDraft.city}
                        onChange={(e) => setSalonDraft({ ...salonDraft, city: e.target.value })}
                      />
                    </div>
                    <div className="field-grid">
                      <div className="field">
                        <label htmlFor="desk-demat-rate">{d.fieldDematRate}</label>
                        <input
                          id="desk-demat-rate"
                          type="number"
                          inputMode="decimal"
                          className="input"
                          value={salonDraft.dematRatePer15Min}
                          onChange={(e) =>
                            setSalonDraft({ ...salonDraft, dematRatePer15Min: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="desk-cancel-hours">{d.fieldCancelHours}</label>
                        <input
                          id="desk-cancel-hours"
                          type="number"
                          inputMode="numeric"
                          className="input"
                          value={salonDraft.cancellationHours}
                          onChange={(e) =>
                            setSalonDraft({ ...salonDraft, cancellationHours: Number(e.target.value) })
                          }
                        />
                      </div>
                    </div>
                  </fieldset>
                  <div>
                    <button
                      type="button"
                      id="desk-save-policies"
                      className="btn btn-primary"
                      onClick={handleSaveSalon}
                      disabled={savingSalon}
                    >
                      {savedToast ? d.saved : d.saveSettings}
                    </button>
                  </div>
                </section>

                <section className="panel stack-4" aria-labelledby="desk-share-title">
                  <h2 className="card-title" id="desk-share-title">
                    {d.shareLinkTitle}
                  </h2>
                  <p className="text-ui text-secondary">{d.shareLinkBody}</p>
                  <div className="field">
                    <label htmlFor="desk-share-link">{d.shareLinkLabel}</label>
                    <div className="share-row">
                      <input id="desk-share-link" className="input" readOnly value={intakeShareUrl} />
                      <button
                        type="button"
                        id="desk-copy-link"
                        className="btn btn-secondary"
                        onClick={handleCopyShareLink}
                      >
                        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                        {copied ? d.copied : d.copyLink}
                      </button>
                    </div>
                  </div>
                  {copyFailed && (
                    <p className="notice notice-error" role="alert">
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>{t.waiver.copyFailed}</span>
                    </p>
                  )}
                  {qrDataUrl && (
                    <div>
                      <div className="panel-muted qr-block">
                        <img src={qrDataUrl} alt={d.qrAlt} className="qr-img" />
                        <span>{fmt(d.qrCaption, { salon: (salon ?? salonDraft).name })}</span>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

type DetailProps = {
  card: IntakeRecord;
  cardLang: Locale;
  setCardLang: (next: Locale) => void;
  salon: SalonConfig | null;
  showSignedWaiverDoc: boolean;
  setShowSignedWaiverDoc: React.Dispatch<React.SetStateAction<boolean>>;
  statusLabel: (s: IntakeStatus) => { text: string; cls: string };
  onStatus: (status: IntakeStatus) => void;
};

/** The selected prep card: header, card language, the five blocks and the groomer's actions. */
function PrepCardDetail({
  card,
  cardLang,
  setCardLang,
  salon,
  showSignedWaiverDoc,
  setShowSignedWaiverDoc,
  statusLabel,
  onStatus,
}: DetailProps) {
  const { locale, t } = useLocale();
  const d = t.dashboard;
  const status = statusLabel(card.status);
  const { assessment, temperament, styleSpec, vaccine, waiver } = card;
  const signedAt = new Date(waiver.signedAt).toLocaleString(locale);
  const vaxStatus = vaxStatusToday(vaccine);
  // A2: the stored agreement is the record. Old cards (none stored) show a labelled rebuild.
  const storedAgreement = waiver.agreementCheck !== "not_stored" && typeof waiver.agreementText === "string";
  // Stored fields are shown only when they have the right type: a damaged card says "mismatch",
  // it does not crash the desk.
  const agreementVersion = typeof waiver.agreementVersion === "string" ? waiver.agreementVersion : "";
  const agreementSha256 = typeof waiver.agreementSha256 === "string" ? waiver.agreementSha256 : "";
  const signedLocale = waiver.agreementLocale ?? card.clientLocale;
  // "Print" isolates the signed-waiver section until afterprint, or until this card goes away.
  const printTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(printTimer.current);
      endPrintIsolation();
    },
    []
  );

  // No translation was available (demo mode): every language holds the owner's own words.
  const notesUntranslated =
    cardLang !== card.clientLocale && styleSpec.translatedNotes[cardLang] === styleSpec.translatedNotes[card.clientLocale];

  const flags: { show: boolean; text: string; cls: string }[] = [
    { show: temperament.isSenior, text: d.flagSenior, cls: "flag-amber" },
    { show: temperament.isAnxious, text: d.flagAnxious, cls: "flag-amber" },
    { show: temperament.dryerSensitive, text: d.flagDryer, cls: "flag-rust" },
    { show: temperament.pawSensitive, text: d.flagPaws, cls: "flag-amber" },
    { show: temperament.reactiveToDogs, text: d.flagReactive, cls: "flag-rust" },
  ];
  const shownFlags = flags.filter((f) => f.show);

  const clauses = [
    { show: waiver.acceptedMattingClause, text: d.waiverMatting },
    { show: waiver.acceptedSeniorClause, text: d.waiverSenior },
    { show: waiver.acceptedCancellationClause, text: d.waiverCancel },
  ].filter((c) => c.show);

  return (
    <article className="panel detail-panel" id="prep-card-detail" aria-labelledby="prep-card-name">
      <div className="detail-header">
        <img src={card.coatPhotoUrl} alt={fmt(d.photoAlt, { name: card.petName })} className="detail-photo" />
        <div className="grow stack-3">
          <div className="cluster-tight">
            <span className={`badge ${status.cls}`}>{status.text}</span>
            <span className={`badge ${RISK_BADGE[assessment.mattingRisk]}`}>
              {t.risk.short[assessment.mattingRisk]}
            </span>
          </div>
          <div>
            <h2 className="card-title" id="prep-card-name">
              {card.petName}
            </h2>
            <p className="text-ui text-secondary">{card.petBreed}</p>
          </div>
          <dl className="meta-grid">
            <div>
              <dt>{d.metaWeight}</dt>
              <dd className="num">{fmt(d.valueLbs, { n: card.petWeightLbs })}</dd>
            </div>
            <div>
              <dt>{d.metaAge}</dt>
              <dd className="num">{fmt(d.valueYears, { n: card.petAgeYears })}</dd>
            </div>
            <div>
              <dt>{d.metaLastGroom}</dt>
              <dd className="num">{fmt(d.valueWeeksAgo, { n: card.weeksSinceLastGroom })}</dd>
            </div>
            <div>
              <dt>{d.metaOwner}</dt>
              <dd>{card.ownerName}</dd>
            </div>
            <div>
              <dt>{d.metaPhone}</dt>
              <dd className="num">{card.ownerPhone}</dd>
            </div>
            <div>
              <dt>{d.metaPreferred}</dt>
              <dd>{card.preferredDate}</dd>
            </div>
            <div>
              <dt>{d.metaWrittenIn}</dt>
              <dd>{LOCALE_FULL_NAMES[card.clientLocale]}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="cluster">
        <span className="text-ui text-strong" id="card-lang-label">
          {d.groomerLangLabel}
        </span>
        <div className="segmented" role="group" aria-labelledby="card-lang-label">
          {LOCALES.map((code) => (
            <button
              key={code}
              type="button"
              id={`card-translate-${code}`}
              aria-pressed={cardLang === code}
              onClick={() => setCardLang(code)}
            >
              {LOCALE_LABELS[code]}
            </button>
          ))}
        </div>
      </div>

      <div className="detail-grid-2">
        <section className="panel-muted stack-3" aria-labelledby="block-coat">
          <h3 className="block-title" id="block-coat">
            {d.coatReport}
          </h3>
          <dl className="estimate estimate-flow">
            <div>
              <dt>{d.estPrice}</dt>
              <dd>
                ${assessment.estimatedPriceMinCAD}–${assessment.estimatedPriceMaxCAD} {salon?.currency || "CAD"}
              </dd>
            </div>
            <div>
              <dt>{d.estTime}</dt>
              <dd>{fmt(d.valueMinutes, { n: assessment.estimatedMinutes })}</dd>
            </div>
            {assessment.extraDematMinutes > 0 && (
              <div>
                <dt>{d.estDemat}</dt>
                <dd className="is-alert">{fmt(d.valueExtraMinutes, { n: assessment.extraDematMinutes })}</dd>
              </div>
            )}
          </dl>
          <p className="text-ui text-secondary" lang={HTML_LANG[cardLang]}>
            {assessment.summary[cardLang]}
          </p>
          <p className="text-ui">
            <strong>{d.nextStep}</strong> <span lang={HTML_LANG[cardLang]}>{assessment.groomerActionNote[cardLang]}</span>
          </p>
        </section>

        <section className="panel-muted stack-3" aria-labelledby="block-style">
          <h3 className="block-title" id="block-style">
            {d.styleCard}
          </h3>
          <p className="text-ui text-strong" lang={HTML_LANG[cardLang]}>
            {STYLE_PRESET_LABELS[styleSpec.preset][cardLang].title}
          </p>
          <dl className="meta-grid">
            <div>
              <dt>{d.styleBody}</dt>
              <dd>{styleSpec.bodyLength}</dd>
            </div>
            <div>
              <dt>{d.styleFace}</dt>
              <dd>{styleSpec.facePreference}</dd>
            </div>
            <div>
              <dt>{d.styleEars}</dt>
              <dd>{styleSpec.earPreference}</dd>
            </div>
            <div>
              <dt>{d.styleWhiskers}</dt>
              <dd>{styleSpec.keepWhiskers ? d.whiskersKeep : d.whiskersTidy}</dd>
            </div>
          </dl>
          {styleSpec.translatedNotes[cardLang] && (
            <figure className="stack-1">
              <figcaption className="text-sm text-muted">{d.ownerNotes}</figcaption>
              {notesUntranslated && <p className="text-sm text-muted">{d.notesUntranslated}</p>}
              <blockquote className="desk-quote" lang={HTML_LANG[notesUntranslated ? card.clientLocale : cardLang]}>
                {styleSpec.translatedNotes[cardLang]}
              </blockquote>
            </figure>
          )}
        </section>

        <section className="panel-muted stack-3" aria-labelledby="block-handling">
          <h3 className="block-title" id="block-handling">
            {d.temperamentFlags}
          </h3>
          <ul className="flag-list">
            {shownFlags.length > 0 ? (
              shownFlags.map((f) => (
                <li key={f.text} className={f.cls}>
                  {f.text}
                </li>
              ))
            ) : (
              <li className="flag-sage">{d.flagCalm}</li>
            )}
          </ul>
          <p className="text-ui text-secondary">{temperament.medicalNotes || d.noMedical}</p>
        </section>

        <section className="panel-muted stack-3" aria-labelledby="block-vaccines">
          <h3 className="block-title" id="block-vaccines">
            {d.vaccineStatus}
          </h3>
          {vaxStatus === "missing" ? (
            <>
              <ul className="flag-list">
                <li className="flag-amber">{d.vaxMissing}</li>
              </ul>
              <p className="text-ui text-secondary">{d.vaxMissingNote}</p>
            </>
          ) : (
            <>
              <ul className="flag-list">
                {vaxStatus === "expired" ? (
                  <li className="flag-rust">{d.vaxExpired}</li>
                ) : vaxStatus === "expiring_soon" ? (
                  <li className="flag-amber">{d.vaxExpiring}</li>
                ) : (
                  vaxStatus === "verified" && <li className="flag-sage">{d.vaxVerified}</li>
                )}
              </ul>
              <dl className="meta-grid">
                <div>
                  <dt>{d.vaxClinic}</dt>
                  <dd>{vaccine.clinicName}</dd>
                </div>
                <div>
                  <dt>{d.vaxRabies}</dt>
                  <VaccineDate date={vaccine.rabiesExpiry} expiredLabel={d.dateExpired} />
                </div>
                <div>
                  <dt>{d.vaxDhpp}</dt>
                  <VaccineDate date={vaccine.dhppExpiry} expiredLabel={d.dateExpired} />
                </div>
                <div>
                  <dt>{d.vaxBordetella}</dt>
                  <VaccineDate date={vaccine.bordetellaExpiry} expiredLabel={d.dateExpired} />
                </div>
              </dl>
              {vaxStatus === "expired" && <p className="text-ui text-secondary">{d.vaxExpiredNote}</p>}
              <p className="text-sm text-muted" id="vaccine-checked-line">
                {vaccine.verifiedAt
                  ? fmt(d.vaxCheckedOn, { date: new Date(vaccine.verifiedAt).toLocaleString(locale) })
                  : d.vaxLegacy}
              </p>
              {vaccine.providerUsed === "demo" && <p className="text-sm text-muted">{t.demo.sampleBadge}</p>}
            </>
          )}
        </section>

        {/* "Print" prints only this section (html.print-isolate in layout.css): never the queue. */}
        <section className="panel-muted stack-4 detail-wide print-region" aria-labelledby="block-waiver">
          <h3 className="block-title" id="block-waiver">
            {d.signedWaiverProof}
          </h3>
          <div className="split">
            <div className="grow stack-3">
              {clauses.length > 0 && (
                <ul className="check-list">
                  {clauses.map((c) => (
                    <li key={c.text}>
                      <Check size={14} aria-hidden="true" />
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              <dl className="meta-grid">
                <div>
                  <dt>{d.signedBy}</dt>
                  <dd>{waiver.signedByName}</dd>
                </div>
                <div>
                  <dt>{d.signedOn}</dt>
                  <dd className="num">{signedAt}</dd>
                </div>
                {waiver.agreementLocale && LOCALE_FULL_NAMES[waiver.agreementLocale] && (
                  <div>
                    <dt>{d.signedIn}</dt>
                    <dd>{LOCALE_FULL_NAMES[waiver.agreementLocale]}</dd>
                  </div>
                )}
                {agreementVersion && (
                  <div>
                    <dt>{d.agreementVersion}</dt>
                    <dd className="num">{agreementVersion}</dd>
                  </div>
                )}
                {agreementSha256 && (
                  <div>
                    <dt>{d.agreementRef}</dt>
                    <dd className="num" title={agreementSha256}>
                      {agreementSha256.slice(0, 12)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            {/* A typed signature is the stored signer name, never a picture of one (A2). */}
            {waiver.signatureMethod === "typed" ? (
              <div className="stack-1">
                <div className="sig-typed" id="signed-typed-signature">
                  {waiver.signedByName}
                </div>
                <p className="text-sm text-muted">{d.typedSignature}</p>
              </div>
            ) : (
              waiver.signatureDataUrl && (
                <img src={waiver.signatureDataUrl} alt={d.signatureAlt} className="signature-img" />
              )
            )}
          </div>
          <div className="cluster no-print">
            <button
              type="button"
              id="view-signed-btn"
              className="btn btn-secondary btn-sm"
              aria-expanded={showSignedWaiverDoc}
              aria-controls="signed-waiver-doc"
              onClick={() => setShowSignedWaiverDoc((v) => !v)}
            >
              <FileText size={14} aria-hidden="true" />
              {showSignedWaiverDoc ? d.hideSigned : d.viewSigned}
            </button>
            <button
              type="button"
              id="print-signed-btn"
              className="btn btn-quiet btn-sm"
              onClick={() => {
                setShowSignedWaiverDoc(true);
                document.documentElement.classList.add("print-isolate");
                window.addEventListener("afterprint", endPrintIsolation, { once: true });
                // One pending print per card: a second click replaces the first.
                window.clearTimeout(printTimer.current);
                printTimer.current = window.setTimeout(() => window.print(), 100);
              }}
            >
              <Printer size={14} aria-hidden="true" />
              {d.printSigned}
            </button>
          </div>
          {showSignedWaiverDoc && waiver.agreementCheck === "mismatch" && (
            <div className="notice notice-error" role="alert" id="signed-doc-mismatch-note">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{d.signedDocMismatch}</span>
            </div>
          )}
          {showSignedWaiverDoc && waiver.agreementCheck === "ok" && cardLang !== signedLocale && (
            <p className="text-sm text-secondary" id="signed-doc-language-note">
              {fmt(d.signedDocLanguage, { language: LOCALE_FULL_NAMES[signedLocale] })}
            </p>
          )}
          {showSignedWaiverDoc && waiver.agreementCheck === "not_stored" && (
            <div className="notice notice-warn" role="note" id="signed-doc-legacy-note">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{d.signedDocLegacy}</span>
            </div>
          )}
          {showSignedWaiverDoc && storedAgreement && (
            <pre className="signed-doc" id="signed-waiver-doc" lang={HTML_LANG[signedLocale]}>
              {waiver.agreementText}
            </pre>
          )}
          {showSignedWaiverDoc && waiver.agreementCheck === "not_stored" && (
            <pre className="signed-doc" id="signed-waiver-doc" lang={HTML_LANG[cardLang]}>
              {generateSalonWaiverDocument({
                locale: cardLang,
                salonName: salon?.name || "Kumo Pet Atelier",
                city: salon?.city || "Cambie Village, Vancouver, BC",
                cancelHours: salon?.cancellationHours ?? 48,
                noShowFee: fmt(UI[cardLang].intake.noShowFeeValue, { percent: salon?.noShowFeePercent ?? 100 }),
                dematFee: salon?.dematRatePer15Min ?? 20,
                threeStrike: salon?.threeStrikeMattingRule ?? true,
                // Same rule as the intake and the API (A4).
                seniorClause: seniorClauseApplies({ isSenior: temperament.isSenior, petAgeYears: card.petAgeYears }),
                // Same rule as the intake: the breed catalog decides (petBreed is its English label).
                doubleCoat:
                  (BREED_OPTIONS.find((b) => b.label.en === card.petBreed)?.coatGroup ?? assessment.coatType) ===
                  "double_coat",
                latePickup: true,
                petName: card.petName,
                petBreed: card.petBreed,
                ownerName: waiver.signedByName,
                signedAt,
                includeSignatureFooter: true,
              })}
            </pre>
          )}
        </section>
      </div>

      <div className="action-row action-row-end no-print">
        <button
          type="button"
          className="btn btn-secondary"
          id="action-call-needed"
          onClick={() => onStatus("call_needed")}
        >
          <PhoneCall size={15} aria-hidden="true" />
          {d.callNeededBtn}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          id="action-quiet-slot"
          onClick={() => onStatus("quiet_slot")}
        >
          <ShieldAlert size={15} aria-hidden="true" />
          {d.quietSlotBtn}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          id="action-approve-slot"
          onClick={() => onStatus("approved")}
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          {d.approveBtn}
        </button>
      </div>
    </article>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
      <DashboardContent />
    </Suspense>
  );
}
