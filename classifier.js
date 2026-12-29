"use strict";
window.HAQQClassify = (() => {
  const norm = { أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ة: "ه", ى: "ي" };

  // Reproduce the binary TF-IDF transform used to fit the local linear SVM.
  const data = window.HAQQ_ROUTER;
  const decode = (encoded) => Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const index = new Map(data.vocab.map((w, i) => [w, i]));
  const weights = new Int8Array(decode(data.weights).buffer),
    idf = decode(data.idf);
  const scoreText = (words) => {
    const input = " " + (words.match(/[a-zא-תء-غف-ي]+/gu) || []).join(" ") + " ";
    const active = new Set();
    for (let start = 0; start < input.length; start++) {
      for (let length = 3; length <= 5 && start + length <= input.length; length++) {
        const n = index.get(input.slice(start, start + length));
        if (n !== undefined) active.add(n);
      }
    }
    if (active.size < 4) return { label: "unknown", gap: 0 };
    let length = 0;
    const scores = data.labels.map(() => 0);
    for (const n of active) {
      length += idf[n] ** 2;
      for (let j = 0; j < scores.length; j++) scores[j] += idf[n] * weights[n * scores.length + j];
    }
    const ranked = scores
      .map((value, i) => ({
        label: data.labels[i],
        score: value / (Math.sqrt(length) * data.scale) + data.bias[i],
      }))
      .sort((a, b) => b.score - a.score);
    const gap = ranked[0].score - ranked[1].score;
    return { label: gap >= 0.34 && ranked[0].score > -0.52 ? ranked[0].label : "unknown", gap };
  };
  // Match complete words to avoid unrelated substrings
  // like סים inside כרטיסים. Allow common attached articles and conjunctions.
  const terms = {
    bank: "بنك|بنكي|مصرف|مصرفي|صراف|كاسبوماط|كسبومات|ائتمان|قرض|فيزا|בנק|בנקאי|אשראי|כספומט|הלוואה|bank|credit card",
    transport:
      "باص|باصات|حافله|حافلات|قطار|مواصلات|تاكسي|را?[فڤ] كا[فڤ]|אוטובוס|אוטובוסים|רכבת|תחבורה ציבורית|רב קו|מונית|bus|train",
    telecom:
      "انترنت|النت|اتصالات|شريحه|خلوي|باقه اتصال|راوتر|واي فاي|حزمه تصفح|בזק|סלולר[ית]?|סים|אינטרנט|תקשורת|גלישה|ראוטר|wifi|internet",
    insurance: "تامين|تقاعد|تقاعدي|بوليصه|ביטוח|פוליסה|פנסיה|insurance",
    flight: "طيران|طائره|طياره|رحله جويه|اقلاع|مطار|טיס[הת]|טיסות|מטוס|תעופה|המראה|airline|flight",
    consumer:
      "اشتريت|شريت|شراء|هاتف|ايفون|جهاز|سلعه|منتج|متجر|محل|دكان|ضمان|كفاله|فاتوره|ارجاع|استرجاع|طلبيه|شحنه|מוצר|חנות|אחריות|קניתי|חשבונית|הזמנה|משלוח|refund|iphone|broken",
  };
  const rules = Object.entries(terms).map(([sector, pattern]) => [
    sector,
    new RegExp("(?:^| )(?:(?:و|ف)?(?:ب|ل|ك)?(?:ال|ل)?|ו?[בכלמהש]?[ה]?)(?:" + pattern + ")(?: |$)", "u"),
  ]);
  const onlinePurchase = /(?:اشتريت|شريت|طلبت|متجر|طلبيه|توصيل|شحنه|קניתי|הזמנתי|חנות|משלוח)/;
  const connectivity =
    /(?:مزود|باقة|باقه|اشتراك|راوتر|انقطاع|اتصالات|شريحه|ספק|גלישה|ראוטר|חבילת|ניתוק|סלולר)/;
  return (text) => {
    const words = String(text)
      .toLowerCase()
      .replace(/[أإآٱةى]/g, (c) => norm[c])
      .replace(/[\u064b-\u065f\u0670\u0640\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
    const found = rules.filter(([, re]) => re.test(words)).map(([s]) => s);
    if (
      found.includes("telecom") &&
      onlinePurchase.test(words) &&
      !connectivity.test(words) &&
      /(?:عبر|من|علي) (?:ال)?(?:انترنت|نت)|באינטרנט|דרך האינטרנט/.test(words)
    ) {
      found.splice(found.indexOf("telecom"), 1);
      if (!found.includes("consumer")) found.push("consumer");
    }

    const specific = found.filter((s) => s !== "consumer");
    if (specific.length > 1) return { sector: null, method: "ambiguous", options: specific };
    // Short generic requests and unsupported domains should not trigger a false referral.
    if (
      !found.length &&
      (/^(?:יש לי שאלה|יש לי בעיה|אני צריך עזרה|אפשר לשאול|שאלה|عندي (?:سوال|سؤال|استفسار|مشكل[هة])|ممكن مساعد[هة]|شو الاخبار|بدي اسال|مرحبا|اهلا)$/.test(
        words,
      ) ||
        /(?:الجار |الجيران|راتبي|المدرسه|الطقس|השכן|משכורת|מזג האוויר)/.test(words))
    )
      return { sector: null, method: "unknown" };
    const result = scoreText(words);
    const fault = result.label === "fault";
    const sector = fault ? "consumer" : result.label;
    if (specific.length) return { sector: specific[0], method: "keyword" };
    if (sector !== "unknown" && (!found.length || fault || result.gap > 0.8)) {
      return { sector, method: "trained", fault };
    }
    if (found.length) return { sector: found[0], method: "keyword", fault };
    return { sector: null, method: "unknown" };
  };
})();
