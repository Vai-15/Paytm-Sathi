// Uses Playwright from an existing installation, supplied through PLAYWRIGHT_PATH.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { setTimeout: pause } = require("node:timers/promises");

async function main() {
  const base = process.argv[2] || "http://127.0.0.1:3000";
  const directory = process.argv[3] || "docs/demo";
  const record = process.env.SAATHI_RECORD === "1";
  const viewport = { width: 1440, height: 1000 };
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    fs.mkdirSync(directory, { recursive: true });
    const context = await browser.newContext({
      viewport,
      reducedMotion: record ? "no-preference" : "reduce",
      recordVideo: record ? { dir: directory, size: viewport } : undefined,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    async function shot(name, seconds) {
      await page.screenshot({ path: `${directory}/${name}.png` });
      if (record) await pause(seconds * 1000);
    }
    await page.goto(base);
    await page.getByRole("heading", { name: "Sharma Snacks & Chai" }).waitFor();
    await page.getByRole("button", { name: "Win back 48 regulars" }).waitFor();
    await shot("01-dashboard", 15);
    await page.getByRole("heading", { name: "Sales by day and hour" }).evaluate(heading => heading.scrollIntoView({ block: "start", behavior: "instant" }));
    await shot("02-heatmap", 14);
    await page.getByRole("button", { name: "Ask Saathi" }).click();
    await page.getByRole("button", { name: "Is hafte sales kam kyun hui?" }).click();
    await page.getByText("How I know this").click();
    await page.getByText("compare_periods", { exact: true }).waitFor();
    await shot("03-copilot-evidence", 17);
    await page.getByRole("button", { name: "Close Copilot" }).click();
    await page.getByRole("button", { name: "Win back 48 regulars" }).click();
    await page.getByRole("heading", { name: "Review campaign" }).waitFor();
    await shot("04-draft", 14);
    await page.getByRole("button", { name: "Offer-first" }).click();
    await shot("05-approval", 12);
    await page.getByRole("button", { name: "Approve simulation" }).click();
    await page.getByRole("heading", { name: "Campaign approved" }).waitFor();
    if (record) await page.waitForFunction(() => Number(document.querySelector(".campaign-counts strong")?.textContent) >= 30);
    await shot("06-impact", 15);
    await page.getByRole("button", { name: "Close campaign" }).click();
    assert.doesNotMatch(await page.locator(".hero-recovery strong").innerText(), /^₹0$/);
    assert.deepEqual(errors, []);
    const video = page.video();
    await context.close();
    if (video) {
      await video.saveAs(`${directory}/Paytm-Saathi-demo.webm`);
      await video.delete();
    }
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await mobile.goto(base);
    await mobile.getByRole("heading", { name: "Sharma Snacks & Chai" }).waitFor();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.getByRole("button", { name: "Ask Saathi" }).click();
    await mobile.getByRole("dialog", { name: "Saathi Copilot" }).waitFor();
    console.log("Desktop Copilot and approval flow, mobile layout, and six screenshots passed.");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
