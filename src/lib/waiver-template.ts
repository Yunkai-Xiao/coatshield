import { Locale } from "./types";

export interface WaiverDocumentParams {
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
  petName?: string;
  petBreed?: string;
  ownerName?: string;
  signedAt?: string;
  includeSignatureFooter?: boolean;
}

function svgSignatureDataUri(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="84" viewBox="0 0 320 84">
    <rect width="320" height="84" fill="#ffffff"/>
    <line x1="18" y1="66" x2="302" y2="66" stroke="#e4ddd3" stroke-width="1"/>
    <text x="26" y="54" font-family="Georgia, 'Times New Roman', cursive, serif" font-style="italic" font-size="28" fill="#1c1b19" transform="rotate(-2 120 50)">${escaped}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_SIGNATURES = {
  claire: svgSignatureDataUri("Claire Henderson"),
  vivian: svgSignatureDataUri("Vivian Lin"),
  minji: svgSignatureDataUri("Minji Park"),
};

export function generateSalonWaiverDocument(params: WaiverDocumentParams): string {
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
    petName,
    petBreed,
    ownerName,
    signedAt,
    includeSignatureFooter = false,
  } = params;

  const name = salonName.trim() || "Your Pet Grooming Salon";
  const loc = city.trim() || "Vancouver, BC";
  const petHeaderEn =
    petName || petBreed
      ? `\nPrepared For: ${petName || "Companion"} (${petBreed || "Pet"})${ownerName ? ` · Pet Parent: ${ownerName}` : ""}\n`
      : "";
  const petHeaderZh =
    petName || petBreed
      ? `\n适用爱宠：${petName || "宝贝"}（${petBreed || "宠物"}）${ownerName ? ` · 家长：${ownerName}` : ""}\n`
      : "";
  const petHeaderJa =
    petName || petBreed
      ? `\n対象ペット：${petName || "ワンちゃん"}（${petBreed || "ペット"}）${ownerName ? ` · 飼い主さま：${ownerName}` : ""}\n`
      : "";
  const petHeaderKo =
    petName || petBreed
      ? `\n대상 반려동물: ${petName || "아이"} (${petBreed || "반려동물"})${ownerName ? ` · 보호자: ${ownerName}` : ""}\n`
      : "";

  if (locale === "zh") {
    const footer = includeSignatureFooter
      ? `\n\n家长签名：${ownerName || "______________________"}   签署时间：${signedAt || "______________________"}`
      : "";
    return `${name}（${loc}）— 宠物美容洗护服务与开结护理协议${petHeaderZh}
感谢您选择 ${name}。为保障爱宠在洗护美容过程中的安全、舒适与透明报价，请在提交前阅读以下条款：

1. 毛发打结、开结与人道优先政策
• 轻度缠结可由美容师温和梳理，额外开结护理费为 $${dematFee} / 每15分钟。
• 当毛发存在紧贴皮肤的死结/板结（毡化）时，强行梳开会造成疼痛与应激。本着“舒适与人道优先于美观”原则，我们将采用安全短剪方案，并在施工前与您确认长度。
• 严重毛结剪除后，因长期拉扯或闷湿可能显露皮肤轻微泛红或敏感，后续护理责任由宠主承担。${
      threeStrike
        ? `\n• 重复严重板结条款（三次原则）：如同一宠物连续三次到店均处于全身严重板结需贴皮剃短状态，为保护宠物福祉，本店保留不再承接后续预约的权利。`
        : ""
    }

2. 改期、取消与准时到店政策
• 如需改期或取消，请至少提前 ${cancelHours} 小时通知门店，以便将一对一时段释放给候补客户。
• 少于 ${cancelHours} 小时临时取消、爽约或迟到超过15分钟导致无法完成服务，将按门店规定收取：${noShowFee}。${
      latePickup
        ? `\n• 准时接宠说明：完工短信发出后超过2小时未接将加收 $15 临时看护费；闭店后超时每30分钟加收 $25。`
        : ""
    }${
      seniorClause
        ? `\n\n3. 老年犬及特殊关怀条款（9岁以上）\n• 老年犬或有基础疾病的宠物全程遵循“安全与舒适第一”原则。若美容途中出现站立困难或明显紧张不适，美容师将随时暂停服务并联系家长接回。`
        : ""
    }${
      doubleCoat
        ? `\n\n4. 双层毛犬种护理提醒（如尖嘴犬/银狐、博美、柴犬、萨摩耶、金毛、柯基等）\n• 双层毛犬种不建议贴皮剃光，以免损伤底毛毛囊生长周期导致毛质改变或斑秃；本店默认推荐去底毛洗护与轮廓修整。若宠主坚持要求剃短，需自行承担毛发变化风险。`
        : ""
    }${footer}`;
  }

  if (locale === "ja") {
    const footer = includeSignatureFooter
      ? `\n\n飼い主さまご署名：${ownerName || "______________________"}   日時：${signedAt || "______________________"}`
      : "";
    return `${name}（${loc}）— トリミング施術・被毛ケア・キャンセル同意書${petHeaderJa}
${name}をご利用いただきありがとうございます。大切なご家族の安全とストレス軽減のため、以下の規約をご確認ください。

1. 毛玉ケア・負担軽減のための短め仕上げについて
• 軽度の絡まりは優しくほぐします（追加ブラッシング料金：15分あたり $${dematFee}）。
• 皮膚に密着したフェルト状の毛玉は強い痛みを伴うため、「見た目より快適さ・安全最優先」の方針に基づき、負担の少ない短め仕上げをご提案・実施いたします。${
      threeStrike
        ? `\n• 重度毛玉の繰り返し（3回規定）：重度の丸刈りが必要な状態で3回連続ご来店された場合、次回以降のご予約をお断りする場合がございます。`
        : ""
    }

2. キャンセル・遅刻規定
• 日時変更・キャンセルは ${cancelHours}時間前までにご連絡ください。
• ${cancelHours}時間以内の直前キャンセル、無断キャンセル、15分以上の遅刻は「${noShowFee}」を申し受けます。${
      latePickup
        ? `\n• お迎えについて：仕上がり連絡から2時間以上経過時は一時預かり料 $15（閉店後は30分ごとに $25）が発生します。`
        : ""
    }${
      seniorClause
        ? `\n\n3. シニア犬・体調配慮条項（9歳以上）\n• 9歳以上のシニア犬は仕上がりよりも体調と安全を最優先し、無理のない範囲で休憩を挟みながら施術いたします。`
        : ""
    }${
      doubleCoat
        ? `\n\n4. ダブルコート犬種のご案内（日本スピッツ・ポメラニアン・柴犬・サモエド等）\n• ダブルコート犬種の極端な短刈りは毛質変化や脱毛リスクがあるため推奨しておりません。ご希望の場合はリスクをご了承のうえご依頼ください。`
        : ""
    }${footer}`;
  }

  if (locale === "ko") {
    const footer = includeSignatureFooter
      ? `\n\n보호자 서명: ${ownerName || "______________________"}   서명 일시: ${signedAt || "______________________"}`
      : "";
    return `${name} (${loc}) — 애견미용 케어·엉킴 및 예약 동의서${petHeaderKo}
${name}을(를) 찾아주셔서 감사합니다. 아이의 안전하고 편안한 미용을 위해 아래 규정을 확인해 주세요.

1. 털 엉킴(매팅) 및 안전 우선 케어 규정
• 가벼운 엉킴 풀기는 15분당 $${dematFee}의 추가 케어 비용이 발생합니다.
• 피부에 밀착된 심한 엉킴은 무리한 빗질 시 통증과 피부 자극을 유발하므로, 아이의 편안함과 안전을 최우선으로 하여 짧은 클리핑으로 진행될 수 있습니다.${
      threeStrike
        ? `\n• 반복적인 심한 엉킴 제한(3회 원칙): 전체 클리핑이 필요한 심한 엉킴 상태로 3회 연속 방문 시 향후 예약이 제한될 수 있습니다.`
        : ""
    }

2. 예약 변경·취소 및 노쇼 규정
• 예약 변경 및 취소는 최소 ${cancelHours}시간 전까지 연락해 주세요.
• ${cancelHours}시간 이내 취소, 노쇼 또는 15분 이상 지각 시 매장 규정(${noShowFee})에 따른 위약금이 발생합니다.${
      latePickup
        ? `\n• 픽업 안내: 완료 연락 후 2시간 초과 시 돌봄 비용 $15, 마감 이후 30분당 $25가 추가됩니다.`
        : ""
    }${
      seniorClause
        ? `\n\n3. 노령견 안심 케어 조항 (9세 이상)\n• 노령견은 미용 완성도보다 컨디션과 안전이 최우선이며, 스트레스 징후 시 즉시 휴식 또는 중단 후 보호자께 안내드립니다.`
        : ""
    }${
      doubleCoat
        ? `\n\n4. 이중모 견종 클리핑 안내 (스피츠, 포메라니안, 시바, 사모예드, 골든리트리버 등)\n• 이중모 견종의 짧은 클리핑은 모질 손상이나 탈모 위험이 있어 가위컷/언더코트 케어를 권장하며, 짧은 클리핑 요청 시 모질 변화 가능성에 동의한 것으로 간주됩니다.`
        : ""
    }${footer}`;
  }

  const footer = includeSignatureFooter
    ? `\n\nPet Parent Signature: ${ownerName || "______________________"}   Date: ${signedAt || "______________________"}`
    : "";

  return `${name} (${loc}) — Grooming, Coat-Care & Cancellation Agreement${petHeaderEn}
Thank you for trusting ${name} with your companion. Please review our salon care agreement below before signing:

1. Coat Detangling & Humanity-Over-Vanity Policy
• Gentle brush-out and detangling is billed at $${dematFee} per 15 minutes only when it can be completed comfortably without pain.
• Tight, skin-level mats pull on delicate skin and cannot be humanely brushed out. Following humanity-over-vanity standards, severely tangled areas require a safe, comfortable shorter clip-down rather than prolonged dematting.
• Because tight mats restrict airflow and pull skin close to blades, temporary redness or preexisting irritation may be uncovered once mats are removed; veterinary aftercare remains the pet parent's responsibility.${
    threeStrike
      ? `\n• 3-Strike Repeat Severe Matting Rule: For your pet's welfare, pets arriving severely matted requiring a full shave-down three consecutive visits cannot be booked for future appointments.`
      : ""
  }

2. Cancellation, Rescheduling & Timely Arrival Policy
• Please provide at least ${cancelHours} hours notice to reschedule or cancel so we can offer your dedicated 1-on-1 slot to a waitlisted client.
• Cancellations inside ${cancelHours} hours, no-shows, or arrivals 15+ minutes late that cannot be accommodated incur: ${noShowFee}.${
    latePickup
      ? `\n• Timely Pickup: Pets remaining more than 2 hours after ready-for-pickup SMS incur a $15 comfort-holding fee ($25 per 30 minutes past closing).`
      : ""
  }${
    seniorClause
      ? `\n\n3. Senior & Special-Needs Comfort Care (9+ Years)\n• Senior pets are groomed strictly for COMFORT & SAFETY FIRST over cosmetic perfection. If your pet shows fatigue or stress while standing, our stylists will pause immediately and contact you.`
      : ""
  }${
    doubleCoat
      ? `\n\n4. Double-Coated Breeds Advisory (Spitz, Pomeranian, Samoyed, Shiba, Husky, Golden, Corgi)\n• Shaving double-coated breeds very short can permanently alter coat texture or cause uneven regrowth (post-clipping alopecia). We recommend deshedding & outline tidy trims; owners requesting a short shave accept responsibility for coat regrowth changes.`
      : ""
  }${footer}`;
}
