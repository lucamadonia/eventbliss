// Local PGlite and independent browser contexts. No real accounts or public rooms.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHarness, pause } from "./party-play-harness.mjs";
import { createParty, connectTv, joinPhone } from "./party-play-flows.mjs";

const base = process.env.QA_PARTY_URL || "http://127.0.0.1:5186";
const out =
  (process.env.QA_PARTY_OUT ?? "scripts/tmp") +
  "/" +
  (process.env.QA_LABEL || "smart-host");
const h = await createHarness({
  base,
  out,
  lang: "de",
  phoneViewport: { width: 390, height: 844 },
});
const report = [];
const mark = (name) => {
  report.push(name);
  console.log(name);
};
const go = (c, url) =>
  c.page.evaluate((path) => window.controllerQA.navigate(path), url);
const preview = (c) =>
  c.page.$$eval('[data-testid="smart-preview"] li', (items) =>
    items.map((el) => el.dataset.game)
  );
const session = (c) =>
  c.page.evaluate(() =>
    JSON.parse(localStorage.getItem("eventbliss_party_session"))
  );
const count = (c) =>
  c.page.$eval('[data-testid="smart-count"]', (el) => parseInt(el.textContent));
async function layouts(c, name) {
  for (const [width, height] of [
    [320, 650],
    [768, 1024],
    [390, 844],
  ]) {
    await c.page.setViewport({ width, height });
    await pause(260);
    await c.shot(name + "-" + width);
    const bad = await c.page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".smart-home,.smart-plan,.smart-plan button,.smart-apply,.smart-home button,.smart-plan fieldset"
        ),
      ]
        .filter(
          (el) =>
            el.scrollWidth > el.clientWidth + 2 ||
            el.getBoundingClientRect().right > window.innerWidth + 1
        )
        .map((el) => el.className + " " + el.textContent.slice(0, 20))
    );
    assert.deepEqual(bad, [], name + " " + width + " " + JSON.stringify(bad));
  }
}
try {
  const anon = await h.open("Local", { route: "/", identity: false });
  await anon.wait("home-play");
  await layouts(anon, "welcome");
  await anon.click("home-play");
  await anon.wait("smart-planner");
  await layouts(anon, "planner");
  assert.equal(await count(anon), 8);
  await anon.click("smart-mood-social");
  await anon.click("smart-min-15");
  assert.equal((await preview(anon))[0], "this-or-that");
  await anon.click("smart-more");
  assert.equal(await count(anon), 9);
  await anon.click("smart-size-12");
  await anon.click("smart-more");
  await anon.click("smart-more");
  assert.equal(await count(anon), 14);
  await anon.wait("smart-teams");
  await anon.click("smart-min-90");
  const games = await preview(anon);
  assert.equal(games.length, 3);
  await anon.shot("teams");
  await anon.click("smart-apply");
  await anon.wait("evening-start");
  const local = await session(anon);
  assert.deepEqual(local.playlist, games);
  assert.deepEqual(
    local.players.map((p) => p.name),
    ["Team 1", "Team 2", "Team 3", "Team 4", "Team 5"]
  );
  await anon.shot("ready");
  await go(anon, "/");
  await anon.wait("home-resume");
  await anon.shot("resume");
  await anon.click("home-resume");
  await anon.wait("party-switch-joystick");
  assert.deepEqual((await session(anon)).playlist, games);
  assert.equal(await anon.exists("smart-open"), false);
  mark("Guest home, 3 widths, 8/9/14, 5 teams, free list and resume");

  const planner = await h.open("Event", { route: "/party", premium: true });
  await planner.page.evaluate(() => {
    const now = new Date();
    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    const start = new Date(now.getTime() + 12.8 * 60000);
    window.qaSmartHome = {
      events: [
        {
          id: "event",
          slug: "abend",
          name: "Leas Geburtstag",
          status: "active",
          event_date: date,
          event_type: "birthday",
          created_at: now.toISOString(),
        },
      ],
      participants: Array.from({ length: 10 }, (_, i) => ({
        event_id: "event",
        status: i < 8 ? "confirmed" : "maybe",
      })),
      schedule_activities: [
        {
          title: "Abendessen",
          start_time: start.toTimeString().slice(0, 8),
          end_time: null,
        },
      ],
    };
  });
  await go(planner, "/");
  await planner.wait("home-event");
  await planner.wait("home-break");
  await layouts(planner, "event");
  assert.match(
    await planner.page.$eval('[data-testid="home-event"]', (e) => e.innerText),
    /8 von 10/
  );
  await planner.click("home-break");
  await planner.wait("smart-preview");
  assert.equal(await count(planner), 8);
  const input = '[data-testid="smart-budget"]';
  const budget = Number(await planner.page.$eval(input, (e) => e.value));
  assert(budget >= 11 && budget <= 12);
  assert.deepEqual(await preview(planner), ["this-or-that"]);
  await planner.page.click(input, { clickCount: 3 });
  await planner.page.keyboard.press("Backspace");
  await planner.page.type(input, String(budget + 20));
  assert((await preview(planner)).length > 1);
  await planner.click("smart-min-90");
  assert((await preview(planner)).length > 3);
  await planner.click("smart-apply");
  await planner.wait("evening-start");
  assert.equal((await session(planner)).players.length, 8);
  mark("Event RSVPs, time until dinner, +20 minutes, premium plan");

  const { host, code } = await createParty(h);
  const tv = await connectTv(h, host);
  await tv.wait("tv-lobby-qr");
  const link = new URL(await tv.attr("tv-lobby-qr", "data-join-url"));
  assert.equal(link.pathname, "/party/join/" + code);
  assert(link.hash.startsWith("#guest="));
  await host.click("smart-open");
  await host.wait("smart-planner");
  assert.equal(await count(host), 1);
  const guest = await h.open("Browser", { route: "/", identity: false });
  await guest.click("home-join");
  await guest.page.waitForSelector("#qr-manual");
  await guest.page.type(
    "#qr-manual",
    "https://event-bliss.com" + link.pathname + link.hash
  );
  await guest.page.click("#qr-manual + button");
  await guest.wait("browser-name");
  await guest.type("browser-name", "Nora");
  await guest.shot("join");
  await guest.click("browser-join");
  await guest.wait("browser-ready");
  await guest.until(
    async (c) => (await c.snapshot()).connection === "connected",
    "guest not connected"
  );
  const id = (await guest.snapshot()).myPlayerId;
  await host.until(
    async (c) => (await count(c)) === 2,
    "second player not counted"
  );
  // Force the recovery path while both realtime and guest RPCs are down.
  await guest.offline(true);
  await guest.reload({ route: "/party/controllers" });
  await guest.wait("browser-retry");
  assert.match(await guest.text(), /Internetverbindung/);
  await guest.shot("disconnected");
  await guest.offline(false);
  await guest.click("browser-retry");
  await guest.wait("browser-ready");
  await guest.until(
    async (c) => (await c.snapshot()).connection === "connected",
    "guest not reconnected"
  );
  assert.equal((await guest.snapshot()).myPlayerId, id);
  await joinPhone(h, { h, notes: [] }, host, code, "Mia", {
    route: link.pathname,
  });
  await host.until(
    async (c) => (await count(c)) === 3,
    "third player not counted"
  );
  // Removing the TV should not cancel the open planner or the room.
  const stale = await host.page.evaluate(
    async () => (await import("/src/games/multiplayer/tv-link.ts")).TV_STALE_MS
  );
  assert(await host.page.evaluate(() => window.controllerQA.tvConnected()));
  await tv.offline(true);
  const droppedAt = Date.now();
  await host.click("smart-mood-quiz");
  await host.click("smart-min-30");
  const list = await preview(host);
  assert(list.length > 0);
  await host.shot("room");
  await host.click("smart-apply");
  await host.until(
    async (c) => (await c.party()).party.playlist.length > 0,
    "plan missing"
  );
  assert.deepEqual((await host.party()).party.playlist, list);
  await guest.until(
    async (c) => (await c.party()).party.playlist.length === list.length,
    "guest lost plan"
  );
  // Planning and publishing have to succeed during the outage. The connection
  // indicator expires three heartbeats after the last acknowledgement.
  await host.until(
    (c) => c.page.evaluate(() => !window.controllerQA.tvConnected()),
    "host still sees TV",
    stale + 10000
  );
  console.log("TV disappearance detected after", Date.now() - droppedAt, "ms");
  await tv.offline(false);
  await tv.reload();
  await tv.wait("tv-lobby-qr");
  await host.until(
    (c) => c.page.evaluate(() => window.controllerQA.tvConnected()),
    "TV not restored",
    30000
  );
  assert.deepEqual((await host.party()).party.playlist, list);
  mark(
    "TV invitation via scanner, browser seat after interrupted reload and retry, live roster 1/2/3, TV drop and synchronized room list"
  );
  assert.deepEqual(h.errors, []);
} catch (error) {
  for (const c of h.clients) {
    await c.shot("error");
    console.log(
      c.name,
      await c.route().catch(() => "?"),
      (
        await c.page.evaluate(() => document.body.innerText).catch(() => "")
      ).slice(0, 260),
      c.console.slice(-2)
    );
  }
  console.log(h.errors.slice(-3));
  throw error;
} finally {
  fs.writeFileSync(out + "/report.json", JSON.stringify(report, null, 2));
  await h.close();
}
