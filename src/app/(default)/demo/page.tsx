"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  CheckCircle2,
  PhoneCall,
  ShieldAlert,
  Languages,
  Copy,
  Check,
  Sparkles,
  FileCheck2,
  FileText,
  Printer,
  Clock,
  Sliders,
} from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { apiPaths } from "@/shared/api/paths";
import { LOCALE_FULL_NAMES, LOCALE_LABELS, STYLE_PRESET_LABELS } from "@/lib/i18n";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";
import { absoluteUrl } from "@/lib/seo/site";
import {
  AIProviderMode,
  IntakeRecord,
  IntakeStatus,
  Locale,
  SalonConfig,
} from "@/lib/types";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

function DashboardContent() {
  const searchParams = useSearchParams();
  const initialSelected = searchParams.get("selected");
  const { locale, t } = useLocale();

  const [tab, setTab] = useState<"queue" | "settings">("queue");
  const [filter, setFilter] = useState<"all" | "high_mat" | "quiet" | "pending">("all");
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
  const [activeProvider, setActiveProvider] = useState<AIProviderMode>("demo");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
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
        if (salonData.activeProvider) {
          setActiveProvider(salonData.activeProvider);
        }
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
      if (filter === "quiet") {
        return item.temperament.isSenior || item.temperament.isAnxious || item.temperament.reactiveToDogs;
      }
      if (filter === "pending") {
        return item.status === "pending" || item.status === "call_needed";
      }
      return true;
    });
  }, [intakes, filter]);

  const selectedCard = useMemo(
    () => intakes.find((i) => i.id === selectedId) || filteredIntakes[0] || null,
    [intakes, selectedId, filteredIntakes]
  );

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
    await navigator.clipboard.writeText(intakeShareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusLabel = (s: IntakeStatus) => {
    if (s === "approved") return { text: t.dashboard.statusApproved, cls: "badge-sage" };
    if (s === "quiet_slot") return { text: t.dashboard.statusQuiet, cls: "badge-amber" };
    if (s === "call_needed") return { text: t.dashboard.statusCall, cls: "badge-rust" };
    return { text: t.dashboard.statusPending, cls: "badge-neutral" };
  };

  const riskBadge = (risk: IntakeRecord["assessment"]["mattingRisk"]) =>
    risk === "high" ? "badge-rust" : risk === "moderate" ? "badge-amber" : "badge-sage";

  const highMatCount = intakes.filter((i) => i.assessment.mattingRisk === "high").length;
  const quietCount = intakes.filter(
    (i) => i.temperament.isSenior || i.temperament.isAnxious || i.temperament.reactiveToDogs
  ).length;
  const verifiedVaxCount = intakes.filter((i) => i.vaccine.status === "verified").length;

  return (
    <section className="dash-shell">
      <div className="container">
        <DemoBanner />
        {requestFailed && (
          <p className="inline-alert" role="alert">
            {t.demo.requestError}
          </p>
        )}
        {loadState === "error" && (
          <div
            id="dash-load-error"
            className="inline-alert"
            role="alert"
            style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}
          >
            <span>{t.demo.loadError}</span>
            <button type="button" id="dash-retry-btn" className="btn btn-secondary btn-sm" onClick={retryLoad}>
              {t.demo.retry}
            </button>
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <p className="eyebrow">
              {salon?.name || "Kumo Pet Atelier"} · AI Engine: {activeProvider.toUpperCase()}
            </p>
            <h1 className="section-title" style={{ marginTop: 6 }}>
              {t.dashboard.title}
            </h1>
            <p style={{ color: "var(--ink-secondary)", fontSize: "0.94rem", marginTop: 4 }}>
              {t.dashboard.subtitle}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              id="dash-tab-queue"
              className={`btn btn-sm ${tab === "queue" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab("queue")}
            >
              {t.dashboard.tabQueue} ({shown(intakes.length)})
            </button>
            <button
              type="button"
              id="dash-tab-settings"
              className={`btn btn-sm ${tab === "settings" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab("settings")}
            >
              <Sliders size={14} />
              {t.dashboard.tabSettings}
            </button>
          </div>
        </div>

        <div className="stats-strip">
          <div className="surface-card stat-tile">
            <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
              {t.dashboard.statTotal}
            </div>
            <div className="stat-value" id="dash-stat-total">{shown(intakes.length)}</div>
          </div>
          <div className="surface-card stat-tile">
            <div style={{ fontSize: "0.8rem", color: "var(--rust)" }}>
              {t.dashboard.statMatting}
            </div>
            <div className="stat-value" style={{ color: "var(--rust)" }}>
              {shown(highMatCount)}
            </div>
          </div>
          <div className="surface-card stat-tile">
            <div style={{ fontSize: "0.8rem", color: "var(--amber)" }}>
              {t.dashboard.statQuiet}
            </div>
            <div className="stat-value" style={{ color: "var(--amber)" }}>
              {shown(quietCount)}
            </div>
          </div>
          <div className="surface-card stat-tile">
            <div style={{ fontSize: "0.8rem", color: "var(--sage)" }}>
              {t.dashboard.statVerified}
            </div>
            <div className="stat-value" style={{ color: "var(--sage)" }}>
              {shown(verifiedVaxCount)}
            </div>
          </div>
        </div>

        {tab === "queue" ? (
          <>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 18,
              }}
            >
              {[
                { key: "all" as const, label: t.dashboard.filterAll },
                { key: "high_mat" as const, label: t.dashboard.filterHighMat },
                { key: "quiet" as const, label: t.dashboard.filterQuiet },
                { key: "pending" as const, label: t.dashboard.filterPending },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`btn btn-sm ${
                    filter === f.key ? "btn-primary" : "btn-secondary"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="dash-split">
              <div className="queue-list">
                {filteredIntakes.map((item) => {
                  const st = statusLabel(item.status);
                  const isSel = selectedCard?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      id={`queue-item-${item.id}`}
                      onClick={() => setSelectedId(item.id)}
                      className={`queue-item${isSel ? " selected" : ""}`}
                    >
                      <img
                        src={item.coatPhotoUrl}
                        alt={item.petName}
                        className="queue-thumb"
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <strong style={{ fontSize: "0.96rem" }}>{item.petName}</strong>
                          <span className={`badge ${riskBadge(item.assessment.mattingRisk)}`}>
                            {item.assessment.mattingRisk.toUpperCase()}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            color: "var(--ink-secondary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.petBreed} · {item.petWeightLbs} lbs
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: 6,
                            fontSize: "0.75rem",
                            color: "var(--ink-muted)",
                          }}
                        >
                          <span>{item.ownerName}</span>
                          <span className={`badge ${st.cls}`} style={{ padding: "2px 8px" }}>
                            {st.text}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedCard && (
                <article className="surface-card detail-panel" id="prep-card-detail">
                  <div className="detail-header">
                    <div style={{ display: "flex", gap: 18, alignItems: "flex-start" }}>
                      <img
                        src={selectedCard.coatPhotoUrl}
                        alt={selectedCard.petName}
                        className="detail-photo"
                      />
                      <div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <span className={`badge ${statusLabel(selectedCard.status).cls}`}>
                            {statusLabel(selectedCard.status).text}
                          </span>
                          <span
                            className={`badge ${riskBadge(
                              selectedCard.assessment.mattingRisk
                            )}`}
                          >
                            {t.risk[selectedCard.assessment.mattingRisk]}
                          </span>
                          <span className="badge badge-neutral">
                            <Languages size={12} />
                            {t.dashboard.ownerWroteIn}:{" "}
                            {LOCALE_FULL_NAMES[selectedCard.clientLocale]}
                          </span>
                        </div>
                        <h2 className="section-title" style={{ marginTop: 8 }}>
                          {selectedCard.petName}{" "}
                          <span
                            style={{
                              fontSize: "1.1rem",
                              fontWeight: 500,
                              color: "var(--ink-secondary)",
                            }}
                          >
                            · {selectedCard.petBreed}
                          </span>
                        </h2>
                        <div
                          style={{
                            fontSize: "0.86rem",
                            color: "var(--ink-secondary)",
                            marginTop: 4,
                          }}
                        >
                          {selectedCard.petWeightLbs} lbs · {selectedCard.petAgeYears} yrs ·
                          Last groom: {selectedCard.weeksSinceLastGroom} wks ago ·{" "}
                          {selectedCard.ownerName} ({selectedCard.ownerPhone})
                        </div>
                        <div
                          style={{
                            fontSize: "0.82rem",
                            color: "var(--ink-muted)",
                            marginTop: 2,
                          }}
                        >
                          <Clock size={12} style={{ display: "inline", marginRight: 5 }} />
                          Preferred: {selectedCard.preferredDate}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cross-Language Translator Bar for Stylists */}
                  <div
                    className="surface-muted"
                    style={{
                      padding: "12px 16px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: "0.84rem",
                        fontWeight: 600,
                      }}
                    >
                      <Sparkles size={15} color="var(--accent)" />
                      {t.dashboard.groomerLangLabel}
                    </span>
                    <div className="locale-switcher">
                      {LOCALES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          id={`card-translate-${code}`}
                          onClick={() => setCardLang(code)}
                          className={`locale-btn${cardLang === code ? " active" : ""}`}
                        >
                          {LOCALE_LABELS[code]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="detail-grid-2">
                    <div className="info-block">
                      <h3>{t.dashboard.coatReport}</h3>
                      <div
                        style={{
                          display: "flex",
                          gap: 16,
                          marginBottom: 10,
                          fontSize: "0.95rem",
                          fontWeight: 700,
                        }}
                      >
                        <span>
                          ${selectedCard.assessment.estimatedPriceMinCAD}–$
                          {selectedCard.assessment.estimatedPriceMaxCAD}{" "}
                          {salon?.currency || "CAD"}
                        </span>
                        <span>· {selectedCard.assessment.estimatedMinutes} min</span>
                        {selectedCard.assessment.extraDematMinutes > 0 && (
                          <span style={{ color: "var(--rust)" }}>
                            (+{selectedCard.assessment.extraDematMinutes}m demat)
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: "0.88rem", color: "var(--ink-secondary)" }}>
                        {selectedCard.assessment.summary[cardLang]}
                      </p>
                      <p
                        style={{
                          fontSize: "0.84rem",
                          color: "var(--accent)",
                          fontWeight: 600,
                          marginTop: 10,
                        }}
                      >
                        → {selectedCard.assessment.groomerActionNote[cardLang]}
                      </p>
                    </div>

                    <div className="info-block">
                      <h3>{t.dashboard.styleCard}</h3>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: 6 }}>
                        {STYLE_PRESET_LABELS[selectedCard.styleSpec.preset][cardLang].title}
                      </div>
                      <ul
                        style={{
                          fontSize: "0.85rem",
                          color: "var(--ink-secondary)",
                          paddingLeft: 18,
                          display: "flex",
                          flexDirection: "column",
                          gap: 3,
                        }}
                      >
                        <li>Body: {selectedCard.styleSpec.bodyLength}</li>
                        <li>Face: {selectedCard.styleSpec.facePreference}</li>
                        <li>Ears: {selectedCard.styleSpec.earPreference}</li>
                        <li>
                          Whiskers:{" "}
                          {selectedCard.styleSpec.keepWhiskers
                            ? "Keep natural whiskers"
                            : "Standard tidy"}
                        </li>
                      </ul>
                      <div
                        style={{
                          marginTop: 10,
                          padding: "10px 12px",
                          borderRadius: 8,
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-hairline)",
                          fontSize: "0.85rem",
                        }}
                      >
                        “{selectedCard.styleSpec.translatedNotes[cardLang]}”
                      </div>
                    </div>

                    <div className="info-block">
                      <h3>{t.dashboard.temperamentFlags}</h3>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                        {selectedCard.temperament.isSenior && (
                          <span className="badge badge-amber">Senior Comfort</span>
                        )}
                        {selectedCard.temperament.isAnxious && (
                          <span className="badge badge-amber">Anxious · 1-on-1</span>
                        )}
                        {selectedCard.temperament.dryerSensitive && (
                          <span className="badge badge-rust">Dryer Sensitive</span>
                        )}
                        {selectedCard.temperament.pawSensitive && (
                          <span className="badge badge-amber">Paw Sensitive</span>
                        )}
                        {selectedCard.temperament.reactiveToDogs && (
                          <span className="badge badge-rust">Dog Reactive</span>
                        )}
                        {!selectedCard.temperament.isSenior &&
                          !selectedCard.temperament.isAnxious &&
                          !selectedCard.temperament.dryerSensitive &&
                          !selectedCard.temperament.pawSensitive &&
                          !selectedCard.temperament.reactiveToDogs && (
                            <span className="badge badge-sage">Calm Standard Handling</span>
                          )}
                      </div>
                      <p style={{ fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
                        {selectedCard.temperament.medicalNotes || "No medical issues reported."}
                      </p>
                    </div>

                    <div className="info-block">
                      <h3>{t.dashboard.vaccineStatus}</h3>
                      {selectedCard.vaccine.status === "missing" ? (
                        <span className="badge badge-amber">
                          Paper proof expected at drop-off
                        </span>
                      ) : (
                        <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: 4 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 8,
                            }}
                          >
                            <strong>{selectedCard.vaccine.clinicName}</strong>
                            <span
                              className={`badge ${
                                selectedCard.vaccine.status === "expiring_soon"
                                  ? "badge-amber"
                                  : "badge-sage"
                              }`}
                            >
                              <FileCheck2 size={13} />
                              {selectedCard.vaccine.status === "expiring_soon"
                                ? "Expiring Soon"
                                : "Verified"}
                            </span>
                            {selectedCard.vaccine.providerUsed === "demo" && (
                              <span className="badge badge-neutral">{t.demo.sampleBadge}</span>
                            )}
                          </div>
                          <div>Rabies: {selectedCard.vaccine.rabiesExpiry}</div>
                          <div>DHPP: {selectedCard.vaccine.dhppExpiry}</div>
                          <div>Bordetella: {selectedCard.vaccine.bordetellaExpiry}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Signed Waiver Proof + Full Viewable Signed Agreement */}
                  <div className="info-block">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <h3 style={{ margin: 0 }}>{t.dashboard.signedWaiverProof}</h3>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: "5px 12px", fontSize: "0.76rem" }}
                          onClick={() => setShowSignedWaiverDoc((v) => !v)}
                        >
                          <FileText size={13} />
                          {showSignedWaiverDoc
                            ? locale === "zh"
                              ? "收起已签协议全文"
                              : "Hide Signed Document"
                            : locale === "zh"
                              ? "查看完整已签协议"
                              : "View Full Signed Agreement"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm no-print"
                          style={{ padding: "5px 10px", fontSize: "0.76rem" }}
                          onClick={() => {
                            setShowSignedWaiverDoc(true);
                            setTimeout(() => window.print(), 100);
                          }}
                        >
                          <Printer size={13} />
                          {locale === "zh" ? "打印存档" : "Print / PDF"}
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 12,
                      }}
                    >
                      <div style={{ fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
                        <strong>Signed by:</strong> {selectedCard.waiver.signedByName} ·{" "}
                        {new Date(selectedCard.waiver.signedAt).toLocaleString()} (Client Language:{" "}
                        {LOCALE_LABELS[selectedCard.clientLocale]})
                        <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {selectedCard.waiver.acceptedMattingClause && (
                            <span className="badge badge-sage">✓ Matting / Shave-Down Policy</span>
                          )}
                          {selectedCard.waiver.acceptedSeniorClause && (
                            <span className="badge badge-sage">✓ Senior Comfort Clause</span>
                          )}
                          {selectedCard.waiver.acceptedCancellationClause && (
                            <span className="badge badge-sage">✓ 48h Cancellation Policy</span>
                          )}
                        </div>
                      </div>
                      {selectedCard.waiver.signatureDataUrl && (
                        <img
                          src={selectedCard.waiver.signatureDataUrl}
                          alt="Owner signature"
                          style={{
                            height: 58,
                            background: "#fff",
                            border: "1px solid var(--border-hairline)",
                            borderRadius: 8,
                            padding: 4,
                          }}
                        />
                      )}
                    </div>

                    {showSignedWaiverDoc && (
                      <pre
                        style={{
                          marginTop: 14,
                          padding: 16,
                          borderRadius: 10,
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-strong)",
                          whiteSpace: "pre-wrap",
                          fontFamily: "var(--font-sans)",
                          fontSize: "0.82rem",
                          lineHeight: 1.65,
                          color: "var(--ink-primary)",
                        }}
                      >
                        {generateSalonWaiverDocument({
                          locale: cardLang,
                          salonName: salon?.name || "Kumo Pet Atelier",
                          city: salon?.city || "Cambie Village, Vancouver, BC",
                          cancelHours: salon?.cancellationHours ?? 48,
                          noShowFee: `${salon?.noShowFeePercent ?? 100}% of booked service`,
                          dematFee: salon?.dematRatePer15Min ?? 20,
                          threeStrike: salon?.threeStrikeMattingRule ?? true,
                          seniorClause: selectedCard.temperament.isSenior,
                          doubleCoat: selectedCard.assessment.coatType === "double_coat",
                          latePickup: true,
                          petName: selectedCard.petName,
                          petBreed: selectedCard.petBreed,
                          ownerName: selectedCard.waiver.signedByName,
                          signedAt: new Date(selectedCard.waiver.signedAt).toLocaleString(),
                          includeSignatureFooter: true,
                        })}
                      </pre>
                    )}
                  </div>

                  {/* Groomer Actions */}
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      id="action-approve-slot"
                      onClick={() => updateStatus(selectedCard.id, "approved")}
                    >
                      <CheckCircle2 size={15} />
                      {t.dashboard.approveBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      id="action-quiet-slot"
                      onClick={() => updateStatus(selectedCard.id, "quiet_slot")}
                    >
                      <ShieldAlert size={15} />
                      {t.dashboard.quietSlotBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      id="action-call-needed"
                      onClick={() => updateStatus(selectedCard.id, "call_needed")}
                    >
                      <PhoneCall size={15} />
                      {t.dashboard.callNeededBtn}
                    </button>
                  </div>
                </article>
              )}
            </div>
          </>
        ) : (
          salonDraft && (
            <div className="detail-grid-2">
              <div className="surface-card" style={{ padding: 28 }}>
                <h2 className="card-title" style={{ marginBottom: 16 }}>
                  {t.dashboard.tabSettings}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div className="field">
                    <label>Salon Name</label>
                    <input
                      className="input"
                      value={salonDraft.name}
                      onChange={(e) => setSalonDraft({ ...salonDraft, name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>City / Neighbourhood</label>
                    <input
                      className="input"
                      value={salonDraft.city}
                      onChange={(e) => setSalonDraft({ ...salonDraft, city: e.target.value })}
                    />
                  </div>
                  <div className="field-grid">
                    <div className="field">
                      <label>Dematting Rate ($/15m)</label>
                      <input
                        type="number"
                        className="input"
                        value={salonDraft.dematRatePer15Min}
                        onChange={(e) =>
                          setSalonDraft({ ...salonDraft, dematRatePer15Min: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Cancellation Notice (hrs)</label>
                      <input
                        type="number"
                        className="input"
                        value={salonDraft.cancellationHours}
                        onChange={(e) =>
                          setSalonDraft({ ...salonDraft, cancellationHours: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSaveSalon}
                    disabled={savingSalon}
                  >
                    {savedToast ? t.dashboard.saved : t.dashboard.saveSettings}
                  </button>
                </div>
              </div>

              <div className="surface-card" style={{ padding: 28 }}>
                <h2 className="card-title" style={{ marginBottom: 10 }}>
                  {t.dashboard.shareLinkTitle}
                </h2>
                <p style={{ fontSize: "0.88rem", color: "var(--ink-secondary)", marginBottom: 16 }}>
                  Paste this link in your Instagram bio, Google Business profile, MoeGo confirmation SMS, or print the QR code at your front counter.
                </p>
                <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                  <input className="input" readOnly value={intakeShareUrl} />
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={handleCopyShareLink}
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? t.dashboard.copied : t.dashboard.copyLink}
                  </button>
                </div>
                {qrDataUrl && (
                  <div
                    className="surface-muted"
                    style={{
                      padding: 20,
                      display: "inline-flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <img
                      src={qrDataUrl}
                      alt="Salon intake QR code"
                      style={{ width: 170, height: 170, borderRadius: 10 }}
                    />
                    <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                      {(salon ?? salonDraft).name} · Pre-Groom Check
                    </span>
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="container" style={{ padding: "48px 24px" }}>Loading Groomer Prep Desk...</div>}>
      <DashboardContent />
    </Suspense>
  );
}
