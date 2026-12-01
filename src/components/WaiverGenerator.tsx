"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Check, Printer, ArrowRight, Sparkles } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { useSessionState } from "@/lib/use-session-state";
import { Locale } from "@/lib/types";

function generatePolicyDocument(params: {
  locale: Locale;
  salonName: string;
  city: string;
  cancelHours: number;
  noShowFee: string;
  dematFee: number;
  threeStrike: boolean;
  seniorClause: boolean;
  doubleCoat: boolean;
  latePickup: boolean;
}): string {
  const {
    locale,
    salonName,
    city,
    cancelHours,
    noShowFee,
    dematFee,
    threeStrike,
    seniorClause,
    doubleCoat,
    latePickup,
  } = params;

  const name = salonName.trim() || "Your Pet Grooming Salon";
  const loc = city.trim() || "Vancouver, BC";

  if (locale === "zh") {
    return `${name}（${loc}）— 宠物美容洗护服务与开结免责协议

感谢您选择 ${name}。为保障爱宠在洗护美容过程中的安全、舒适与透明报价，请在预约前阅读并确认以下条款：

1. 毛发打结、开结与人道剃短政策
• 轻度打结可由美容师温和开结，额外开结费用为 $${dematFee} / 每15分钟。
• 当毛发存在紧贴皮肤的严重死结/板结（毡化）时，强行梳开会造成剧烈疼痛与心理创伤。本着“人道优先于美观”的原则，我们将采取安全贴皮剃短，并在施工前与您沟通确认。
• 严重打结剃短后，皮肤可能出现暂时性泛红、敏感或轻微擦伤（源于毛结长期拉扯皮肤），相关护理责任由宠主承担。${
      threeStrike
        ? `\n• 重复严重打结政策（三次原则）：如同一宠物连续三次到店均处于严重板结需全身贴皮剃光状态，为保护宠物福祉，本店保留不再承接后续预约的权利。`
        : ""
    }

2. 取消预约与爽约政策
• 如需改期或取消，请至少提前 ${cancelHours} 小时通知门店，以便我们将珍贵的一对一时段释放给候补客户。
• 少于 ${cancelHours} 小时临时取消、爽约或迟到超过15分钟导致无法完成服务，将收取：${noShowFee}。${
      latePickup
        ? `\n• 准时接宠说明：美容完工通知发出后如超过2小时未接，将加收 $15 看护费；闭店后超时接宠每30分钟加收 $25。`
        : ""
    }${
      seniorClause
        ? `\n\n3. 老年犬及特殊健康状况条款\n• 9岁以上老年犬或患有关节炎、心脏/皮肤基础疾病的宠物，本店始终遵循“舒适与安全高于造型完美”原则。如美容过程中宠物出现明显不适或无法站立，我们有权随时暂停服务并联系家长接回。`
        : ""
    }${
      doubleCoat
        ? `\n\n4. 双层毛犬种提醒（如博美、柴犬、萨摩耶、哈士奇、金毛等）\n• 我们强烈不建议将双层毛犬种剃光，因剃毛可能损伤底毛生长周期导致毛质变差或斑秃。如家长坚持要求剃短，需确认知悉并自行承担毛发不可逆变化的风险。`
        : ""
    }

家长签名：______________________   日期：______________________
宠物名字 / 犬种：______________________`;
  }

  if (locale === "ja") {
    return `${name}（${loc}）— トリミング施術・毛玉・キャンセル同意書

${name}をご利用いただきありがとうございます。大切なご家族の安全とストレス軽減のため、以下の規約をご確認のうえご署名ください。

1. 毛玉取り・負担軽減のための短め仕上げについて
• 軽度の絡まりは優しくほぐします（追加毛玉料金：15分あたり $${dematFee}）。
• 皮膚に密着した重度のフェルト状毛玉は、無理にブラッシングすると強い痛みや皮膚トラブルの原因となります。「見た目より快適さ・人道優先」の方針に基づき、安全のため短めのバリカン仕上げをご提案・実施いたします。${
      threeStrike
        ? `\n• 重度毛玉の繰り返しについて：安全管理の観点から、重度の丸刈りが必要な状態で3回連続ご来店された場合、次回以降のご予約をお断りする場合がございます。`
        : ""
    }

2. キャンセル・遅刻規定
• 日時変更・キャンセルは ${cancelHours}時間前までにご連絡ください。
• ${cancelHours}時間以内の直前キャンセル、無断キャンセル、15分以上の遅刻により施術不可となった場合は「${noShowFee}」を申し受けます。${
      latePickup
        ? `\n• お迎え遅延について：仕上がり連絡から2時間以上経過した場合は一時預かり料 $15、営業時間外のお迎えは30分ごとに $25 が発生します。`
        : ""
    }${
      seniorClause
        ? `\n\n3. シニア犬・持病のあるワンちゃんについて\n• 9歳以上のシニア犬や持病のある子は、仕上がりよりも体調と安全を最優先いたします。強いストレスや体調変化が見られた場合、施術を中断してお迎えをお願いすることがございます。`
        : ""
    }${
      doubleCoat
        ? `\n\n4. ダブルコート犬種の丸刈りについて\n• ポメラニアン・柴犬・ハスキー等のダブルコート犬種は、丸刈りにより毛質変化や脱毛症（アロペシア）のリスクがあるため推奨しておりません。ご希望の場合はリスクをご了承のうえご依頼ください。`
        : ""
    }

飼い主さまご署名：______________________   日付：______________________
ペットお名前 / 犬種：______________________`;
  }

  if (locale === "ko") {
    return `${name} (${loc}) — 애견미용 엉킴·노쇼 및 안전 동의서

${name}을(를) 찾아주셔서 감사합니다. 반려동물의 안전하고 스트레스 없는 미용을 위해 아래 규정을 확인해 주세요.

1. 털 엉킴(매팅) 및 안전 우선 클리핑 규정
• 가벼운 엉킴 풀기는 15분당 $${dematFee}의 추가 비용이 발생합니다.
• 피부에 밀착된 심한 엉킴을 무리하게 빗질하면 극심한 통증과 피부 손상을 유발합니다. 본 매장은 '미용 완성도보다 아이의 안전과 편안함 우선' 원칙에 따라 짧은 클리핑을 권장·진행합니다.${
      threeStrike
        ? `\n• 반복적인 심한 엉킴 제한(3회 원칙): 아이의 복지를 위해 전체 짧은 클리핑이 필요한 심한 엉킴 상태로 3회 연속 방문할 경우 향후 예약이 제한될 수 있습니다.`
        : ""
    }

2. 예약 취소 및 노쇼 규정
• 예약 변경 및 취소는 최소 ${cancelHours}시간 전까지 연락해 주셔야 합니다.
• ${cancelHours}시간 이내 취소, 노쇼 또는 15분 이상 지각으로 미용 진행이 불가한 경우 위약금(${noShowFee})이 부과됩니다.${
      latePickup
        ? `\n• 픽업 지연 안내: 미용 완료 안내 후 2시간 이상 경과 시 보호 비용 $15, 마감 시간 이후 지연 시 30분당 $25가 부과됩니다.`
        : ""
    }${
      seniorClause
        ? `\n\n3. 노령견 및 기저질환 케어 규정\n• 9세 이상 노령견 및 건강 특이사항이 있는 아이는 외형보다 안전과 컨디션이 최우선입니다. 미용 중 과도한 스트레스나 이상 징후가 보일 경우 즉시 중단하고 보호자께 연락드립니다.`
        : ""
    }${
      doubleCoat
        ? `\n\n4. 이중모 견종 짧은 클리핑 주의\n• 포메라니안, 시바, 허스키, 골든리트리버 등 이중모 견종의 짧은 클리핑은 모질 변형이나 클리퍼 증후군(탈모)을 유발할 수 있으므로 권장하지 않습니다.`
        : ""
    }

보호자 서명: ______________________   날짜: ______________________
반려동물 이름 / 견종: ______________________`;
  }

  return `${name} (${loc}) — Grooming, Matting & Cancellation Agreement

Thank you for trusting ${name} with your companion. Clear policies keep every appointment calm, safe, and transparent:

1. Matted Coat & Humanity-Over-Vanity Policy
• Light detangling is billed at $${dematFee} per 15 minutes only when it can be performed gently without pain.
• Tight, skin-level matting pulls painfully on the skin and cannot be humanely brushed out. In accordance with humanity-over-vanity grooming standards, severely matted coats require a short, safe clip-down rather than hours of stressful dematting.
• Because dense mats restrict airflow and pull skin close to clipper blades, temporary redness, irritation, or minor nicks may be revealed after mat removal. Veterinary aftercare remains the pet owner's responsibility.${
    threeStrike
      ? `\n• 3-Strike Repeat Severe Matting Policy: For the welfare of the pet and longevity of our equipment, pets arriving in severely matted condition requiring a full shave-down a third time will no longer be accepted for future bookings.`
      : ""
  }

2. Cancellation, No-Show & Late Arrival Policy
• Please provide at least ${cancelHours} hours notice to reschedule or cancel so we may offer that dedicated slot to another waitlisted pet.
• Cancellations inside ${cancelHours} hours, no-shows, or arrivals more than 15 minutes late that cannot be accommodated will incur: ${noShowFee}.${
    latePickup
      ? `\n• Timely Pickup: As a calm, appointment-only salon, pets remaining more than 2 hours after ready notification incur a $15 holding fee ($25 per 30 minutes after closing).`
      : ""
  }${
    seniorClause
      ? `\n\n3. Senior & Special-Needs Pet Care\n• Senior pets (9+ years) and pets with arthritis or medical conditions are groomed for COMFORT & HYGIENE FIRST rather than cosmetic perfection. If a groomer observes excessive stress or inability to stand comfortably, we reserve the right to pause or conclude the session early for your pet's safety.`
      : ""
  }${
    doubleCoat
      ? `\n\n4. Double-Coated Breeds Advisory\n• We strongly discourage shaving double-coated breeds (Pomeranians, Huskies, Golden Retrievers, Shibas, Samoyeds) as it can permanently alter coat texture, cause uneven regrowth, or trigger post-clipping alopecia. Owners requesting a shave-down accept full responsibility for coat changes.`
      : ""
  }

Pet Parent Signature: ______________________   Date: ______________________
Pet Name / Breed: ______________________`;
}

// The no-show fee is stored as a language-independent choice; the text inserted into the
// agreement is always in the agreement's language.
const NO_SHOW_OPTIONS = ["full", "half", "flat45"] as const;
type NoShowOption = (typeof NO_SHOW_OPTIONS)[number];

function isNoShowOption(value: string): value is NoShowOption {
  return (NO_SHOW_OPTIONS as readonly string[]).includes(value);
}

const NO_SHOW_LABELS: Record<Locale, Record<NoShowOption, string>> = {
  en: { full: "100% of booked service", half: "50% of booked service", flat45: "$45 flat fee" },
  zh: { full: "预约服务价格的100%", half: "预约服务价格的50%", flat45: "固定收费 $45" },
  ja: { full: "ご予約料金の100%", half: "ご予約料金の50%", flat45: "一律 $45" },
  ko: { full: "예약 서비스 금액의 100%", half: "예약 서비스 금액의 50%", flat45: "정액 $45" },
};

const HOURS_LABEL: Record<Locale, (h: number) => string> = {
  en: (h) => `${h} hours`,
  zh: (h) => `${h} 小时`,
  ja: (h) => `${h}時間`,
  ko: (h) => `${h}시간`,
};

/**
 * The interactive policy generator (form + live preview). The page heading, HowTo and FAQ are
 * rendered on the server by WaiverGeneratorView. Follows the URL locale via useLocale().
 */
export function WaiverGenerator() {
  const { locale, t } = useLocale();
  // Persisted per tab, so switching language (a full page load to /ja etc.) keeps the inputs.
  const [salonName, setSalonName] = useSessionState("waiver.salonName", "Kumo Pet Atelier");
  const [city, setCity] = useSessionState("waiver.city", "Vancouver, BC");
  const [cancelHours, setCancelHours] = useSessionState("waiver.cancelHours", 48);
  const [noShowKey, setNoShowKey] = useSessionState<string>("waiver.noShow", "full");
  const [dematFee, setDematFee] = useSessionState("waiver.dematFee", 20);
  const [threeStrike, setThreeStrike] = useSessionState("waiver.threeStrike", true);
  const [seniorClause, setSeniorClause] = useSessionState("waiver.seniorClause", true);
  const [doubleCoat, setDoubleCoat] = useSessionState("waiver.doubleCoat", true);
  const [latePickup, setLatePickup] = useSessionState("waiver.latePickup", true);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const noShowOption = isNoShowOption(noShowKey) ? noShowKey : "full";
  const noShowFee = NO_SHOW_LABELS[locale][noShowOption];

  const policyText = useMemo(
    () =>
      generatePolicyDocument({
        locale,
        salonName,
        city,
        cancelHours,
        noShowFee,
        dematFee,
        threeStrike,
        seniorClause,
        doubleCoat,
        latePickup,
      }),
    [
      locale,
      salonName,
      city,
      cancelHours,
      noShowFee,
      dematFee,
      threeStrike,
      seniorClause,
      doubleCoat,
      latePickup,
    ]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(policyText);
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the preview stays selectable; say so.
      setCopyFailed(true);
    }
  };

  return (
    <>
        <div className="waiver-grid">
          <div
            className="surface-card no-print"
            style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}
          >
            <div className="field">
              <label>{t.waiver.salonName}</label>
              <input
                className="input"
                value={salonName}
                onChange={(e) => setSalonName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>{t.waiver.city}</label>
              <input
                className="input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="field-grid">
              <div className="field">
                <label>{t.waiver.cancelWindow}</label>
                <select
                  className="select"
                  value={cancelHours}
                  onChange={(e) => setCancelHours(Number(e.target.value))}
                >
                  {[24, 48, 72].map((h) => (
                    <option key={h} value={h}>
                      {HOURS_LABEL[locale](h)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>{t.waiver.dematFee}</label>
                <input
                  type="number"
                  className="input"
                  value={dematFee}
                  onChange={(e) => setDematFee(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="field">
              <label>{t.waiver.noShowFee}</label>
              <select
                className="select"
                value={noShowOption}
                onChange={(e) => setNoShowKey(e.target.value)}
              >
                {NO_SHOW_OPTIONS.map((key) => (
                  <option key={key} value={key}>
                    {NO_SHOW_LABELS[locale][key]}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={threeStrike}
                  onChange={(e) => setThreeStrike(e.target.checked)}
                />
                <span>{t.waiver.includeThreeStrike}</span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={seniorClause}
                  onChange={(e) => setSeniorClause(e.target.checked)}
                />
                <span>{t.waiver.includeSenior}</span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={doubleCoat}
                  onChange={(e) => setDoubleCoat(e.target.checked)}
                />
                <span>{t.waiver.includeDoubleCoat}</span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={latePickup}
                  onChange={(e) => setLatePickup(e.target.checked)}
                />
                <span>{t.waiver.includeLatePickup}</span>
              </label>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                id="copy-waiver-btn"
                onClick={handleCopy}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? t.waiver.copied : t.waiver.copyText}
              </button>
              {copyFailed && (
                <span role="alert" style={{ fontSize: "0.85rem", color: "var(--rust)", alignSelf: "center" }}>
                  {t.waiver.copyFailed}
                </span>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                id="print-waiver-btn"
                onClick={() => window.print()}
              >
                <Printer size={15} />
                {t.waiver.printPdf}
              </button>
              <Link
                href="/intake/kumo-atelier?step=4"
                className="btn btn-accent btn-sm"
                style={{ width: "100%", marginTop: 4 }}
              >
                {locale === "zh"
                  ? "预览顾客手机在线阅读与电子签字页 →"
                  : locale === "ja"
                    ? "飼い主さまの電子署名画面をプレビュー →"
                    : locale === "ko"
                      ? "고객용 모바일 전자서명 화면 미리보기 →"
                      : "Preview Customer E-Sign Screen (Step 4) →"}
              </Link>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="policy-paper" id="generated-policy-preview">
              {policyText}
            </div>

            <div
              className="surface-muted no-print"
              style={{
                padding: "22px 26px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 16,
              }}
            >
              <div style={{ maxWidth: 460 }}>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontWeight: 600,
                  }}
                >
                  <Sparkles size={15} color="var(--accent)" />
                  {t.waiver.upgradeBannerTitle}
                </div>
                <p
                  style={{
                    fontSize: "0.86rem",
                    color: "var(--ink-secondary)",
                    marginTop: 4,
                  }}
                >
                  {t.waiver.upgradeBannerBody}
                </p>
              </div>
              <Link href="/intake/kumo-atelier?step=4" className="btn btn-accent btn-sm">
                {t.waiver.upgradeCta}
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
    </>
  );
}
