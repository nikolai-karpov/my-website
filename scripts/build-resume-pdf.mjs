#!/usr/bin/env node
/**
 * Build Nikolai_Karpov_Resume.pdf from resume/Nikolai_Karpov_Resume.html via Playwright.
 * Usage: node scripts/build-resume-pdf.mjs [out.pdf]
 */
import { mkdir, copyFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = resolve(root, "resume/Nikolai_Karpov_Resume.html");
const defaultOut = resolve(root, "resume/Nikolai_Karpov_Resume.pdf");
const outPath = resolve(process.argv[2] || defaultOut);

await mkdir(dirname(outPath), { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  await page.pdf({
    path: outPath,
    format: "A4",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
    preferCSSPageSize: true,
  });
  console.log(`Wrote ${outPath}`);
} finally {
  await browser.close();
}

const yandexDest = process.env.RESUME_YANDEX_DEST;
if (yandexDest) {
  await copyFile(outPath, yandexDest);
  console.log(`Copied to ${yandexDest}`);
}
