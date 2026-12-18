#!/usr/bin/env node
/**
 * check-learn.js — Validation checks for The 1-Hour Club (learn/index.html)
 * Run: node scripts/check-learn.js
 * Exits with code 1 if any check fails.
 *
 * Covers: SEO meta, JSON-LD, heading hierarchy, a11y, nav links,
 * sitemap, llms.txt, no PII in analytics, no mandatory gate, module structure.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const exists = (f) => fs.existsSync(path.join(ROOT, f));

let passed = 0;
const failures = [];
function check(ok, msg) { if (ok) passed++; else failures.push(msg); }

// ---------- 1. Page exists ----------
check(exists("learn/index.html"), "learn/index.html must exist");
const page = read("learn/index.html");

// ---------- 2. SEO meta ----------
const title = (page.match(/<title>([^<]*)<\/title>/) || [])[1];
check(title && title.length <= 65, "title present and under 65 chars");
check(title && /1-Hour Club|learning/i.test(title), "title mentions challenge");

const desc = (page.match(/<meta name="description" content="([^"]*)"/) || [])[1];
check(desc && desc.length >= 50 && desc.length <= 160, "meta description 50-160 chars");

check(/<html lang="en">/.test(page), "html lang attribute");
check(page.includes('<link rel="canonical" href="https://oyenino.com/learn/"'), "canonical URL");
check(/<meta name="robots" content="index, follow"/.test(page), "robots meta");

// OG tags
["og:title", "og:description", "og:type", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt"].forEach(function (p) {
  check(new RegExp('property="' + p + '" content="[^"]+"').test(page), "meta " + p);
});

// Twitter tags
["twitter:card", "twitter:title", "twitter:description", "twitter:image"].forEach(function (n) {
  check(new RegExp('name="' + n + '" content="[^"]+"').test(page), "meta " + n);
});

// ---------- 3. JSON-LD ----------
const ldBlocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
check(ldBlocks.length > 0, "at least one JSON-LD block");
ldBlocks.forEach(function (block, i) {
  try { JSON.parse(block); check(true, "JSON-LD block " + (i + 1) + " parses"); }
  catch (e) { check(false, "JSON-LD block " + (i + 1) + " fails to parse: " + e.message); }
});
check(page.includes('"@type": "WebPage"') || page.includes('"@type":"WebPage"'), "JSON-LD WebPage");
check(page.includes('"@type": "FAQPage"') || page.includes('"@type":"FAQPage"'), "JSON-LD FAQPage");
check(page.includes('"@type": "BreadcrumbList"') || page.includes('"@type":"BreadcrumbList"'), "JSON-LD BreadcrumbList");
check(/"name":\s*"Himanshu"/.test(page), "JSON-LD author Himanshu");

// ---------- 4. Heading hierarchy ----------
const headings = [...page.replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]);
check(headings.filter(h => h === 1).length === 1, "exactly one H1");
check(headings.every((h, i) => i === 0 || h <= headings[i - 1] + 1), "no heading level skips");

// ---------- 5. Accessibility ----------
check(!/<img(?![^>]*\balt=)[^>]*>/.test(page), "every img has alt text");
check(/aria-label="Menu"/.test(page), "mobile toggle has aria-label");
check(/aria-live="polite"/.test(page), "timer has aria-live");
check(/<noscript>/.test(page), "noscript message present");
check(/focus-visible/.test(page), "focus-visible styles");

// ---------- 6. No mandatory gate on content ----------
check(!/id="gate-section"/.test(page), "no gate-section blocking content");
check(!/id="prompt-content"/.test(page), "no prompt-content gate pattern");
// Framework section should not have display:none or hidden class
check(!/id="framework"[^>]*class="[^"]*hidden/.test(page), "framework section not hidden");

// ---------- 7. Module structure ----------
const modules = ["app.js", "storage.js", "goals.js", "routine.js", "progress.js", "calendar.js", "io.js", "resources.js", "analytics.js"];
modules.forEach(function (m) {
  check(exists("learn/js/" + m), "learn/js/" + m + " exists");
});
check(page.includes('type="module" src="/learn/js/app.js"'), "app.js loaded as ES module");
check(page.includes('src="/form-utils.js"'), "form-utils.js loaded");

// ---------- 8. Navigation ----------
const htmlFiles = [];
function findHtml(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "dist") return;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findHtml(p);
    else if (e.name.endsWith(".html")) htmlFiles.push(p);
  });
}
findHtml(ROOT);

let navCount = 0;
htmlFiles.forEach(function (f) {
  const rel = path.relative(ROOT, f);
  if (rel === "learn/index.html") return; // skip self
  const content = fs.readFileSync(f, "utf8");
  const hasNav = content.includes('class="nav-links"') || content.includes('class="nav-center"');
  if (!hasNav) return;
  const hasPrompts = content.includes('href="/prompts.html"');
  if (!hasPrompts) return; // Skip pages with their own nav (little-creators, noir-studio)
  if (content.includes('href="/learn/"')) navCount++;
  else check(false, rel + " missing /learn/ nav link");
});
check(navCount > 0, "at least one page has /learn/ nav link (found " + navCount + ")");

// index.html dropdown and mobile panel
const indexHtml = read("index.html");
check(indexHtml.includes('href="/learn/"'), "index.html has /learn/ link");
check(/dd-menu[\s\S]*?\/learn\//.test(indexHtml), "index.html dropdown has /learn/");
check(/mp-link[\s\S]*?\/learn\//.test(indexHtml), "index.html mobile panel has /learn/");

// ---------- 9. Discovery files ----------
const sitemap = read("sitemap.xml");
check(sitemap.includes("https://oyenino.com/learn/"), "sitemap has /learn/");

const llms = read("llms.txt");
check(llms.includes("/learn/") || llms.includes("1-Hour Club"), "llms.txt has learn entry");

// ---------- 10. Analytics — no PII ----------
// Scan for PII field names in analytics calls within learn/ JS files
const piiFields = ["name", "email", "phone", "subject", "objective", "notes", "reflection", "learned", "difficult"];
modules.forEach(function (m) {
  if (!exists("learn/js/" + m)) return;
  const src = read("learn/js/" + m);
  // Look for gtag/oyeTrackEvent/track calls with PII
  const calls = src.match(/(gtag|oyeTrackEvent|_send)\s*\([^)]+\)/g) || [];
  calls.forEach(function (call) {
    piiFields.forEach(function (field) {
      // Check for field as an object key: field: or "field":
      const pattern = new RegExp('\\b' + field + '\\s*:');
      if (pattern.test(call) && field !== "name" /* "name" appears as event name param */) {
        // Double-check it's actually a param not a function parameter
        if (call.includes(field + ":") || call.includes('"' + field + '":')) {
          check(false, m + ": analytics call may contain PII field '" + field + "': " + call.substring(0, 80));
        }
      }
    });
  });
});

// ---------- 11. Community form ----------
check(page.includes('formName: "learn_community_join"'), "community form has correct formName");
check(!page.includes('id="gate-phone"'), "no phone field in learn page gate");
check(page.includes('href="/privacy-policy.html"'), "privacy policy link present");
check(/18 or older/.test(page), "18+ age notice");

// ---------- 12. Turnstile ----------
check(/class="cf-turnstile"/.test(page), "Turnstile widget present");

// ---------- REPORT ----------
console.log("\n  Learn Check: " + passed + " passed, " + failures.length + " failed\n");
if (failures.length) {
  failures.forEach(function (f) { console.log("  FAIL: " + f); });
  console.log("");
}
process.exit(failures.length > 0 ? 1 : 0);
