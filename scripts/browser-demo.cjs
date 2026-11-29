// Uses Playwright from an existing installation, supplied through PLAYWRIGHT_PATH.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { setTimeout: pause } = require("node:timers/promises");

async function main() {
  const base = process.argv[2] || "http://127.0.0.1:3000";
  const directory = process.argv[3] || process.env.SAATHI_CAPTURE_DIR || "docs/demo";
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
    await page.getByRole("button", { name: "Review opt-in audience" }).waitFor();
    await page.getByRole("button", { name: "Mostly walk-ins" }).click();
    assert.equal(await page.getByRole("button", { name: "Review opt-in audience" }).count(), 0);
    await page.getByRole("button", { name: "Plan an in-store offer" }).click();
    await page.getByRole("button", { name: "Print offer" }).waitFor();
    if (record) {
      await page.getByRole("heading", { name: "In-store happy hour" }).scrollIntoViewIfNeeded();
      await pause(6000);
    }
    await page.getByRole("button", { name: "Plan an in-store offer" }).click();
    await page.getByRole("button", { name: "Regular customers", exact: true }).click();
    await shot("01-dashboard", 10);
    await page.getByRole("heading", { name: "Sales by day and hour" }).evaluate(heading => heading.scrollIntoView({ block: "start", behavior: "instant" }));
    await shot("02-heatmap", 8);
    await page.getByRole("button", { name: "Ask Saathi" }).click();
    if (record) {
      await page.getByRole("button", { name: "Is hafte sales kam kyun hui?" }).click();
    } else {
      await page.evaluate(() => {
        window.SpeechRecognition = class {
          start() {
            queueMicrotask(() => {
              this.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "इस हफ्ते सेल्स कम क्यों हुई" } }] });
              this.onend();
            });
          }
        };
      });
      await page.getByRole("button", { name: "Speak your question" }).click();
      assert.equal(await page.getByRole("textbox", { name: "Question for Saathi" }).inputValue(), "इस हफ्ते सेल्स कम क्यों हुई");
      await page.getByRole("button", { name: "Send question" }).click();
    }
    await page.getByText("How I know this").click();
    await page.getByText("compare_periods", { exact: true }).waitFor();
    await shot("03-copilot-evidence", 17);
    await page.getByRole("button", { name: "Close Copilot" }).click();
    await page.getByRole("button", { name: "Review opt-in audience" }).click();
    await page.getByRole("heading", { name: "Review campaign" }).waitFor();
    await shot("04-draft", 14);
    await page.getByRole("button", { name: "Offer-first" }).click();
    await shot("05-approval", 12);
    await page.getByRole("button", { name: "Approve simulation" }).click();
    await page.getByRole("heading", { name: "Campaign approved" }).waitFor();
    if (record) await page.waitForFunction(() => Number(document.querySelector(".campaign-counts strong")?.textContent) >= 30);
    await shot("06-impact", 15);
    await page.getByRole("button", { name: "Close campaign" }).click();
    await page.getByText("Add cash sales from your register, if available").click();
    const fields = page.getByRole("spinbutton");
    await fields.nth(0).fill("100");
    await fields.nth(1).fill("150");
    await page.getByText("Digital + cash").first().waitFor();
    if (record) await pause(7000);
    assert.doesNotMatch(await page.locator(".hero-recovery strong").innerText(), /^₹0$/);
    assert.deepEqual(errors, []);
    const video = page.video();
    await context.close();
    if (video) {
      await video.saveAs(`${directory}/Paytm-Saathi-demo.webm`);
      await video.delete();
    }
    const mobile = await browser.newPage({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true });
    await mobile.goto(base);
    await mobile.getByRole("heading", { name: "Sharma Snacks & Chai" }).waitFor();
    await mobile.getByText("Add cash sales from your register, if available").click();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.setViewportSize({ width: 390, height: 844 });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.getByRole("button", { name: "Ask Saathi" }).click();
    await mobile.getByRole("dialog", { name: "Saathi Copilot" }).waitFor();
    console.log("Desktop Copilot and approval flow, mobile layout, and six screenshots passed.");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
