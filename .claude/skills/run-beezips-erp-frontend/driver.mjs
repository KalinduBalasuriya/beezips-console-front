#!/usr/bin/env node
/**
 * Drive the Beezips ERP frontend in a real (headless) Chrome and take
 * screenshots. Agent tooling, not product code.
 *
 *   node .claude/skills/run-beezips-erp-frontend/driver.mjs [options] <step> [<step> ...]
 *
 * Options
 *   --base <url>      app origin (default http://localhost:3000)
 *   --mobile          375×812 viewport instead of 1366×900
 *   --channel <name>  installed browser to use: chrome (default) or msedge
 *   --out <dir>       screenshot folder (default <OS temp>/beezips-shots). The
 *                     default folder is cleaned on every run: screenshots
 *                     older than a day are deleted. An --out folder is never
 *                     cleaned — choose one to keep pictures.
 *   --headed          show the browser window
 *
 * Steps, run in order (quote any step with spaces):
 *   goto:<path>          open a route, e.g. goto:/finance/profit-loss
 *   wait:<text>          wait (30 s) until the text is visible
 *   click:<name>         click the first button/link with that accessible name
 *   fill:<label>=<value> type into the input with that aria-label
 *   text:<css>           print the innerText of the first match
 *   shot:<name>          full-page screenshot -> <out>/<name>.png
 *   snap:<name>          viewport-only screenshot; use it for an open dialog,
 *                        which a full-page shot stitches onto the page behind
 *   overflow             print sideways page overflow in px (0 = none)
 *   sleep:<ms>           pause
 *
 * Exits 1 if a step fails or the page logged console errors.
 */
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";

/* playwright-core lives outside the repo so package.json stays untouched;
   see SKILL.md › Setup */
const TOOLS = join(homedir(), ".cache", "beezips-run-tools");
let chromium;
try {
  ({ chromium } = createRequire(join(TOOLS, "noop.js"))("playwright-core"));
} catch {
  console.error(
    `playwright-core not found in ${TOOLS}.\n` +
      `Run: npm install --prefix "${TOOLS}" playwright-core@1`,
  );
  process.exit(2);
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  if (i === -1) return fallback;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return false;
  args.splice(i, 1);
  return true;
};

const base = opt("--base", "http://localhost:3000").replace(/\/+$/, "");
const channel = opt("--channel", "chrome");
const DEFAULT_OUT = join(tmpdir(), "beezips-shots");
const out = opt("--out", DEFAULT_OUT);
const mobile = flag("--mobile");
const headed = flag("--headed");
const steps = args;
if (steps.length === 0) {
  console.error("No steps given. Example: goto:/finance/profit-loss shot:pl");
  process.exit(2);
}
mkdirSync(out, { recursive: true });

/* the default folder never grows: screenshots from earlier days go. A day,
   not every run, so a desktop run and the --mobile run after it keep both. */
if (out === DEFAULT_OUT) {
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const name of readdirSync(out)) {
    if (!name.endsWith(".png")) continue;
    const file = join(out, name);
    try {
      if (statSync(file).mtimeMs < dayAgo) {
        unlinkSync(file);
        removed++;
      }
    } catch {
      /* in use or already gone: try again next run */
    }
  }
  if (removed) console.log(`cleaned ${removed} old screenshot(s) from ${out}`);
}

const browser = await chromium.launch({ channel, headless: !headed });
/* the API runs on https://localhost with a dev certificate */
const ctx = await browser.newContext({
  viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 900 },
  ignoreHTTPSErrors: true,
});
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

let failed = false;
try {
  for (const step of steps) {
    const at = step.indexOf(":");
    const cmd = at === -1 ? step : step.slice(0, at);
    const arg = at === -1 ? "" : step.slice(at + 1);
    switch (cmd) {
      case "goto":
        await page.goto(base + arg, { waitUntil: "domcontentloaded" });
        break;
      case "wait":
        /* visible only: some titles also exist hidden earlier in the DOM,
           and .first() alone would wait on that copy forever */
        await page.getByText(arg).locator("visible=true").first().waitFor({ timeout: 30000 });
        break;
      case "click": {
        /* exact name first ("Profit" must not hit "Profit & Loss"); then a
           name containing it — a Quick Action card's name on desktop includes
           its description ("Add income Record distributor payment"), which is
           hidden on a phone. Visible matches only. */
        const byName = (exact) =>
          page.getByRole("button", { name: arg, exact })
            .or(page.getByRole("link", { name: arg, exact }))
            .locator("visible=true");
        const target = (await byName(true).count()) > 0 ? byName(true) : byName(false);
        await target.first().click();
        break;
      }
      case "fill": {
        const [label, ...rest] = arg.split("=");
        await page.getByLabel(label, { exact: true }).first().fill(rest.join("="));
        break;
      }
      case "text":
        console.log(await page.locator(arg).first().innerText());
        break;
      case "shot":
      case "snap": {
        const file = join(out, `${arg || cmd}.png`);
        /* caret: "initial" — hiding the caret edits input styles, which React
           reports as a hydration mismatch if the shot lands before hydration */
        await page.screenshot({ path: file, fullPage: cmd === "shot", caret: "initial" });
        console.log(`screenshot ${file}`);
        break;
      }
      case "overflow":
        console.log(
          "overflow",
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        );
        break;
      case "sleep":
        await page.waitForTimeout(Number(arg) || 500);
        break;
      default:
        throw new Error(`unknown step "${step}"`);
    }
    console.log(`ok   ${step}`);
  }
} catch (e) {
  failed = true;
  console.error(`FAIL ${e.message.split("\n")[0]}`);
  await page.screenshot({ path: join(out, "failure.png") }).catch(() => {});
  console.error(`screenshot ${join(out, "failure.png")}`);
} finally {
  if (errors.length) {
    failed = true;
    console.error(`console errors (${errors.length}):\n  ` + errors.slice(0, 5).join("\n  "));
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
