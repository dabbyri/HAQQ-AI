const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(process.env.HAQQ_TEST_URL || "http://127.0.0.1:8872");
    const click = (sel) => page.locator(sel).first().click();
    const yes = () => click("#quickOptions button");
    const enter = async (text) => {
      await page.fill("#prompt", text);
      await click("#send");
    };
    await click("#acceptConsent");
    await enter(
      "اشتريت آيفون جديد من محل بـ ٤٢٠٠ شيكل. بعد يومين بطّل يشحن، ما وقع ولا تبلّل. معي فاتورة والمحل رفض يصلّحه. شو بقدر أعمل؟",
    );
    assert.equal(await page.locator(".facts select").count(), 3);
    await yes();
    assert.match(await page.textContent("#conversation"), /هل راسلت/);
    assert.doesNotMatch(await page.textContent("#conversation"), /هل لديك فاتورة/);
    await click("#quickOptions button:nth-child(2)");
    assert.match(await page.inputValue(".letter"), /الإصلاح أو الاستبدال/);
    await click(".result-card [lang=he]");
    assert.match(await page.inputValue(".letter"), /האייפון הפסיק להיטען/);
    assert.match(await page.inputValue(".letter"), /4200 ₪/);
    await click("#mobileNewChat");
    await click("#heLang");
    await enter("הבנק חייב אותי פעמיים בסכום של 350 ש״ח על אותה קנייה. פניתי בכתב ולא קיבלתי תשובה.");
    assert.equal(await page.locator(".facts select").count(), 2);
    await yes();
    await yes();
    const result = await page.inputValue(".letter");
    assert(result.includes("350") && result.includes("חיוב כפול") && !result.includes("כבר פניתי"));
    await click("#mobileNewChat");
    await click("#arLang");
    await enter("البنك خصم قسط التأمين مرتين");
    assert.equal(await page.locator("#quickOptions button").count(), 3);
    await click("#quickOptions button:nth-child(3)");
    assert.equal(await page.locator("#quickOptions button").count(), 6);
    await click("#mobileNewChat");
    await enter("شريت من محل ومعي فاتورة");
    await page.locator(".facts select").first().selectOption("");
    await yes();
    assert.match(await page.textContent("#conversation"), /هل لديك فاتورة/);
    assert.deepEqual(errors, []);
    console.log("PASS: review, corrections, phone, bilingual draft, bank and multi-sector choices");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
