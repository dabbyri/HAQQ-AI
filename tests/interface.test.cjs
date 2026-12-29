"use strict";
/*
 Run against a locally served HAQQ source tree:
   python3 -m http.server 8872
   HAQQ_TEST_URL=http://127.0.0.1:8872 node tests/interface.test.cjs

 Requires Playwright and its Chromium browser in the test environment.
*/
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.HAQQ_TEST_URL || "http://127.0.0.1:8872";
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    assert(await page.locator("#consentGate").isVisible(), "Must begin with consent gate");
    assert.equal(await page.locator(".shell").isVisible(), false, "No access before consent");
    await page.locator("#declineConsent").click();
    assert(await page.locator("#consentGate").isVisible(), "Decline keeps the gate");
    await page.locator("#acceptConsent").click();
    assert(await page.locator("#intro").isVisible(), "Intro visible after consent");
    assert.equal(await page.locator("#send").isDisabled(), true, "Send disabled if blank");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(overflow < 2, "No horizontal scroll for " + viewport.width);
    if (viewport.width < 750) {
      await page.locator("#openSidebar").click();
      assert(await page.locator("#sidebar").evaluate((n) => n.classList.contains("open")));
      await page.locator("#closeSidebar").click();
    }
    await page.locator("#sampleBank").click();
    await page.waitForTimeout(300);
    assert((await page.locator("#conversation .bubble-wrap.me").count()) >= 1, "Sample case starts chat");
    assert(
      (await page.locator("#quickOptions .choice").count()) >= 2,
      "Classification confirmation buttons work",
    );
    await page.locator(viewport.width < 750 ? "#mobileNewChat" : "#newChat").click();
    assert(await page.locator("#intro").isVisible(), "New chat resets to intro");
    await page.locator("#heLang").click();
    assert.equal(await page.locator("html").getAttribute("lang"), "he");
    await page.reload();
    assert.equal(await page.locator("#consentGate").isVisible(), false, "Accepted agreement persists");
    await page.locator("#reviewConsent").click();
    assert(await page.locator("#consentGate").isVisible(), "Withdrawal returns to gate");
    assert.equal(await page.locator(".shell").isVisible(), false);
    assert.deepEqual(errors, [], "No browser page errors");
    await context.close();
  }
  await browser.close();
  console.log("PASS: HAQQ desktop/mobile AI UI, consent, navigation, sample chat and Hebrew");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
