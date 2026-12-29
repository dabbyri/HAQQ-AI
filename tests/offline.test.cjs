"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.HAQQ_TEST_URL || "http://127.0.0.1:8872";
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const context = await browser.newContext();
    const p = await context.newPage();
    p.setDefaultTimeout(7000);
    await p.goto(base);
    await p.click("#acceptConsent");
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await p.evaluate(() =>
      Promise.all(["/api/features", "/admin", "/health", "/?private=1"].map((url) => fetch(url))),
    );
    const urls = await p.evaluate(async () =>
      (await (await caches.open((await caches.keys())[0])).keys()).map((r) => r.url),
    );
    assert(!urls.some((url) => /api|admin|health|private/.test(url)));
    await context.setOffline(true);
    await p.reload();
    await p.click("#sampleBus");
    assert.match(await p.textContent("#conversation"), /المواصلات العامة/);
    console.log("PASS: offline shell, no API/admin/query caching");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
