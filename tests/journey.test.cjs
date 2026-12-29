const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.HAQQ_TEST_URL || "http://127.0.0.1:8872";
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const width of [320, 390, 768, 1366]) {
      const p = await b.newPage({ viewport: { width, height: 800 } });
      p.setDefaultTimeout(4500);
      const errors = [],
        unexpected = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (r.method() !== "GET" || new URL(r.url()).origin !== new URL(base).origin || /\/api\/|\?/.test(r.url())) unexpected.push(r.url());
      });
      const click = (selector) => p.locator(selector).first().click();
      const answer = async (n = 0) => p.locator("#quickOptions .choice").nth(n).click();
      const fits = async () =>
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          "overflow at " + width,
        );
      await p.goto(base);
      await click("#gateheLang");
      await fits();
      await click("#gatearLang");
      await click("#acceptConsent");
      const text = "اشتريت عبر الإنترنت جهاز ووصلني مكسور.";
      await p.fill("#prompt", text);
      await click("#send");
      assert.match(await p.textContent("#conversation"), /تسوق/);
      await answer();
      await answer();
      await click(".back");
      await answer();
      await answer(1);
      await click("#heLang");
      await click("#arLang");
      await answer(1);
      await p.waitForSelector(".letter");
      await fits();
      assert((await p.inputValue(".letter")).includes(text));
      await p.fill(".letter", "مسودة معدّلة");
      await click(".result-card [lang=he]");
      assert.match(await p.inputValue(".letter"), /לכבוד/);
      await p.fill(".letter", "פנייה מעודכנת");
      await click("#heLang");
      await click("#arLang");
      assert.equal(await p.inputValue(".letter"), "פנייה מעודכנת");
      if (width <= 760) await click("#openSidebar");
      await click("#showSources");
      assert.equal(await p.locator("#sourceList a").count(), 6);
      await click("#closeSources");
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        click(".report-cta button:nth-child(2)"),
      ]);
      assert(fs.readFileSync(await file.path(), "utf8").includes("פנייה מעודכנת"));
      await click(".report-cta button:last-child");
      await p.waitForSelector(".vault-form");
      for (const field of await p.locator(".vault-form input").all()) await field.fill("test-password");
      await click(".vault-form button");
      await click("#vaultFields .btn");
      await p.waitForSelector(".vault-entry");
      await fits();
      const [backup] = await Promise.all([p.waitForEvent("download"), click("#backupVault")]);
      const bytes = fs.readFileSync(await backup.path());
      assert(!bytes.toString().includes("פנייה"));
      await p.reload();
      if (width <= 760) await click("#openSidebar");
      await click("#openVault");
      await p.fill(".vault-form input", "test-password");
      await click(".vault-form button");
      await click(".vault-entry button");
      assert.equal(await p.inputValue(".letter"), "פנייה מעודכנת");
      await click(".result-card [lang=ar]");
      assert.equal(await p.inputValue(".letter"), "مسودة معدّلة");
      assert.deepEqual(unexpected, []);
      await click("#reviewConsent");
      assert(await p.locator("#consentGate").isVisible());
      await click("#acceptConsent");
      assert.deepEqual(unexpected, []);
      assert.deepEqual(errors, []);
      console.log("PASS bilingual journey, local processing, export and encrypted restore", width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
