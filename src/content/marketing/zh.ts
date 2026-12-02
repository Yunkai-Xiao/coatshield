// NEEDS NATIVE-SPEAKER REVIEW
import type { MarketingContent } from "./types";

export const zh: MarketingContent = {
  entityDescription:
    "GroomShield 是宠物美容店的到店前预检链接：毛发照片预检、造型备注、疫苗记录，以及四种语言的开结与取消协议电子签署。",
  whatIsTitle: "GroomShield 是什么？",
  entityLong: [
    "GroomShield 专为精品宠物美容店和日韩精修美容店打造。预约前，宠主打开门店发送的链接，上传毛发照片、填写造型备注、登记疫苗记录，并签署门店的开结与取消协议。",
    "美容师会收到一张预检卡，包含打结预估、所需额外时间、操作注意事项和已签署的协议，可用英文、中文、日文或韩文阅读。GroomShield 与门店现有的预约软件搭配使用。",
  ],
  worksAlongside: {
    title: "与现有预约软件并行使用",
    body: "GroomShield 的设计是由店铺发给客户的独立链接，与 MoeGo、Square Appointments、Vagaro、Gingr 或 Setmore 并行使用；目前与这些产品没有数据同步或官方集成。店铺账号尚未开放，现在可以通过公开演示体验客户预检和美容师工作台。",
  },
  homeFaq: [
    {
      q: "GroomShield 是什么？",
      a: "GroomShield 是宠物美容店的到店前预检链接，提供毛发照片预检、造型备注、疫苗记录，以及四种语言的开结与取消协议电子签署。它专为精品宠物美容店和日韩精修美容店打造，帮助门店在狗狗到店前减少毛发打结带来的意外，让双方预期更清晰。",
    },
    {
      q: "GroomShield 会取代 MoeGo、Square Appointments 或 Vagaro 吗？",
      a: "不会，GroomShield 不会取代您的预约软件。它是一条在预约前发送给客户的独立链接，可与 MoeGo、Square Appointments、Vagaro、Gingr 和 Setmore 并行使用。目前它与这些产品之间没有数据同步，也没有官方集成；预约、收款和提醒仍在原有系统中完成。",
    },
    {
      q: "GroomShield 支持哪些语言？",
      a: "GroomShield 支持英文、简体中文、日文和韩文。客户预检、预设造型、预检卡和免责协议都提供四种语言，宠主和美容师可以各自用自己的语言阅读。自由填写的备注只有在接入 AI 服务后才会自动翻译。",
    },
    {
      q: "美容免责协议生成器是免费的吗？",
      a: "是的，美容免责协议生成器免费使用，且无需注册账户。输入店名、城市、取消通知时限和各项费用，选择需要的条款，然后复制文本或打印为 PDF。文本提供英文、中文、日文和韩文版本。",
    },
    {
      q: "照片打结预检是如何工作的？",
      a: "宠主在预约前上传一张毛发照片，GroomShield 会预估打结风险、可能的问题部位和所需额外时间，再由美容师在交接时当面确认。它是帮助门店预留足够时间的规划工具，而不是诊断。",
    },
    {
      q: "美容免责协议具有法律效力吗？",
      a: "美容免责协议是否具有法律效力，取决于门店所在地的法律。它的作用是记录宠主已事先被告知毛发打结、剃短、老年犬护理和取消政策等事项，并表示同意。GroomShield 的模板仅为一般性信息，不构成法律建议，请在当地进行审核。",
    },
  ],
  generatorHowTo: {
    title: "四步生成宠物美容免责协议",
    steps: [
      {
        name: "输入店名和城市",
        text: "填写需要显示在协议标题中的门店名称和所在城市。",
      },
      {
        name: "设置取消时限和费用",
        text: "选择提前通知的小时数、爽约费以及每15分钟的开结费。",
      },
      {
        name: "选择所需条款",
        text: "按需开启或关闭三次原则（重复严重板结）、老年犬护理、双层毛犬种剃毛和超时接宠条款。",
      },
      {
        name: "复制文本或打印为 PDF",
        text: "将生成的政策复制到预约消息中，或在预览中打印为 PDF。",
      },
    ],
  },
  generatorFaq: [
    {
      q: "生成的免责协议涵盖哪些内容？",
      a: "协议涵盖开结费用、严重毛结的人道剃短，以及取消、爽约和迟到，并可选加入三次原则、老年犬护理、双层毛犬种剃毛和超时接宠费等条款。每项条款都会使用您填写的店名、提前通知时限和费用。",
    },
    {
      q: "可以修改协议措辞吗？",
      a: "可以。复制生成的文本后，可在任意文档或预约工具中编辑后再使用。生成器提供的是结构清晰的起点；最终措辞应符合门店的实际做法以及所在地的规定。",
    },
    {
      q: "客户可以在线签署协议吗？",
      a: "生成器本身只生成文本，在线签署是 GroomShield 预检链接的功能。宠主在预约前用自己的语言阅读门店协议，并在手机上完成签署。演示版预检链接展示了具体流程。",
    },
  ],
  templatesIndex: {
    title: "免费宠物美容协议与政策模板",
    intro:
      "面向宠物美容店的免费模板，可直接复制使用：毛发打结与剃短免责协议、取消与爽约政策、老年犬与双层毛犬种知情同意书、完整版门店协议，以及双语版本。每份模板均提供英文、中文、日文和韩文版本。",
  },
  templateUi: {
    templateHeading: "模板正文",
    copy: "复制模板",
    copied: "已复制",
    customise: "需要修改的内容",
    faqHeading: "常见问题",
    related: "相关模板",
    ctaGenerator: "用免费生成器制作您自己的协议",
    ctaIntake: "查看宠主如何电子签署",
    updated: "最后更新",
    breadcrumbHome: "首页",
    breadcrumbTemplates: "协议模板",
    legalNote: "本模板仅为一般性信息，不构成法律建议。请根据门店所在地的法律进行审核。",
    allTemplates: "全部模板",
    versionLabel: "版本",
    copyFailed: "复制失败，请手动选中文本后复制。",
    breadcrumbLabel: "页面路径",
  },
  footer: {
    tagline: "GroomShield · 宠物美容店到店前预检与开结免责协议（EN · 中文 · 日本語 · 한국어）",
    worksWith: "可与 MoeGo、Square Appointments、Vagaro、Gingr 和 Setmore 并行使用",
    linksTitle: "探索更多",
  },
  heroAlt: "精品宠物美容店里刚完成美容的狗狗",
  generatorEyebrow: "免费店铺工具 · EN · 中文 · 日本語 · 한국어",
  freeGeneratorOffer: "免费宠物美容免责协议生成器",
  featureList: ["毛发照片打结预检", "四语造型备注", "疫苗记录核查", "美容免责协议电子签署"],
};
