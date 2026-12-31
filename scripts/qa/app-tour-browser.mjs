// Run against the local Vite server. The real native routes, tab bar, FAB and
// carousel are mounted. Only the device bridge and remote data are simulated.
import assert from "node:assert/strict";
import fs from "node:fs";
import puppeteer from "puppeteer";

const base = process.env.QA_BASE_URL || "http://127.0.0.1:5196";
const out = process.env.QA_TOUR_OUT || "scripts/tmp/tour-qa";
fs.mkdirSync(out, { recursive: true });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const browser = await puppeteer.launch({ headless: true });
const errors = [];
const next = '[data-testid="tour-next"]';
const back = '[data-testid="tour-back"]';
const home = '[data-testid="home-tour"]';
const skip = '[data-testid="tour-skip"]';
const chooseDesign = '[data-testid="tour-design"]';
const picker = '[data-testid="design-picker"]';
const applyDesign = '[data-testid="apply-design"]';
const chapters = ["plan", "invite", "schedule", "costs", "games", "tv", "finale"];
let page;
async function open(locale, hidden, reduced) {
  const p = await browser.newPage();
  p.setDefaultTimeout(25000);
  p.on("pageerror", (e) => errors.push((e.stack || e.message).slice(0, 380)));
  await p.setRequestInterception(true);
  p.on("request", async (req) => {
    const url = new URL(req.url());
    if (url.origin === new URL(base).origin || ["blob:", "data:"].includes(url.protocol))
      return req.continue();
    if (url.pathname.startsWith("/rest/v1/")) {
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET, OPTIONS",
      };
      const flag =
        url.pathname.endsWith("/feature_flags") &&
        url.searchParams.get("key") === "eq.app_marketplace_off";
      const data = flag
        ? [{ key: "app_marketplace_off", is_enabled: hidden, rollout_percentage: 100 }]
        : [];
      return req.respond({
        status: 200,
        headers,
        contentType: "application/json",
        body: JSON.stringify(data),
      });
    }
    return req.abort();
  });
  await p.evaluateOnNewDocument((lang) => {
    if (window !== window.top || !location.protocol.startsWith("http")) return;
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.Capacitor = {
      PluginHeaders: ["App", "LocalNotifications"].map((name) => ({
        name,
        methods: [
          { name: "addListener" },
          { name: "removeListener" },
          { name: "getLaunchUrl", rtype: "promise" },
        ],
      })),
      nativeCallback: () => "test",
      nativePromise: async () => ({}),
    };
    localStorage.setItem("eb.langManual", "1");
    localStorage.setItem("i18nextLng", lang);
  }, locale);
  await p.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" },
  ]);
  await p.setViewport({ width: 393, height: 852, hasTouch: true, isMobile: true });
  await p.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  return p;
}
async function size(cdp, [width, height, top, bottom, side = 0]) {
  await page.setViewport({ width, height, hasTouch: true, isMobile: true });
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top, bottom, left: side, right: side },
  });
  await pause(225);
}
async function enter() {
  await page.waitForSelector(home, { visible: true, timeout: 60000 });
  await pause(520);
  await page.tap(home);
  await page.waitForSelector(next, { visible: true });
  await page.evaluate(() => document.fonts.ready);
  await pause(900);
}
async function at(chapter) {
  await page.waitForSelector('[data-chapter="' + chapter + '"]');
  await page.waitForFunction(() => {
    const el = document.querySelector(".tour-page[aria-hidden=false]");
    return (
      el &&
      Math.abs(
        el.getBoundingClientRect().left - el.parentElement.parentElement.getBoundingClientRect().left
      ) < 1
    );
  });
}
async function check([width, height, top, bottom, side = 0], name) {
  // Measure the settled slide, including on slow devices with delayed animation frames.
  await page.evaluate(async () => {
    const slide = document.querySelector(".tour-page[aria-hidden=false]");
    await Promise.allSettled(slide.getAnimations({ subtree: true })
      .filter(a => Number.isFinite(a.effect?.getTiming().iterations)).map(a => a.finished));
  });
  const result = await page.evaluate(
    ({ top, bottom, side }) => {
      const issues = [];
      const current = document.querySelector(".tour-page[aria-hidden=false]");
      if (document.querySelector('nav.fixed, [data-testid="quick-toggle"]'))
        issues.push("shell controls still mounted");
      const hit = (el) => {
        const r = el.getBoundingClientRect();
        if (
          r.top < top - 1 ||
          r.bottom > innerHeight - bottom + 1 ||
          r.left < side - 1 ||
          r.right > innerWidth - side + 1 ||
          r.height < 40
        )
          issues.push("inset " + el.outerHTML.slice(0, 70));
        for (const x of [0.15, 0.5, 0.85])
          if (!el.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height / 2)))
            issues.push("covered " + el.outerHTML.slice(0, 60));
      };
      document.querySelectorAll(".tour-controls button, .tour-bar button").forEach(hit);
      for (const n of [
        current,
        current.querySelector(".tour-demo"),
        current.querySelector(".tour-story"),
        document.querySelector(".eb-tour"),
      ]) {
        if (n.scrollWidth > n.clientWidth + 1)
          issues.push("overflow " + n.className + " " + (n.scrollWidth - n.clientWidth));
      }
      const image = current.querySelector(".tour-art img");
      if (!image?.naturalWidth) issues.push("art missing");
      const scroll = current.scrollHeight - current.clientHeight;
      if (scroll < 2) current.querySelectorAll("button,a").forEach(hit);
      return { issues, scroll, chapter: current.querySelector("h1").innerText };
    },
    { top, bottom, side }
  );
  if (result.issues.length) console.log(name, result);
  assert.deepEqual(result.issues, []);
  return result.scroll;
}
const shot = (name) => page.screenshot({ path: out + "/" + name + ".png" });
async function openDesign() {
  await page.tap(chooseDesign);
  await page.waitForSelector(picker, { visible: true });
  await pause(380);
}
async function checkDesign(screen) {
  await openDesign();
  const [width, height, top, bottom, side = 0] = screen;
  const result = await page.$eval(picker, (node) => {
    const body = node.querySelector(".design-picker-body");
    const apply = node.querySelector('[data-testid="apply-design"]');
    const rect = apply.getBoundingClientRect();
    return {
      count: node.querySelectorAll("input[type=radio]").length,
      overflow: Math.max(node.scrollWidth - node.clientWidth, body.scrollWidth - body.clientWidth),
      top: node.getBoundingClientRect().top,
      bottom: rect.bottom, left: rect.left, right: rect.right,
      reachable: apply.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)),
    };
  });
  assert.equal(result.count, 9);
  assert(result.overflow < 2 && result.top >= top - 1 && result.bottom <= height - bottom + 1
    && result.left >= side - 1 && result.right <= width - side + 1 && result.reachable, JSON.stringify(result));
  await page.keyboard.press("Escape");
  await page.waitForSelector(picker, { hidden: true });
  await at("plan");
}
try {
  const phone = [393, 852, 59, 34];
  page = await open("de", true, false);
  const cdp = await page.createCDPSession();
  await size(cdp, phone);
  await enter();
  assert.deepEqual(
    await page.$$eval("[data-step]", (buttons) => buttons.map((b) => b.dataset.step)),
    chapters
  );
  const text = (sel) => page.$eval(sel, (b) => b.innerText);
  await shot("de-start");
  await openDesign();
  const designRadio = (id) => picker + ' input[value="' + id + '"]';
  const preference = () => page.evaluate(() => localStorage.getItem("theme"));
  const previous = await preference();
  await page.tap(designRadio("sunset"));
  await shot("de-design");
  assert.equal(await preference(), previous, "preview changed the saved theme");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.$eval(picker + " input:checked", el => el.value), "electric");
  await page.keyboard.press("Escape");
  await page.waitForSelector(picker, { hidden: true });
  await at("plan");
  assert.equal(await preference(), previous);
  for (const id of ["midnight", "champagne", "sunset", "minimal", "rose", "light", "dark", "system", "electric"]) {
    await openDesign();
    await page.tap(designRadio(id));
    await page.tap(applyDesign);
    await page.waitForSelector(picker, { hidden: true });
    assert.equal(await preference(), id);
    await page.waitForFunction(id => document.documentElement.classList.contains(
      id === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : id
    ), {}, id);
  }
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForSelector(chooseDesign, {visible:true,timeout:60000});
  await pause(600);
  assert.match(await text(chooseDesign), /Electric/);
  assert(await page.evaluate(() => document.documentElement.classList.contains("electric")));
  console.log("PASS design preview, keyboard, dismiss, all 9 options and reload");
  await page.tap('[data-testid="demo-plan"] button');
  assert.match(await text('[data-testid="demo-plan"]'), /4\/4/);
  const swipe = async (x1, x2) => {
    await page.touchscreen.touchStart(x1, 320);
    for (let i = 1; i <= 8; i++) {
      await page.touchscreen.touchMove(x1 + ((x2 - x1) * i) / 8, 320);
      await pause(20);
    }
    await page.touchscreen.touchEnd();
  };
  await swipe(325, 62);
  await at("invite");
  await page.tap('[data-testid="demo-invite"] button');
  assert.match(await text('[data-testid="demo-invite"]'), /5\/7/);
  await swipe(12, 303);
  await at("plan");
  assert.match(await text('[data-testid="demo-plan"]'), /4\/4/);
  await page.keyboard.press("ArrowRight");
  await at("invite");
  await page.tap(back);
  await at("plan");
  await page.tap(skip);
  await page.waitForSelector("nav.fixed", { visible: true });
  await enter();
  assert.match(await text('[data-testid="demo-plan"]'), /3\/4/);
  for (const [index, id] of chapters.entries()) {
    await at(id);
    await pause(480);
    await shot("de-" + id);
    assert.equal(await check(phone, id), 0);
    const demo = '[data-testid="demo-' + id + '"]';
    if (id === "schedule") {
      await page.tap(demo + " button");
      assert.match(await text(demo), /Spiel eingeplant/);
    } else if (id === "costs") {
      await page.tap(demo + " button:last-child");
      assert.match(await text(demo), /10,67/);
      await page.tap(demo + " button");
      assert.match(await text(demo), /12/);
    } else if (id === "games") {
      const first = await text(demo);
      await page.tap(demo + " button");
      assert.notEqual(await text(demo), first);
    } else if (id === "tv") {
      await page.tap(demo + " button");
      assert.match(await text(demo), /1 QR-Code/);
    } else if (id === "finale") {
      assert.doesNotMatch(await text(demo), /Mila/);
      await page.tap(demo + " button");
      assert.match(await text(demo), /Mila/);
    }
    if (index < chapters.length - 1) await page.tap(next);
  }
  console.log("PASS home, swipes, back, skip and all local examples");
  await page.tap(next);
  await page.waitForFunction(() => location.pathname === "/create");
  await page.waitForSelector('[data-testid="app-tour"]', { hidden: true });
  console.log("PASS event creation route");
  await page.close();

  for (const [locale, hidden] of [
    ["de", false],
    ["ar", true],
  ]) {
    page = await open(locale, hidden, true);
    const session = await page.createCDPSession();
    await size(session, phone);
    await enter();
    const ids = await page.$$eval("[data-step]", (buttons) => buttons.map((b) => b.dataset.step));
    assert.equal(ids.includes("location"), !hidden);
    assert.equal(
      await page.evaluate(() => document.documentElement.dir),
      locale === "ar" ? "rtl" : "ltr"
    );
    for (const screen of [[320, 568, 20, 0], [844, 390, 0, 21, 47], [800, 1280, 24, 20], phone]) {
      await size(session, screen);
      const [width] = screen;
      let overflow = 0;
      for (const id of ids) {
        await page.tap('[data-step="' + id + '"]');
        await at(id);
        if (id === "plan") {
          await checkDesign(screen);
          if (width === 320) {
            await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
            await checkDesign(screen);
            await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
          }
        }
        await page.waitForFunction(
          () => document.querySelector(".tour-page[aria-hidden=false] .tour-art img")?.naturalWidth > 0
        );
        const scroll = await check(screen, locale + "-" + width + "-" + id);
        if (scroll > 1) {
          overflow++;
          await page.$eval(".tour-page[aria-hidden=false]", (el) => {
            el.scrollTop = el.scrollHeight;
          });
          await pause(40);
          assert(
            await page.$eval(".tour-page[aria-hidden=false]", (el) => {
              const last = Array.from(el.querySelectorAll("button,a")).at(-1);
              return (
                !last || last.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1
              );
            })
          );
        }
        if (["plan", "finale", "location"].includes(id) || (locale === "de" && width === 393))
          await shot(locale + "-" + width + "-" + id);
      }
      console.log("PASS", locale, width, ids.length, "chapters, scrollable", overflow);
    }
    if (locale === "de") {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "24px";
      });
      await size(session, [320, 568, 20, 0]);
      await check([320, 568, 20, 0], "large text");
      await page.$eval(".tour-page[aria-hidden=false]", (el) => {
        el.scrollTop = el.scrollHeight;
      });
      await pause(120);
      assert(
        await page.$eval(".tour-play", (el) => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        })
      );
      console.log("PASS Smart Party link reachable at 150% font size");
      await page.tap(".tour-play");
      await page.waitForFunction(() => location.pathname === "/party" && location.search === "?smart=1");
      console.log("PASS Smart Party route");
    } else {
      await page.keyboard.press("ArrowRight");
      await at("tv");
      await page.keyboard.press("Escape");
      await page.waitForSelector("nav.fixed", { visible: true });
      console.log("PASS RTL and escape");
    }
    await page.close();
  }
  // Switch languages on the same live carousel, also testing the smallest layout.
  page = await open("en", false, true);
  const session = await page.createCDPSession();
  const smallest = [320, 568, 20, 0];
  await size(session, smallest);
  await enter();
  for (const locale of ["en", "es", "fr", "it", "nl", "pl", "pt", "tr"]) {
    await page.evaluate(async (lang) => {
      const { default: i18n, loadLocale } = await import("/src/i18n/index.ts");
      await loadLocale(lang);
      await i18n.changeLanguage(lang);
    }, locale);
    await page.waitForFunction((lang) => document.documentElement.lang === lang, {}, locale);
    for (const id of await page.$$eval("[data-step]", (buttons) => buttons.map((b) => b.dataset.step))) {
      await page.tap('[data-step="' + id + '"]');
      await at(id);
      if (id === "plan") await checkDesign(smallest);
      await page.waitForFunction(
        () => document.querySelector(".tour-page[aria-hidden=false] .tour-art img")?.naturalWidth > 0
      );
      await check(smallest, locale + "-" + id);
    }
    console.log("PASS", locale, "small phone");
  }
  await page.tap('[data-step="location"]');
  await at("location");
  await page.tap('[data-testid="demo-location"] a');
  await page.waitForFunction(() => location.pathname === "/marketplace");
  console.log("PASS marketplace link");
  assert.deepEqual(errors, []);
} catch (e) {
  if (page) {
    await shot("failure").catch(() => {});
    console.log(
      "screen",
      await page.evaluate(() => document.body.innerText.slice(0, 290)).catch(() => ""),
      errors.slice(0, 4)
    );
  }
  throw e;
} finally {
  await browser.close();
}
