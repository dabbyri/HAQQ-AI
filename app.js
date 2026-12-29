"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const model = window.HAQQ_ROUTER;
  const consentGate = $("consentGate");
  const accessKey = "haqq-oss-access-consent-v2";
  const hasConsent = () => {
    try {
      return localStorage.getItem(accessKey) === "yes";
    } catch {
      return false;
    }
  };
  let allowed = hasConsent();
  const composer = document.querySelector(".composer");
  $("composeHome").append(composer);
  function status() {
    $("localStatus").textContent = T("وضع محلي", "מצב מקומי");
  }
  function gateOpen(message) {
    allowed = false;
    lock();
    document.documentElement.classList.add("haqq-locked");
    consentGate.hidden = false;
    $("gateNotice").textContent = message || "";
    consentGate.tabIndex = -1;
    consentGate.focus({ preventScroll: true });
  }
  function gateClose() {
    allowed = true;
    document.documentElement.classList.remove("haqq-locked");
    consentGate.hidden = true;
    syncComposer();
    status();
  }
  $("acceptConsent").onclick = () => {
    try {
      localStorage.setItem(accessKey, "yes");
    } catch {}
    gateClose();
  };
  $("declineConsent").onclick = () => {
    try {
      localStorage.removeItem(accessKey);
    } catch {}
    gateOpen(
      T("ما رح نفتح المساعد أو نشارك بياناتك بدون موافقتك.", "ללא אישור העוזר יישאר סגור ולא נשתף נתונים."),
    );
  };
  $("reviewConsent").onclick = () => {
    try {
      localStorage.removeItem(accessKey);
    } catch {}
    gateOpen(T("راجع إشعار الخصوصية للمتابعة.", "יש לקרוא את הודעת הפרטיות כדי להמשיך."));
  };
  window.addEventListener("storage", (e) => {
    if ((e.key === null || e.key === accessKey) && !hasConsent()) gateOpen("");
    status();
  });
  if (!model || !model.weights) {
    alert("HAQQ model missing");
    return;
  }
  let lang = "ar",
    conversation = [],
    state = null,
    selectedVault = null,
    readyKey = null,
    readySalt = "",
    readyIter = 260000,
    vaultOpen = false;
  try {
    if (localStorage.getItem("haqq_oss_lang") === "he") lang = "he";
  } catch {}
  const T = (ar, he) => (lang === "he" ? he : ar);
  const answers = {
    fault: {
      ar: "هل الجهاز تعطل من تلقاء نفسه، أم بعد سقوط أو تعرض للماء؟",
      he: "האם המכשיר התקלקל מעצמו, או לאחר נפילה/מים?",
      opts: [
        ["natural", "تعطل بدون سقوط أو بلل", "התקלקל ללא נפילה או מים"],
        ["damage", "سقط أو تعرّض للماء", "נפל או נרטב"],
        ["unknown", "لا أعرف", "לא ידוע"],
      ],
    },
    purchase: {
      ar: "هل اشتريت المنتج من متجر فعلي، أم عبر الإنترنت أو الهاتف؟",
      he: "האם המוצר נרכש בחנות, באינטרנט או בטלפון?",
      opts: [
        ["store", "محل فعلي", "חנות פיזית"],
        ["distance", "إنترنت أو هاتف", "אינטרנט או טלפון"],
        ["unknown", "لا أعرف", "לא ידוע"],
      ],
    },
    contact: {
      ar: "هل راسلت الشركة أو الجهة المسؤولة كتابةً؟",
      he: "האם פנית לעסק או לגוף האחראי בכתב?",
      opts: [
        ["yes", "نعم", "כן"],
        ["no", "لا", "לא"],
        ["unknown", "غير متأكد", "לא בטוח"],
      ],
    },
    invoice: {
      ar: "هل لديك فاتورة أو مستندات داعمة؟",
      he: "יש לך חשבונית או מסמכים תומכים?",
      opts: [
        ["yes", "نعم", "כן"],
        ["no", "لا", "לא"],
        ["unknown", "غير متأكد", "לא בטוח"],
      ],
    },
    reply: {
      ar: "هل حصلت على رد مكتوب من الجهة؟",
      he: "התקבלה תשובה בכתב?",
      opts: [
        ["yes", "نعم", "כן"],
        ["no", "لا", "לא"],
        ["unknown", "لا أعرف", "לא ידוע"],
      ],
    },
    verify: {
      ar: "هل القطاع الذي اخترناه للقضية صحيح؟",
      he: "האם תחום התיק שנבחר נכון?",
      opts: [
        ["yes", "نعم", "כן"],
        ["no", "لا، أغيّره", "לא, צריך לשנות"],
      ],
    },
  };
  const sectors = ["consumer", "bank", "transport", "telecom", "insurance", "flight"];
  const S = {
    consumer: {
      ar: "تسوق وضمان ومنتجات معيبة",
      he: "צרכנות, אחריות ומוצרים פגומים",
      url: "https://www.gov.il/he/service/filing_a_complaint_to_fair_trade_authority",
      agencyAr: "السلطة لحماية المستهلك والتجارة العادلة",
      agencyHe: "הרשות להגנת הצרכן ולסחר הוגן",
    },
    bank: {
      ar: "البنوك وبطاقات الائتمان",
      he: "בנקים וכרטיסי אשראי",
      url: "https://boi.org.il/information/public-enquiries-unit/ihaveaq/",
      agencyAr: "بنك إسرائيل — شكاوى الجمهور",
      agencyHe: "בנק ישראל — היחידה לפניות הציבור",
    },
    transport: {
      ar: "المواصلات العامة",
      he: "תחבורה ציבורית",
      url: "https://www.gov.il/he/service/complaint_about_conduct_in_public_transportation",
      agencyAr: "الهيئة القطرية للمواصلات العامة",
      agencyHe: "הרשות הארצית לתחבורה ציבורית",
    },
    telecom: {
      ar: "الاتصالات والإنترنت",
      he: "תקשורת ואינטרנט",
      url: "https://www.gov.il/he/departments/ministry_of_communications",
      agencyAr: "وزارة الاتصالات",
      agencyHe: "משרד התקשורת",
    },
    insurance: {
      ar: "التأمين والتقاعد",
      he: "ביטוח ופנסיה",
      url: "https://www.gov.il/he/pages/consumer-inquirie_guide?chapterIndex=2",
      agencyAr: "سلطة سوق المال والتأمين والادخار",
      agencyHe: "רשות שוק ההון, ביטוח וחיסכון",
    },
    flight: {
      ar: "شركات الطيران",
      he: "חברות תעופה",
      url: "https://www.gov.il/he/service/filing_a_complaint_to_fair_trade_authority",
      agencyAr: "سلطة حماية المستهلك — تحقق من الاختصاص",
      agencyHe: "הרשות להגנת הצרכן — בדיקת סמכות",
    },
  };
  const classify = window.HAQQClassify;
  function scroll() {
    requestAnimationFrame(() => {
      const target = !$("vaultPanel").hidden
        ? $("vaultPanel")
        : !$("result").hidden
          ? $("result")
          : $("quickOptions");
      if (!$("intro").hidden && $("vaultPanel").hidden) window.scrollTo(0, 0);
      else target.scrollIntoView({ block: target === $("quickOptions") ? "nearest" : "start" });
    });
  }
  function bubble(text, me = false) {
    const wrap = el("div", "bubble-wrap" + (me ? " me" : ""));
    if (!me) {
      const avatar = el("div", "avatar");
      const logo = el("img");
      logo.src = "icon.svg";
      logo.alt = "HAQQ AI";
      avatar.append(logo);
      wrap.append(avatar);
    }
    wrap.append(el("div", "bubble", text));
    $("conversation").append(wrap);
    conversation.push({ who: me ? "user" : "haqq", text });
    scroll();
  }
  function opts(options, fn) {
    $("quickOptions").replaceChildren();
    options.forEach(([value, ar, he]) => {
      const b = el("button", "choice", T(ar, he));
      b.type = "button";
      b.addEventListener("click", () => {
        fn(value, ar, he);
      });
      $("quickOptions").append(b);
    });
  }
  function updateLanguage() {
    document.documentElement.lang = lang;
    document.documentElement.dir = "rtl";
    $("arLang").classList.toggle("active", lang === "ar");
    $("heLang").classList.toggle("active", lang === "he");
    document.querySelectorAll("[data-ar]").forEach((n) => {
      if (n.dataset.he === undefined) return;
      n.textContent = T(n.dataset.ar, n.dataset.he);
    });
    document
      .querySelectorAll("[data-ar-placeholder]")
      .forEach((n) => (n.placeholder = T(n.dataset.arPlaceholder, n.dataset.hePlaceholder)));
    for (const code of ["ar", "he"]) {
      for (const prefix of ["gate", ""]) {
        const button = $(prefix + code + "Lang");
        button.classList.toggle("active", lang === code);
        button.setAttribute("aria-pressed", String(lang === code));
      }
    }
    for (const [id, ar, he] of [
      ["openSidebar", "فتح القائمة", "פתיחת תפריט"],
      ["closeSidebar", "إغلاق القائمة", "סגירת תפריט"],
      ["mobileNewChat", "محادثة جديدة", "שיחה חדשה"],
      ["prompt", "وصف المشكلة", "תיאור הבעיה"],
      ["send", "ابدأ", "התחלה"],
      ["closeSources", "إغلاق", "סגירה"],
      ["closeVault", "إغلاق", "סגירה"],
    ])
      $(id).setAttribute("aria-label", T(ar, he));
    $("gateNotice").textContent = "";
    if (state) rebuild();
    if (!$("vaultPanel").hidden) openVault();
    status();
    try {
      localStorage.setItem("haqq_oss_lang", lang);
    } catch {}
  }
  const setLang = (l) => {
    if (l !== lang) {
      lang = l;
      updateLanguage();
    }
  };
  $("gatearLang").onclick = () => setLang("ar");
  $("gateheLang").onclick = () => setLang("he");
  $("arLang").addEventListener("click", () => setLang("ar"));
  $("heLang").addEventListener("click", () => setLang("he"));
  const factLabels = {
    invoice: ["مستندات داعمة", "מסמכים"],
    purchase: ["طريقة الشراء", "אופן הרכישה"],
    fault: ["سبب العطل", "סיבת התקלה"],
    contact: ["مراسلة خطّية", "פנייה בכתב"],
    reply: ["ردّ مكتوب", "תשובה בכתב"],
  };
  function advance() {
    state.sequence = questionsFor(state.sector).filter((key) => !state.answers[key]);
    state.index = 0;
    state.stage = "ask";
    renderQuestion();
  }
  function inferredAnswers() {
    const extracted = window.HAQQFacts.read(state.problem).facts;
    return Object.fromEntries(
      questionsFor(state.sector)
        .filter((k) => extracted[k])
        .map((k) => [k, extracted[k]]),
    );
  }
  function showFacts() {
    const known = (state.review ??= inferredAnswers());
    if (!Object.keys(known).length) return;
    const box = el("section", "facts");
    box.append(
      el("strong", "", T("هيك فهمت من وصفك", "מה הבנתי מהתיאור שלך")),
      el(
        "small",
        "",
        T("راجع التفاصيل قبل تأكيد المجال. بتقدر تغيّر أي جواب.", "אפשר לתקן כל תשובה לפני אישור התחום."),
      ),
    );
    for (const key of Object.keys(known)) {
      const row = el("label", "fact-row");
      const select = el("select");
      for (const [value, ar, he] of [...answers[key].opts, ["", "اسألني لاحقًا", "לשאול בהמשך"]]) {
        const opt = el("option", "", T(ar, he));
        opt.value = value;
        opt.selected = value === known[key];
        select.append(opt);
      }
      select.onchange = () => {
        known[key] = select.value;
        if (key === "contact" && select.value !== "yes") delete known.reply;
        if (key === "contact") rebuild();
      };
      row.append(el("span", "", T(...factLabels[key])), select);
      box.append(row);
    }
    $("conversation").append(box);
  }
  function askSectorConfirmation() {
    state.stage = "confirm";
    showFacts();
    progress();
    opts(
      [
        ["yes", "نعم، صحيح", "כן, נכון"],
        ["no", "لا، أغيّره", "לא, לשנות"],
      ],
      (answer, ar, he) => {
        bubble(T(ar, he), true);
        if (answer === "yes") {
          state.answers = Object.fromEntries(Object.entries(state.review).filter(([, v]) => v));
          document.querySelector(".facts")?.remove();
          advance();
        } else {
          state.stage = "choose";
          state.review = null;
          document.querySelector(".facts")?.remove();
          bubble(T("اختر التصنيف الصحيح:", "בחרו את התחום הנכון:"));
          showSectorChoices();
        }
      },
    );
  }
  // Responsive workspace shell
  const sidebar = $("sidebar"),
    backdrop = $("sidebarBackdrop"),
    menuButton = $("openSidebar");
  function closeMenu() {
    sidebar.classList.remove("open");
    backdrop.classList.remove("visible");
    menuButton.setAttribute("aria-expanded", "false");
  }
  function openMenu() {
    sidebar.classList.add("open");
    backdrop.classList.add("visible");
    menuButton.setAttribute("aria-expanded", "true");
  }
  menuButton.onclick = () => (sidebar.classList.contains("open") ? closeMenu() : openMenu());
  $("closeSidebar").onclick = closeMenu;
  backdrop.onclick = closeMenu;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sidebar.classList.contains("open")) closeMenu();
  });
  $("mobileNewChat").onclick = () => {
    newChat();
    closeMenu();
  };
  for (const id of ["newChat", "openVault", "showSources"]) {
    $(id).addEventListener("click", closeMenu);
  }
  function syncComposer() {
    const field = $("prompt");
    field.style.height = "auto";
    field.style.height = Math.min(field.scrollHeight, 180) + "px";
    $("send").disabled = !field.value.trim();
  }
  $("prompt").addEventListener("input", syncComposer);
  syncComposer();
  function newChat() {
    $("intro").hidden = false;
    $("conversation").replaceChildren();
    $("quickOptions").replaceChildren();
    $("result").hidden = true;
    $("result").replaceChildren();
    lock();
    $("progress").hidden = true;
    $("composeHome").append(composer);
    composer.hidden = false;
    $("vaultPanel").hidden = true;
    conversation = [];
    state = null;
    $("prompt").value = "";
    syncComposer();
    scroll();
  }
  $("newChat").onclick = newChat;
  function showSectorChoices() {
    progress();
    $("quickOptions").replaceChildren();
    const choices = state.candidates?.length ? state.candidates : sectors;
    const arr = choices.map((s) => [s, S[s].ar, S[s].he]);
    if (choices !== sectors) arr.push(["other", "مجال آخر", "תחום אחר"]);
    opts(arr, (s) => {
      if (s === "other") {
        state.candidates = [];
        showSectorChoices();
        return;
      }
      state.sector = s;
      state.answers = {};
      state.review = null;
      state.candidates = [];
      if (Object.keys(inferredAnswers()).length) {
        confirmation();
        return;
      }
      bubble(T("تمام، سنراجع: ", "נבדוק את התחום: ") + S[s][lang]);
      advance();
    });
  }
  function questionsFor(sector) {
    const order =
      sector === "consumer"
        ? ["invoice", "fault", "purchase", "contact", "reply"]
        : sector === "transport"
          ? ["invoice", "contact"]
          : ["contact", "reply", "invoice"];
    return order.filter((k) => k !== "fault" || isFault(state.problem));
  }
  function isFault(text) {
    const f = window.HAQQFacts.read(text);
    return f.defective || (!f.missing && classify(text).fault === true);
  }
  function choosePrompt() {
    if (state.candidates?.length)
      return T("ذكرت أكثر من جهة. لمين بدك توجّه الرسالة أولًا؟", "הוזכרו כמה גופים. למי תרצו לפנות תחילה?");
    return T(
      "مش واضح أي مجال مناسب. إذا مشكلتك ضمن هالمجالات، اختَر الأقرب.",
      "התחום לא ברור. אם הפנייה מתאימה לאחד התחומים, בחרו את הקרוב ביותר.",
    );
  }
  function progress() {
    const bar = $("progress");
    bar.hidden = false;
    bar.replaceChildren();
    const step = { choose: 0, confirm: 0, ask: 1, report: 2 }[state.stage];
    [T("المجال", "תחום"), T("التفاصيل", "פרטים"), T("الخطة والرسالة", "תוכנית ומכתב")].forEach((label, i) => {
      const node = el("span", i <= step ? "done" : "", label);
      if (i === step) node.setAttribute("aria-current", "step");
      bar.append(node);
    });
  }
  function confirmation() {
    bubble(
      T("المجال المقترح هو ", "התחום המוצע הוא ") +
        S[state.sector][lang] +
        ". " +
        T("هل هذا صحيح؟", "האם זה נכון?"),
    );
    askSectorConfirmation();
  }
  function rebuild() {
    $("conversation").replaceChildren();
    conversation = [];
    $("quickOptions").replaceChildren();
    bubble(state.problem, true);
    if (state.stage === "confirm") {
      confirmation();
      return;
    }
    if (state.stage === "choose") {
      bubble(choosePrompt());
      showSectorChoices();
      return;
    }
    bubble(S[state.sector][lang]);
    for (const key of state.sequence.slice(0, state.index)) {
      if (key === "reply" && state.answers.contact !== "yes") continue;
      const option = answers[key]?.opts.find((item) => item[0] === state.answers[key]);
      if (option) {
        bubble(answers[key][lang]);
        bubble(T(option[1], option[2]), true);
      }
    }
    if (state.stage === "report") finish();
    else renderQuestion();
  }
  function begin(text) {
    if (!allowed) {
      gateOpen("");
      return;
    }
    if (!text.trim()) return;
    newChat();
    $("intro").hidden = true;
    bubble(text, true);
    const prediction = classify(text);
    state = {
      problem: text,
      sector: prediction.sector,
      candidates: prediction.options || [],
      method: prediction.method,
      answers: {},
      sequence: [],
      index: 0,
      stage: "choose",
      drafts: {},
      draftLang: lang,
    };
    if (!prediction.sector) {
      bubble(choosePrompt());
      showSectorChoices();
      return;
    }
    confirmation();
  }
  function renderQuestion() {
    if (!state || state.stage !== "ask") return;
    if (state.index >= state.sequence.length) {
      finish();
      return;
    }
    const key = state.sequence[state.index];
    if (key === "reply" && state.answers.contact !== "yes") {
      state.answers.reply = "unknown";
      state.index++;
      renderQuestion();
      return;
    }
    progress();
    const question = answers[key];
    bubble(question[lang]);
    opts(question.opts, (v, ar, he) => {
      bubble(T(ar, he), true);
      state.answers[key] = v;
      state.index++;
      $("quickOptions").replaceChildren();
      renderQuestion();
    });
    const back = el("button", "choice back", T("رجوع", "חזרה"));
    back.onclick = () => {
      if (state.index === 0) {
        state.stage = "choose";
        state.answers = {};
        state.review = null;
      } else {
        do {
          state.index--;
        } while (
          state.index > 0 &&
          state.sequence[state.index] === "reply" &&
          state.answers.contact !== "yes"
        );
        for (const key of state.sequence.slice(state.index)) delete state.answers[key];
      }
      rebuild();
    };
    $("quickOptions").append(back);
  }
  function finish() {
    state.stage = "report";
    progress();
    $("quickOptions").replaceChildren();
    renderReport();
    scroll();
  }
  function planText() {
    const p = state.problem,
      s = state.sector,
      a = state.answers;
    const steps = [
      a.invoice === "yes"
        ? T(
            "احتفظ بنسخة من المستندات ورتّب المراسلات حسب التاريخ.",
            "שמרו עותק של המסמכים וסדרו את ההתכתבויות לפי תאריך.",
          )
        : T(
            "دوّن تاريخ الواقعة وأسماء الجهات التي تواصلت معها.",
            "רשמו את תאריך המקרה ואת הגופים שאליהם פניתם.",
          ),
    ];
    if (a.contact === "no")
      steps.push(
        T(
          "راسل الشركة أو البائع كتابيًا واطلب الحل المناسب، مع الاحتفاظ بإثبات الإرسال.",
          "פנו בכתב לעסק ובקשו פתרון; שמרו אישור משלוח.",
        ),
      );
    else if (a.contact === "yes" && a.reply === "yes")
      steps.push(
        T("راجع رد الجهة واحفظه، وحدّد مواضع الخلاف.", "בדקו את תשובת הגוף, שמרו אותה וציינו את המחלוקת."),
      );
    else
      steps.push(
        T(
          "وثّق جميع محاولات التواصل، واحفظ رقم الشكوى وتاريخ المراسلة.",
          "תעדו כל פנייה ושמרו מספר פנייה ומועד.",
        ),
      );
    const warnings = [];
    const details = window.HAQQFacts.read(p);
    if (s === "consumer" && details.charge)
      steps.push(
        T(
          "وثّق مشكلة الشحن وتاريخ ظهورها، واطلب تقرير فحص مكتوبًا من مركز الخدمة.",
          "תעדו את בעיית הטעינה ומתי החלה ובקשו דו״ח בדיקה כתוב ממרכז השירות.",
        ),
      );
    if (s === "bank" && details.twice)
      steps.push(
        T(
          "قارن تاريخ الحركتين والمبلغ واسم الجهة، واطلب من البنك توضيح حالة كل حركة.",
          "השוו את התאריכים, הסכומים ושם העסק ובקשו מהבנק להבהיר את מצב כל חיוב.",
        ),
      );
    switch (s) {
      case "consumer":
        if (a.fault) {
          steps.push(
            T(
              "اطلب فحص المنتج والضمان عند البائع أو المستورد المسؤول، ثم تابع عبر سلطة حماية المستهلك إذا كان الموضوع ضمن اختصاصها.",
              "בקשו בדיקה במסגרת אחריות אצל המוכר או היבואן האחראי; אפשר לבדוק תלונה לרשות להגנת הצרכן.",
            ),
          );
          warnings.push(
            T(
              "العطل المبكر لا يضمن تلقائيًا رد المبلغ. تحقق من شروط الضمان، سبب العطل وطريقة البيع.",
              "תקלה סמוך לרכישה אינה מקנה אוטומטית החזר כספי. יש לבדוק אחריות, סיבת התקלה ואופן הרכישה.",
            ),
          );
          if (a.fault === "damage")
            warnings.push(
              T(
                "السقوط أو البلل قد يؤثران على تغطية الضمان.",
                "נפילה או מים עשויים להשפיע על הכיסוי באחריות.",
              ),
            );
        } else
          steps.push(
            T(
              "حدّد ما تطلبه من المتجر وأرفق تأكيد الطلب وأي شروط مكتوبة للبيع أو التوصيل.",
              "פרטו מה אתם מבקשים מהעסק וצרפו אישור הזמנה ותנאי מכירה או משלוח בכתב.",
            ),
          );
        if (a.purchase === "distance")
          steps.push(
            T(
              "تحقق أيضًا من قواعد إلغاء صفقة البيع عن بُعد، والمواعيد والاستثناءات.",
              "בדקו גם כללי ביטול עסקת מכר מרחוק, מועדים וחריגים.",
            ),
          );
        break;
      case "bank":
        steps.push(
          T(
            "ابدأ بوحدة شكاوى الجمهور لدى البنك أو شركة بطاقة الائتمان ثم راجع بنك إسرائيل إذا لم تُحل الشكوى.",
            "פנו תחילה לנציב פניות הציבור בבנק או בחברת האשראי, ובהמשך לבנק ישראל לפי הצורך.",
          ),
        );
        warnings.push(
          T(
            "في العمليات غير المصرح بها، اتصل فورًا بالبنك لحماية الحساب ولا تشارك أرقام البطاقة الكاملة.",
            "בפעולה לא מורשית פנו מיד לבנק ואל תשתפו מספר כרטיס מלא.",
          ),
        );
        break;
      case "transport":
        steps.push(
          T(
            "سجّل رقم الخط أو التذكرة، الوقت والمحطة، ثم راجع نموذج شكوى النقل العام.",
            "רשמו מספר קו/כרטיס, שעה ותחנה, ובדקו טופס תלונה לתחבורה ציבורית.",
          ),
        );
        warnings.push(
          T(
            "هناك مواعيد وشروط لتقديم شكاوى النقل؛ الهيئة التنظيمية لا تمنح تعويضًا ماليًا مباشرًا.",
            "יש מועדים ותנאים לתלונות תחבורה; הרשות אינה פוסקת פיצוי כספי ישיר.",
          ),
        );
        break;
      case "telecom":
        steps.push(
          T(
            "احتفظ بعقد الباقة والفواتير، وتوجه إلى شركة الاتصالات ثم راجع وزارة الاتصالات.",
            "שמרו חוזה וחשבוניות, פנו לספק ואחר כך בדקו את משרד התקשורת.",
          ),
        );
        break;
      case "insurance":
        steps.push(
          T(
            "راجع شروط البوليصة وخطاب الرفض ثم تحقق من قناة شكاوى سلطة سوق المال.",
            "בדקו פוליסה ודחייה ואז את מסלול התלונה ברשות שוק ההון.",
          ),
        );
        warnings.push(
          T(
            "لا يمكن تحديد استحقاق التغطية دون قراءة شروط البوليصة والاستثناءات.",
            "לא ניתן לקבוע זכאות ללא תנאי הפוליסה והחריגים.",
          ),
        );
        break;
      case "flight":
        steps.push(
          T(
            "وثّق رقم الرحلة وتاريخها والمسار وسبب التأخير أو الإلغاء، ثم راسل شركة الطيران.",
            "תעדו מספר טיסה, תאריך, מסלול וסיבת עיכוב/ביטול ופנו לחברת התעופה.",
          ),
        );
        warnings.push(
          T(
            "تختلف التعويضات حسب المسار والتواريخ والظروف؛ رابط حماية المستهلك لا يعني أن كل نزاع طيران ضمن اختصاصها.",
            "פיצויים תלויים במסלול ובנסיבות; קישור הרשות אינו מבטיח סמכות לכל תלונת טיסה.",
          ),
        );
        break;
    }
    const missing = [];
    if (a.invoice === "no")
      missing.push(T("حاول الحصول على إثبات عملية الشراء أو المعاملة.", "נסו להשיג אסמכתת רכישה או עסקה."));
    if (a.invoice === "unknown")
      missing.push(T("تحقق من توفر إيصالات أو اتفاقية أو رسائل الطلب.", "בדקו קבלות, חוזה או הודעות עסקה."));
    if (a.fault === "unknown" && s === "consumer")
      missing.push(T("سبب العطل غير واضح؛ يلزم فحص فني.", "סיבת התקלה אינה ברורה; נדרשת בדיקה מקצועית."));
    missing.push(
      T(
        "الموعد الدقيق، وتفاصيل العقد، وطبيعة العلاقة التجارية قد تغيّر النتيجة.",
        "מועד מדויק, תנאי העסקה ופרטי ההתקשרות עשויים לשנות את המסקנה.",
      ),
    );
    return { steps, warnings, missing };
  }
  function letterText(code) {
    const L = (ar, he) => (code === "he" ? he : ar);
    const requests = {
      consumer: state.answers.fault
        ? L(
            "أطلب فحص المنتج وتوضيح خيارات الإصلاح أو الاستبدال.",
            "אבקש לבדוק את המוצר ולפרט את אפשרויות התיקון או ההחלפה.",
          )
        : L("أطلب مراجعة الطلب وتوضيح الحلول الممكنة.", "אבקש לבדוק את ההזמנה ולפרט את הפתרונות האפשריים."),
      bank: L(
        "أطلب مراجعة العملية وتوضيح أساس الخصم وتصحيح أي خطأ.",
        "אבקש לבדוק את הפעולה, לפרט את בסיס החיוב ולתקן כל טעות.",
      ),
      telecom: L(
        "أطلب مراجعة الخدمة والفوترة مقابل شروط الباقة.",
        "אבקש לבדוק את השירות והחיובים מול תנאי החבילה.",
      ),
      transport: L(
        "أطلب التحقق من تفاصيل الرحلة وإبلاغي بنتائج الفحص.",
        "אבקש לבדוק את פרטי הנסיעה ולעדכן אותי בממצאים.",
      ),
      flight: L(
        "أطلب التحقق من تفاصيل الحجز وتوضيح الخيارات المتاحة لي.",
        "אבקש לבדוק את פרטי ההזמנה ולפרט את האפשרויות העומדות לרשותי.",
      ),
      insurance: L(
        "أطلب توضيح قراركم والإشارة إلى البنود ذات الصلة.",
        "אבקש לנמק את החלטתכם ולהפנות לסעיפים הרלוונטיים.",
      ),
    };
    const a = state.answers;
    const f = window.HAQQFacts.read(state.problem);
    const otherLanguage = code === "he" ? /[ء-ي]/.test(state.problem) : /[א-ת]/.test(state.problem);
    const body = otherLanguage
      ? window.HAQQFacts.summary(state.problem, state.sector, a, code)
      : state.problem
          .replace(/(?:شو (?:بقدر اعمل|بقدر أعمل|الحل|اعمل|أعمل|بعمل)|מה (?:לעשות|עושים))\s*[؟?]\s*$/u, "")
          .trim();
    if (state.sector === "bank" && f.twice)
      requests.bank = L(
        "أطلب فحص الحركتين وإلغاء أي خصم مكرّر بعد التحقّق.",
        "אבקש לבדוק את שתי הפעולות ולבטל כל חיוב כפול שיימצא.",
      );
    if (state.sector === "consumer" && f.missing && !a.fault)
      requests.consumer = L(
        "أطلب تتبّع الشحنة وتحديد موعد تسليم واضح أو توضيح خيارات استرداد المبلغ.",
        "אבקש לאתר את המשלוח ולהודיע על מועד אספקה או לפרט אפשרויות להחזר.",
      );
    if (state.sector === "telecom" && /الغيت|ألغيت|لغيت|فصلت|ניתוק|ביטלתי/.test(state.problem))
      requests.telecom = L(
        "أطلب التحقّق من موعد إلغاء الخدمة ومراجعة كل خصم لاحق له.",
        "אבקש לאמת את מועד ביטול השירות ולבדוק את החיובים שלאחריו.",
      );
    return [
      L("إلى [اسم الجهة]", "לכבוד [שם הגוף]"),
      L("الموضوع — طلب مراجعة بخصوص ", "הנדון — בקשה לבירור בנושא ") + S[state.sector][code],
      L("تحية طيبة،", "שלום רב,"),
      body,
      a.contact === "yes" && (otherLanguage || !f.facts.contact)
        ? L("سبق أن تواصلت معكم خطيًا.", "כבר פניתי אליכם בכתב.")
        : "",
      a.reply === "yes"
        ? L("أطلب إعادة النظر في ردّكم.", "אבקש לבחון מחדש את תשובתכם.")
        : a.reply === "no" && (otherLanguage || !f.facts.reply)
          ? L("لم يصلني ردّ خطي بعد.", "טרם קיבלתי מענה בכתב.")
          : "",
      requests[state.sector],
      L("أرجو تزويدي بردّ مكتوب ورقم مرجعي للمتابعة.", "אבקש לקבל תשובה בכתב ומספר פנייה למעקב."),
      L("مع الشكر،\n[الاسم]", "בברכה,\n[שם מלא]"),
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  function card(title) {
    const box = el("section", "result-card");
    box.append(el("h3", "", title));
    $("result").append(box);
    return box;
  }
  function lines(parent, texts, ordered = false) {
    const list = el(ordered ? "ol" : "ul");
    texts.forEach((t) => list.append(el("li", "", t)));
    parent.append(list);
  }
  function renderReport() {
    $("result").hidden = false;
    $("result").replaceChildren();
    const s = S[state.sector];
    const plan = planText();
    const intro = el("div", "result-head");
    intro.append(el("h2", "", s[lang]));
    intro.append(
      el(
        "p",
        "",
        T(
          "هذه إرشادات أولية مبنية على نوع المشكلة وإجاباتك. لا تحدد وحدها الحق القانوني أو نتيجة الشكوى.",
          "אלו המלצות ראשוניות לפי תחום המקרה והתשובות. הן אינן קובעות זכאות משפטית או תוצאה.",
        ),
      ),
    );
    $("result").append(intro);
    lines(card(T("ماذا تعمل الآن؟", "מה עושים עכשיו?")), plan.steps, true);
    if (plan.warnings.length) {
      const w = card(T("تنبيهات مهمة", "אזהרות חשובות"));
      lines(w, plan.warnings);
    }
    const m = card(T("معلومات لازم تتحقق منها", "מידע שצריך לבדוק"));
    lines(m, plan.missing);
    const source = card(T("الجهة الرسمية / الرابط", "הגוף הרשמי / קישור"));
    const link = el("a", "source");
    link.href = s.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const l = el("span");
    l.append(el("strong", "", lang === "he" ? s.agencyHe : s.agencyAr));
    l.append(
      el(
        "small",
        "",
        T("افتح المصدر الرسمي بنفسك وتأكد من شروط التقديم.", "פתחו את המקור הרשמי ובדקו את תנאי ההגשה."),
      ),
    );
    l.append(el("em", "", new URL(s.url).hostname));
    link.append(l, el("strong", "", "↗"));
    source.append(link);
    const draft = card(T("مسوّدة الشكوى", "טיוטת הפנייה"));
    const tabs = el("div", "lang");
    const note = el("p", "muted");
    const ta = el("textarea", "letter");
    ta.dir = "rtl";
    ta.rows = 13;
    ta.setAttribute("aria-label", T("نص الرسالة", "תוכן המכתב"));
    function draftNote() {
      const mixed = state.draftLang === "he" ? /[ء-ي]/.test(ta.value) : /[\u0590-\u05ff]/.test(ta.value);
      const cross = state.draftLang === "he" ? /[ء-ي]/.test(state.problem) : /[א-ת]/.test(state.problem);
      if (cross && !mixed) {
        note.textContent = T(
          "هذه خلاصة للتفاصيل اللي تعرّفنا عليها، مش ترجمة كاملة. قارنها بالأصل وأكمل أي تفاصيل ناقصة.",
          "זהו סיכום של פרטים שזוהו, לא תרגום מלא. השוו למקור והשלימו פרטים חסרים.",
        );
        return;
      }
      note.textContent = mixed
        ? T(
            "أبقينا وصفك بلغته الأصلية. ترجم الجزء المطلوب وراجع البيانات بين الأقواس قبل الإرسال.",
            "התיאור נשמר בשפת המקור. תרגמו את הקטע הנדרש ובדקו את הפרטים בסוגריים לפני השליחה.",
          )
        : T(
            "عدّل النص وأكمل البيانات بين الأقواس قبل الإرسال. لكل لغة مسوّدة مستقلة.",
            "ערכו את הטקסט והשלימו את הפרטים בסוגריים. לכל שפה טיוטה נפרדת.",
          );
    }
    function showDraft(code) {
      state.draftLang = code;
      ta.lang = code;
      ta.value = state.drafts[code] ?? letterText(code);
      for (const b of tabs.children) {
        b.classList.toggle("active", b.lang === code);
        b.setAttribute("aria-pressed", String(b.lang === code));
      }
      draftNote();
    }
    for (const code of ["ar", "he"]) {
      const btn = el("button", "", code === "ar" ? "العربية" : "עברית");
      btn.lang = code;
      btn.onclick = () => showDraft(code);
      tabs.append(btn);
    }
    ta.oninput = () => {
      state.drafts[state.draftLang] = ta.value;
      draftNote();
    };
    showDraft(state.draftLang);
    const original = el("details", "original");
    original.append(
      el("summary", "", T("عرض وصفك الأصلي", "הצגת התיאור המקורי")),
      el("p", "", state.problem),
    );
    draft.append(tabs, note, original, ta);
    const buttons = el("div", "report-cta");
    const copy = el("button", "btn", T("نسخ الرسالة", "העתקת המכתב"));
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(ta.value);
        toast(T("تم نسخ الرسالة", "המכתב הועתק"));
      } catch {
        toast(T("تعذّر النسخ", "ההעתקה נכשלה"));
      }
    };
    const dl = el("button", "btn light", T("تنزيل الخطة والرسالة", "הורדת התוכנית והמכתב"));
    dl.onclick = () =>
      saveFile(
        "HAQQ-" + state.draftLang + ".txt",
        "\ufeff" +
          [s[lang], ...plan.steps, ...plan.warnings, ...plan.missing, s.url, note.textContent, ta.value].join(
            "\n\n",
          ),
      );
    const print = el("button", "btn light", T("طباعة الرسالة", "הדפסת המכתב"));
    print.onclick = () => {
      const page = el("article", "print-letter", ta.value);
      page.lang = state.draftLang;
      document.body.append(page);
      window.print();
      page.remove();
    };
    const save = el("button", "btn light", T("حفظ القضية مشفّرة", "שמירה מוצפנת של התיק"));
    save.onclick = () => {
      if (!crypto?.subtle || !crypto.randomUUID) {
        toast(T("تحتاج الخزنة إلى اتصال HTTPS أو تشغيل محلي.", "הכספת דורשת HTTPS או הרצה מקומית."));
        return;
      }
      selectedVault = {
        id: state.id ?? crypto.randomUUID(),
        drafts: { ...state.drafts },
        draftLang: state.draftLang,
        problem: state.problem,
        sector: state.sector,
        answers: state.answers,
        created: new Date().toISOString(),
      };
      openVault();
    };
    buttons.append(copy, dl, print, save);
    draft.append(buttons);
    $("result").append(
      el(
        "p",
        "fine",
        T(
          "لا نرسل أي رسالة أو مستند. النموذج صغير ومصنف للقطاعات؛ راجع مصدر القانون والجهة قبل تقديم شكوى.",
          "אין שליחה אוטומטית של מסמכים או תלונות. זהו מודל קטן לסיווג תחומים, ויש לבדוק את המקור הרשמי.",
        ),
      ),
    );
    scroll();
  }
  function saveFile(filename, text, mime = "text/plain;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = el("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
  function toast(message) {
    document.querySelector(".toast")?.remove();
    const n = el("div", "toast", message);
    n.setAttribute("role", "status");
    document.body.append(n);
    setTimeout(() => n.remove(), 3200);
  }
  function sendText() {
    if (!allowed) {
      gateOpen("");
      return;
    }
    const text = $("prompt").value.trim();
    if (!text) return;
    if (state && ["ask", "confirm", "choose"].includes(state.stage)) {
      toast(T("اختر إجابة من الأزرار، أو افتح محادثة جديدة.", "בחרו תשובה דרך הכפתורים או פתחו שיחה חדשה."));
      return;
    }
    begin(text);
  }
  $("send").onclick = sendText;
  $("prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      sendText();
    }
  });
  $("samplePhone").onclick = () =>
    begin(
      T(
        "اشتريت آيفون جديد قبل أسبوع وبعد يومين تعطّل من تلقاء نفسه والمحل يرفض إصلاحه. لدي فاتورة.",
        "קניתי אייפון חדש לפני שבוע, אחרי יומיים הוא הפסיק לפעול והחנות מסרבת לתקן. יש לי חשבונית.",
      ),
    );
  $("sampleBank").onclick = () =>
    begin(
      T(
        "البنك خصم مبلغًا من حسابي مرتين عن نفس العملية ورفض إرجاع المال.",
        "הבנק חייב אותי פעמיים בגין אותה עסקה ומסרב להחזיר את הכסף.",
      ),
    );
  $("sampleBus").onclick = () =>
    begin(
      T(
        "الباص لم يتوقف في المحطة رغم أنني كنت أنتظر ودفعت ثمن التذكرة.",
        "האוטובוס לא עצר בתחנה למרות שהמתנתי ורכשתי כרטיס.",
      ),
    );
  $("showSources").onclick = () => {
    $("sourceList").replaceChildren();
    for (const s of Object.values(S)) {
      const a = el("a", "source");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      const col = el("span");
      col.append(el("strong", "", s[lang]), el("small", "", T(s.agencyAr, s.agencyHe)));
      a.append(col, el("strong", "", "↗"));
      $("sourceList").append(a);
    }
    $("sourcesPanel").showModal();
  };
  // Encrypted-only case vault. The chat itself stays only in memory until the user explicitly saves it.
  const encoder = new TextEncoder(),
    decoder = new TextDecoder();
  const to64 = (bytes) => {
    const arr = new Uint8Array(bytes);
    let str = "";
    for (let i = 0; i < arr.length; i += 16000) str += String.fromCharCode(...arr.slice(i, i + 16000));
    return btoa(str);
  };
  const from64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
  const dbOpen = () =>
    new Promise((resolve, reject) => {
      const r = indexedDB.open("haqq-oss-local-v1", 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("store");
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  async function getVault() {
    const db = await dbOpen();
    return new Promise((resolve, reject) => {
      const q = db.transaction("store", "readonly").objectStore("store").get("vault");
      q.onsuccess = () => {
        db.close();
        resolve(q.result);
      };
      q.onerror = () => {
        db.close();
        reject(q.error);
      };
    });
  }
  async function putVault(v) {
    const db = await dbOpen();
    return new Promise((resolve, reject) => {
      const t = db.transaction("store", "readwrite");
      t.objectStore("store").put(v, "vault");
      t.oncomplete = () => {
        db.close();
        resolve();
      };
      t.onerror = () => {
        db.close();
        reject(t.error);
      };
    });
  }
  async function derive(pass, salt, iterations) {
    const raw = await crypto.subtle.importKey("raw", encoder.encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: from64(salt), hash: "SHA-256", iterations },
      raw,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }
  async function encrypt(v, k, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, encoder.encode(JSON.stringify(v)));
    return { format: 1, salt, iterations: readyIter, iv: to64(iv), cipher: to64(cipher) };
  }
  async function decrypt(v, k) {
    const cipher = await crypto.subtle.decrypt({ name: "AES-GCM", iv: from64(v.iv) }, k, from64(v.cipher));
    const parsed = JSON.parse(decoder.decode(cipher));
    if (
      !parsed ||
      !Array.isArray(parsed.cases) ||
      !parsed.cases.every(
        (c) =>
          c &&
          typeof c.problem === "string" &&
          sectors.includes(c.sector) &&
          c.answers &&
          typeof c.answers === "object" &&
          (!c.drafts ||
            ["ar", "he"].every((l) => c.drafts[l] === undefined || typeof c.drafts[l] === "string")),
      )
    )
      throw Error("invalid vault");
    return parsed;
  }
  async function saveCases(cases) {
    const key = readyKey;
    if (!vaultOpen || !key) throw Error("locked");
    const data = { ...vaultOpen, cases };
    const record = await encrypt(data, key, readySalt);
    if (key !== readyKey) throw Error("locked");
    await putVault(record);
    if (key === readyKey) vaultOpen = data;
  }
  function lock() {
    vaultOpen = false;
    readyKey = null;
    readySalt = "";
    selectedVault = null;
    $("vaultFields").replaceChildren();
    $("vaultCases").replaceChildren();
    $("backupVault").disabled = $("lockVault").disabled = true;
    $("vaultPanel").hidden = true;
  }
  async function openVault() {
    if (!crypto?.subtle) {
      toast(T("تحتاج الخزنة إلى HTTPS أو تشغيل محلي.", "הכספת דורשת HTTPS או הרצה מקומית."));
      return;
    }
    $("vaultPanel").hidden = false;
    $("vaultCases").replaceChildren();
    $("vaultFields").replaceChildren();
    $("vaultDescription").textContent = T(
      "الخزنة محلية ومشفّرة. بيانات المحادثة لا تُحفظ تلقائيًا.",
      "הכספת מקומית ומוצפנת. תוכן השיחה לא נשמר אוטומטית.",
    );
    $("backupVault").disabled = $("lockVault").disabled = !vaultOpen;
    if (vaultOpen) {
      renderVault();
      scroll();
      return;
    }
    let v;
    try {
      v = await getVault();
    } catch {
      toast(T("التخزين المحلي غير متاح في هذا المتصفح", "אחסון מקומי אינו זמין בדפדפן"));
      return;
    }
    const form = el("form", "vault-form");
    const label = el(
      "label",
      "",
      T(
        v ? "كلمة مرور الخزنة" : "كلمة مرور جديدة (٨ أحرف على الأقل، لا يمكن استعادتها)",
        v ? "סיסמת הכספת" : "סיסמה חדשה (לפחות 8 תווים, ללא שחזור)",
      ),
    );
    const pass = el("input");
    pass.type = "password";
    pass.required = true;
    pass.minLength = 8;
    pass.autocomplete = v ? "current-password" : "new-password";
    label.append(pass);
    form.append(label);
    if (!v) {
      const confirmLabel = el("label", "", T("تأكيد كلمة المرور", "אימות סיסמה"));
      const confirmation = el("input");
      confirmation.type = "password";
      confirmation.required = true;
      confirmation.minLength = 8;
      confirmLabel.append(confirmation);
      form.append(confirmLabel);
    }
    const submit = el("button", "", T(v ? "فتح الخزنة" : "إنشاء الخزنة", v ? "פתיחת הכספת" : "יצירת כספת"));
    submit.type = "submit";
    form.append(submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      submit.disabled = true;
      try {
        if (v) {
          const key = await derive(pass.value, v.salt, v.iterations || 260000);
          const data = await decrypt(v, key);
          readyKey = key;
          readySalt = v.salt;
          readyIter = v.iterations || 260000;
          vaultOpen = data;
        } else {
          if (pass.value !== form.querySelectorAll("input")[1].value) throw Error("mismatch");
          const salt = to64(crypto.getRandomValues(new Uint8Array(16)));
          readyIter = 260000;
          const key = await derive(pass.value, salt, readyIter);
          const empty = { cases: [], created: new Date().toISOString() };
          await putVault(await encrypt(empty, key, salt));
          readySalt = salt;
          readyKey = key;
          vaultOpen = empty;
        }
        if (!form.isConnected || $("vaultPanel").hidden) {
          lock();
          return;
        }
        $("vaultFields").replaceChildren();
        pass.value = "";
        renderVault();
      } catch {
        toast(
          T("لم نفتح الخزنة؛ تحقق من كلمة المرور أو التخزين.", "לא ניתן לפתוח את הכספת; בדקו סיסמה ואחסון."),
        );
      } finally {
        submit.disabled = false;
      }
    };
    $("vaultFields").append(form);
    scroll();
  }
  async function renderVault() {
    if ($("vaultPanel").hidden || !vaultOpen) return;
    $("vaultFields").replaceChildren();
    $("vaultCases").replaceChildren();
    $("backupVault").disabled = false;
    $("lockVault").disabled = false;
    if (selectedVault) {
      const btn = el("button", "btn", T("احفظ هذه القضية في الخزنة", "שמירת התיק בכספת"));
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const entry = selectedVault;
          await saveCases([...vaultOpen.cases.filter((c) => c.id !== entry.id), entry]);
          if (selectedVault !== entry) return;
          if (state) state.id = entry.id;
          selectedVault = null;
        } catch {
          btn.disabled = false;
          toast(T("تعذّر الحفظ. افحص مساحة التخزين.", "השמירה נכשלה. בדקו את שטח האחסון."));
          return;
        }
        toast(T("حُفظت القضية مشفّرة", "התיק נשמר בהצפנה"));
        renderVault();
      };
      $("vaultFields").append(btn);
    }
    const head = el("h3", "", T("قضاياك المحفوظة", "התיקים השמורים"));
    $("vaultCases").append(head);
    if (!vaultOpen.cases.length)
      $("vaultCases").append(el("p", "muted", T("لا توجد قضايا محفوظة بعد.", "אין עדיין תיקים שמורים.")));
    for (const c of vaultOpen.cases) {
      const box = el("div", "vault-entry");
      box.append(
        el("strong", "", c.problem.slice(0, 180)),
        el("small", "", S[c.sector][lang] + " · " + new Date(c.created).toLocaleDateString(lang + "-IL")),
      );
      const b = el("button", "btn light", T("فتح القضية", "פתיחת התיק"));
      b.style.marginTop = "10px";
      b.onclick = () => {
        newChat();
        $("intro").hidden = true;
        state = {
          ...c,
          answers: { ...c.answers },
          drafts: { ...c.drafts },
          draftLang: c.draftLang === "he" ? "he" : "ar",
          stage: "report",
        };
        state.sequence = questionsFor(c.sector);
        state.index = state.sequence.length;
        rebuild();
      };
      const remove = el("button", "btn light", T("حذف", "מחיקה"));
      remove.onclick = async () => {
        if (!confirm(T("حذف هذه القضية من خزنة الجهاز؟", "למחוק תיק זה מהכספת במכשיר?"))) return;
        try {
          await saveCases(vaultOpen.cases.filter((x) => x !== c));
          renderVault();
        } catch {
          toast(T("تعذّر الحذف", "המחיקה נכשלה"));
        }
      };
      box.append(b, remove);
      $("vaultCases").append(box);
    }
    scroll();
  }
  $("openVault").onclick = () => {
    selectedVault = null;
    openVault();
  };
  $("closeVault").onclick = lock;
  $("backupVault").onclick = async () => {
    try {
      const encrypted = await getVault();
      if (encrypted)
        saveFile(
          "HAQQ-AI-encrypted-backup.json",
          JSON.stringify({ app: "HAQQ-AI", version: 1, record: encrypted }, null, 2),
          "application/json",
        );
    } catch {
      toast(T("تعذّر تنزيل النسخة", "הורדת הגיבוי נכשלה"));
    }
  };
  $("lockVault").onclick = () => {
    lock();
    toast(T("تم قفل الخزنة", "הכספת ננעלה"));
  };
  $("importBackup").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (file.size > 16 * 1024 * 1024) throw Error("big");
      const obj = JSON.parse(await file.text());
      const rec = obj?.record;
      if (
        obj.app !== "HAQQ-AI" ||
        obj.version !== 1 ||
        !rec ||
        typeof rec.cipher !== "string" ||
        typeof rec.iv !== "string" ||
        typeof rec.salt !== "string" ||
        !Number.isInteger(rec.iterations) ||
        rec.iterations < 100000 ||
        rec.iterations > 2000000 ||
        from64(rec.iv).length !== 12 ||
        from64(rec.salt).length !== 16
      )
        throw Error("bad");
      const form = el("form", "vault-form");
      const label = el(
        "label",
        "",
        T("كلمة مرور النسخة للتحقق منها قبل الاستبدال", "סיסמת הגיבוי לאימות לפני ההחלפה"),
      );
      const pass = el("input");
      pass.type = "password";
      pass.required = true;
      pass.autocomplete = "off";
      label.append(pass);
      const submit = el("button", "", T("تحقّق من النسخة", "בדיקת הגיבוי"));
      const cancel = el("button", "btn light", T("إلغاء", "ביטול"));
      cancel.type = "button";
      cancel.onclick = openVault;
      form.append(label, submit, cancel);
      $("vaultFields").replaceChildren(form);
      pass.focus();
      form.onsubmit = async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          const key = await derive(pass.value, rec.salt, rec.iterations);
          const data = await decrypt(rec, key);
          if (
            !form.isConnected ||
            !confirm(
              T(
                "سيتم استبدال الخزنة الحالية بالكامل. عدد القضايا في النسخة: ",
                "הכספת תוחלף במלואה. מספר התיקים בגיבוי: ",
              ) + data.cases.length,
            )
          )
            return;
          await putVault(rec);
          lock();
          openVault();
          toast(T("تم استيراد النسخة", "הגיבוי יובא"));
        } catch {
          toast(
            T(
              "فشل التحقق أو الحفظ. راجع كلمة المرور والنسخة.",
              "האימות או השמירה נכשלו. בדקו את הסיסמה והגיבוי.",
            ),
          );
        } finally {
          submit.disabled = false;
        }
      };
    } catch {
      toast(T("ملف النسخة غير صالح", "קובץ גיבוי לא תקין"));
    }
  };
  if (allowed) gateClose();
  else gateOpen("");
  updateLanguage();
  // PWA cache; no cross-origin analytics, no remote model requests.
  if ("serviceWorker" in navigator && window.isSecureContext)
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
})();
