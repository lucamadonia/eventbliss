// Run against the local Vite preview. A simulated Capacitor platform exercises
// the production router and tab shell, without a device or any network service.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import puppeteer from "puppeteer";

const origin = process.env.QA_ORIGIN ?? "http://127.0.0.1:5180";
const out = (process.env.QA_PARTY_OUT ?? "scripts/tmp") + "/smart-entry";
const pass = "/party/join/ABCDEF#guest=bea42eca-45a9-422a-9c0f-1530b8d5f021";
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ headless: true, timeout: 120000 });
const report = [];
try {
  for (const [platform, lang, width, height] of [
    ["web", "de", 390, 844],
    ["android", "de", 390, 844],
    ["android", "de", 800, 1280],
    ["android", "de", 1280, 800],
    ["ios", "ar", 320, 844],
    ["ios", "fr", 768, 1024],
  ]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (["http:", "https:"].includes(url.protocol) && url.origin !== origin)
        void req.abort();
      else void req.continue();
    });
    await page.evaluateOnNewDocument(
      (platform, lang) => {
        if (window !== window.top || location.protocol !== "http:") return;
        if (platform !== "web")
          window.CapacitorCustomPlatform = { name: platform };
        localStorage.setItem("eb.langManual", "1");
        localStorage.setItem("i18nextLng", lang);
      },
      platform,
      lang
    );
    await page.setViewport({
      width,
      height,
      hasTouch: true,
      isMobile: true,
    });
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    const shot = async (label) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await page.screenshot({
        path:
          out +
          "/" +
          platform +
          "-" +
          lang +
          (width >= 800 ? "-" + width : "") +
          "-" +
          label +
          ".png",
      });
    };
    const see = async (id) =>
      page.waitForSelector('[data-testid="' + id + '"]', {
        visible: true,
        timeout: 30000,
      });
    const check = async (selector) => {
      const bad = await page.$$eval(selector, (nodes) =>
        nodes
          .filter(
            (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2
          )
          .map((el) => el.className)
      );
      assert.deepEqual(bad, []);
    };
    try {
      if (platform !== "web") {
        await page.goto(origin + "/", { waitUntil: "domcontentloaded" });
        await see("home-play");
        await shot("home");
        await check(".smart-home,.smart-home button,nav button");
        if (width >= 800) {
          const layout = await page.evaluate(() => {
            const rect = (selector) =>
              document.querySelector(selector).getBoundingClientRect();
            const hero = rect(".home-hero");
            const join = rect(".home-join");
            const footer = rect(".home-links");
            return {
              picks: [
                ...document.querySelectorAll(".home-picks button"),
              ].filter((button) => button.clientWidth > 0).length,
              sideBySide: join.left >= hero.right,
              aligned: Math.abs(footer.left - hero.left) < 1,
              clearOfTabs: footer.bottom <= rect("nav.fixed").top + 1,
              belowAndroidStatus: rect('[data-testid="home-quick"]').top >= 28,
              aboveGestureBar: rect("nav.fixed > div > div").bottom <= innerHeight - 24,
            };
          });
          assert.deepEqual(layout, {
            picks: width > height ? 4 : 3,
            sideBySide: width > height,
            aligned: true,
            clearOfTabs: true,
            belowAndroidStatus: true,
            aboveGestureBar: true,
          });
        }
        await page.tap('[data-testid="home-quick"]');
        await see("quick-scan");
        await shot("actions");
        await page.tap('[data-testid="quick-toggle"]');
        await page.waitForSelector('[data-testid="quick-scan"]', {
          hidden: true,
        });
        await page.tap('[data-testid="home-play"]');
        await see("smart-preview");
        await shot("plan");
        await check(
          ".smart-plan,.smart-plan fieldset,.smart-plan button,.smart-apply"
        );
        await page.tap('[data-testid="smart-apply"]');
        await see("evening-start");
        await shot("ready");
      }
      await page.goto(origin + pass, { waitUntil: "domcontentloaded" });
      await see("browser-name");
      await page.type("#guest-name", "Mia");
      await shot("join");
      await check(".show-guest,.show-guest section");
      assert.equal(await page.$('[data-testid="smart-home"]'), null);
      assert.equal(
        await page.evaluate(() => document.documentElement.lang.split("-")[0]),
        lang
      );
      assert.deepEqual(errors, []);
      report.push({ platform, lang, width, height });
      console.log(platform, lang, width, "passed");
    } catch (error) {
      await shot("error");
      console.log(
        platform,
        lang,
        errors,
        (await page.evaluate(() => document.body.innerText)).slice(0, 350)
      );
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await fs.writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
}
