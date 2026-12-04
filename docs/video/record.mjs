// Drives the real Sluice app (landing page, then /app) on the live network and records it.
// Each scene lasts at least as long as its narration clip; the scene start times go to
// out/timeline.json so render.sh can lay the voice over the video in sync.
// Inputs (env, set by render.sh): UI_URL, REPO_URL, OUT_DIR, VIEW_W, VIEW_H, LEAD_MS, TAIL_MS.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, readdirSync, renameSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const env = (k) => {
  if (!process.env[k]) throw new Error(`Set ${k} (render.sh does this)`);
  return process.env[k];
};
const UI = env("UI_URL");
const REPO = env("REPO_URL");
const OUT = env("OUT_DIR");
const W = Number(env("VIEW_W"));
const H = Number(env("VIEW_H"));
const LEAD = Number(env("LEAD_MS"));
const TAIL = Number(env("TAIL_MS"));

const { scenes } = JSON.parse(readFileSync(new URL("./scenes.json", import.meta.url), "utf8"));
const durations = JSON.parse(readFileSync(join(OUT, "audio", "durations.json"), "utf8"));

const browser = await chromium.launch();

// 1. Fresh chain, off camera: click New chain in the real UI and wait until the root is ready to accept.
{
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const p = await ctx.newPage();
  await p.goto(`${UI}/app`);
  await p.getByRole("button", { name: /New chain/ }).click();
  await p.getByRole("button", { name: /^Accept .*'s work$/ }).waitFor({ timeout: 120_000 });
  await ctx.close();
}

// 2. Recorded session.
const vidDir = join(OUT, "raw");
rmSync(vidDir, { recursive: true, force: true });
mkdirSync(vidDir, { recursive: true });
const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  colorScheme: "light",
  recordVideo: { dir: vidDir, size: { width: W, height: H } },
});

// Visible cursor, caption bar, highlight ring and full-screen cards: overlays only, the app is untouched.
await ctx.addInitScript(() => {
  const ready = () => {
    if (document.getElementById("__rec")) return;
    const root = document.createElement("div");
    root.id = "__rec";
    root.innerHTML = `
      <style>
        #__cur { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 22px; height: 22px;
          transform: translate(-100px,-100px); transition: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
        #__cur.down svg { transform: scale(.85); transform-origin: 2px 2px; }
        #__cap { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483646; pointer-events: none;
          max-width: 78%; padding: 12px 22px; border-radius: 12px; background: rgba(28,25,21,.92); color: #faf7f1;
          font: 500 22px/1.35 "Hanken Grotesk", system-ui, sans-serif; text-align: center; opacity: 0; transition: opacity .35s; }
        #__cap.on { opacity: 1; }
        #__ring { position: fixed; z-index: 2147483645; pointer-events: none; border: 3px solid #c2581f; border-radius: 14px;
          box-shadow: 0 0 0 9999px rgba(28,25,21,.18); opacity: 0; transition: all .45s ease; }
        #__ring.on { opacity: 1; }
        #__card { position: fixed; inset: 0; z-index: 2147483644; background: #f4efe6; color: #1c1915; display: none;
          flex-direction: column; justify-content: center; padding: 0 9vw; font-family: "Hanken Grotesk", system-ui, sans-serif; }
        #__card.on { display: flex; }
        #__card .k { font: 600 15px/1 "IBM Plex Mono", ui-monospace, monospace; letter-spacing: .12em; text-transform: uppercase; color: #c2581f; }
        #__card h1 { font: 700 96px/1 "Bricolage Grotesque Variable", "Bricolage Grotesque", system-ui, sans-serif; letter-spacing: -.03em; margin: 22px 0 26px; }
        #__card p { font-size: 30px; line-height: 1.4; max-width: 30ch; margin: 0 0 14px; color: #3d3730; }
        #__card .s { font: 500 20px/1.5 "IBM Plex Mono", ui-monospace, monospace; color: #6b6259; max-width: none; }
      </style>
      <div id="__card"></div><div id="__ring"></div><div id="__cap"></div>
      <div id="__cur"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2 L2 18 L6.5 13.8 L9.6 20.5 L12.4 19.3 L9.4 12.7 L15.5 12.7 Z" fill="#1c1915" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg></div>`;
    document.documentElement.appendChild(root);
    const cur = document.getElementById("__cur");
    const at = window.__curAt || [-100, -100];
    cur.style.transform = `translate(${at[0]}px,${at[1]}px)`;
    addEventListener("mousemove", (e) => { window.__curAt = [e.clientX, e.clientY]; cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener("mousedown", () => cur.classList.add("down"), true);
    addEventListener("mouseup", () => cur.classList.remove("down"), true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", ready);
  else ready();
});

const page = await ctx.newPage();
const t0 = Date.now(); // the video starts when the page opens
const now = () => Date.now() - t0;
const wait = (ms) => page.waitForTimeout(ms);
let mouse = [W / 2, H / 2];

const moveTo = async (x, y, ms = 900) => {
  const steps = Math.max(12, Math.round(ms / 16));
  const [sx, sy] = mouse;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in-out
    await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
  }
  mouse = [x, y];
};
const center = async (loc) => {
  const b = await loc.boundingBox();
  if (!b) throw new Error("element not visible");
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const hover = async (loc, ms) => { const [x, y] = await center(loc); await moveTo(x, y, ms); };
const click = async (loc) => {
  await hover(loc, 1000);
  await wait(350);
  await page.mouse.down(); await wait(90); await page.mouse.up();
};
const scrollToY = (y, ms = 1400) =>
  page.evaluate(([y, ms]) => new Promise((done) => {
    document.documentElement.style.scrollBehavior = "auto";
    const s = scrollY, d = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)) - s, t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      scrollTo(0, s + d * e); k < 1 ? requestAnimationFrame(f) : done(); };
    requestAnimationFrame(f);
  }), [y, ms]);
const scrollToEl = async (loc, offset = 90, ms) => {
  const top = await loc.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await scrollToY(top - offset, ms);
};
let currentCaption = "";
const caption = (text) => (currentCaption = text, page.evaluate((t) => {
  const c = document.getElementById("__cap"); if (!c) return;
  if (t) { c.textContent = t; c.classList.add("on"); } else c.classList.remove("on");
}, text));
const ring = async (loc, pad = 8) => {
  if (!loc) return page.evaluate(() => document.getElementById("__ring")?.classList.remove("on"));
  const b = await loc.boundingBox();
  await page.evaluate(([b, pad]) => {
    const r = document.getElementById("__ring");
    Object.assign(r.style, { left: `${b.x - pad}px`, top: `${b.y - pad}px`, width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px` });
    r.classList.add("on");
  }, [b, pad]);
};
const card = (html) => page.evaluate((h) => {
  const c = document.getElementById("__card");
  if (h) { c.innerHTML = h; c.classList.add("on"); } else c.classList.remove("on");
}, html);
const pane = (name) => page.locator(`article[aria-label="${name}'s view"]`);
const paneNames = ["RetailCo", "AcmeIT", "PixelStudio", "Priya"];

const actions = {
  async title() {}, // the card is put up before the clock starts, see below
};
const titleCard = () =>
  card(`<span class="k">HackCanton Season 4 · Built on Canton</span><h1>Sluice</h1>
      <p>One client sign-off pays the whole subcontract chain on time.</p>
      <p>No firm sees anyone else's contract.</p>`);
Object.assign(actions, {
  async landing() {
    await card("");
    await wait(600);
    await scrollToY(H * 0.9, 2600);
    await wait(500);
    await scrollToY(0, 1600);
    const cta = page.locator('a[href="/app"]').first();
    await click(cta);
    await page.waitForURL(/\/app$/);
    await pane("Priya").getByText(/₹/).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await caption(currentCaption);
  },
  async rules() {
    const rules = page.locator(".rule");
    for (let i = 0; i < (await rules.count()); i++) {
      await ring(rules.nth(i), 4);
      await hover(rules.nth(i).locator(".rule-head"), 900);
      await wait(Math.max(1500, (durations.rules * 1000) / 3 - 1400));
    }
    await ring(null);
  },
  async panes() {
    const navH = await page.evaluate(() => document.querySelector("nav, header")?.getBoundingClientRect().height ?? 0);
    await scrollToEl(page.locator(".panes"), navH + 18, 1500);
    for (const n of paneNames) {
      await hover(pane(n).locator(".pane-name"), 1300);
      await wait(1600);
    }
  },
  async priya() {
    await ring(pane("Priya").locator(".pane-section").first());
    await hover(pane("Priya").getByText(/₹3,50,000/).first(), 1000);
    await wait(4200);
    await ring(pane("AcmeIT").locator(".pane-section").first());
    await hover(pane("AcmeIT").getByText(/₹10,00,000/).first(), 1100);
    await wait(2600);
    await ring(null);
  },
  async accept() {
    const btn = pane("RetailCo").getByRole("button", { name: /^Accept .*'s work$/ });
    await click(btn);
    // Wait for the cascade: Priya's own node shows her contract accepted.
    await pane("Priya").getByText("Accepted", { exact: true }).first().waitFor({ timeout: 60_000 });
    await moveTo(W * 0.5, H * 0.35, 900);
    await wait(2200); // keep the cursor still; the cascade is the moment
  },
  async clocks() {
    const lines = page.locator(".link-meta");
    const n = await lines.count();
    for (let i = 0; i < n; i++) {
      const box = await lines.nth(i).boundingBox();
      if (!box || box.y > H - 60) continue;
      await hover(lines.nth(i), 700);
      await wait(500);
    }
  },
  async pay() {
    for (const n of ["RetailCo", "AcmeIT", "PixelStudio"]) {
      const btn = pane(n).getByRole("button", { name: /^Pay ₹/ });
      await btn.waitFor({ timeout: 60_000 });
      await click(btn);
      await pane(n).getByText(/Paid .*on time/).first().waitFor({ timeout: 60_000 });
      await wait(700);
    }
    await pane("Priya").getByText(/Paid .*on time/).first().waitFor({ timeout: 60_000 });
    await moveTo(W * 0.5, H * 0.3, 800);
    await wait(1200);
  },
  async privacy() {
    const panel = page.locator("section.privacy");
    await scrollToEl(panel, 80, 1600);
    await click(panel.getByRole("button", { name: /Run privacy check|Run again/ }));
    await panel.locator("table.matrix").waitFor({ timeout: 120_000 });
    await wait(400);
    await scrollToEl(panel, 80, 900);
    await hover(panel.locator(".verdict"), 900);
    await wait(1500);
    await hover(panel.locator("table.matrix"), 1100);
  },
  async history() {
    const h = pane("Priya").locator("details.history");
    await scrollToEl(pane("Priya"), 70, 1500);
    await scrollToEl(h, 160, 900);
    await click(h.locator("summary"));
    await wait(900);
    const csv = h.getByRole("button", { name: /Download CSV/ });
    await csv.scrollIntoViewIfNeeded();
    await scrollToEl(h, 120, 700);
    await hover(h.locator(".history-list li").first(), 900);
    await wait(1200);
    await hover(csv, 1000);
  },
  async end() {
    await moveTo(W + 40, H + 40, 600);
    await card(`<span class="k">HackCanton Season 4</span><h1>Sluice</h1>
      <p>Built on Canton.</p>
      <p class="s">${REPO.replace(/^https?:\/\//, "")}</p>
      <p class="s">Test token · not tax advice · no invented users</p>`);
  },
});

// Pre-roll: open the landing page and put the title card up; render.sh trims everything before the first scene.
await page.goto(`${UI}/`);
await page.evaluate(() => document.fonts.ready);
await titleCard();
await wait(800);

const timeline = [];
for (const s of scenes) {
  if (!actions[s.id]) throw new Error(`No action for scene ${s.id}`);
  const start = now();
  await caption(s.caption);
  await actions[s.id]();
  const minEnd = start + LEAD + durations[s.id] * 1000 + TAIL;
  const left = minEnd - now();
  if (left > 0) await wait(left);
  timeline.push({ id: s.id, start: start / 1000, end: now() / 1000 });
  console.log(`${s.id}: ${(start / 1000).toFixed(1)}s → ${(now() / 1000).toFixed(1)}s (voice ${durations[s.id].toFixed(1)}s)`);
}
await caption("");

await ctx.close();
await browser.close();
const [file] = readdirSync(vidDir).filter((f) => f.endsWith(".webm"));
renameSync(join(vidDir, file), join(OUT, "screen.webm"));
writeFileSync(join(OUT, "timeline.json"), JSON.stringify(timeline, null, 2));
