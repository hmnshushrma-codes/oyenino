#!/usr/bin/env node
// Checks the Website QA guide page, skill, sample report, nav, SEO and analytics.
// No dependencies. Run from anywhere: node scripts/check-qa-guide.js
// Exits with code 1 if anything fails.
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const exists = (f) => fs.existsSync(path.join(ROOT, f));
const failures = [];
let passes = 0;
function check(ok, msg) { if (ok) passes++; else failures.push(msg); }

// ---------- 1. Page exists and loads ----------
check(exists("qa-prompt.html"), "qa-prompt.html must exist");
const page = read("qa-prompt.html");

// ---------- 2. SEO meta ----------
check(/<title>.*Website QA.*<\/title>/.test(page), "Page title must mention Website QA");
check(/<meta name="description"[^>]+content="[^"]{50,}"/i.test(page), "Meta description must be at least 50 chars");
check(/<link rel="canonical" href="https:\/\/oyenino\.com\/qa-prompt\.html"/.test(page), "Canonical URL must point to qa-prompt.html");
check(/property="og:title"/.test(page), "OG title meta tag missing");
check(/property="og:description"/.test(page), "OG description meta tag missing");
check(/property="og:image"/.test(page), "OG image meta tag missing");
check(/property="og:url"/.test(page), "OG url meta tag missing");
check(/name="twitter:card"/.test(page), "Twitter card meta tag missing");
check(/name="twitter:image"/.test(page), "Twitter image meta tag missing");
check(/"@type":\s*"TechArticle"/.test(page), "Structured data TechArticle missing");
check(/"@type":\s*"FAQPage"/.test(page), "Structured data FAQPage missing");
check(/"@type":\s*"BreadcrumbList"/.test(page), "Structured data BreadcrumbList missing");

// ---------- 3. Gate form ----------
check(/formName:\s*"qa_prompt_gate"/.test(page), 'formName must be "qa_prompt_gate"');
check(/source:\s*"qa_prompt_page"/.test(page), "Form source must be qa_prompt_page");
check(page.includes('<script src="/form-utils.js"></script>'), "Page must use form-utils.js");
check(/class="cf-turnstile[^"]*"[^>]*data-sitekey="/.test(page), "Turnstile widget missing");
check(/id="marketingConsent"/.test(page), "Marketing consent checkbox must exist");
check(/href="\/privacy-policy\.html"/.test(page), "Privacy policy link missing");
check(/18 or older/.test(page), "18+ age notice missing");
check((page.match(/id="gateForm"/g) || []).length === 1, "Exactly one gate form expected");
check(/qa_prompt_unlocked/.test(page), "sessionStorage key must be qa_prompt_unlocked");

// ---------- 4. Canonical prompt ----------
check(/id="qaPromptCanonical"/.test(page), "Canonical prompt script tag missing");
check(/Universal Website QA Audit Prompt/.test(page), "Canonical prompt must contain the full prompt title");
check(/\{\{URL\}\}/.test(page), "Prompt must contain {{URL}} placeholder for configurator");
check(/\{\{CATEGORY\}\}/.test(page), "Prompt must contain {{CATEGORY}} placeholder");
check(/\{\{MODE\}\}/.test(page), "Prompt must contain {{MODE}} placeholder");
check(/\{\{BROWSERS\}\}/.test(page), "Prompt must contain {{BROWSERS}} placeholder");

// Key prompt sections present
check(/Role and objective/.test(page), "Prompt section 01 (Role) missing");
check(/Website configuration/.test(page), "Prompt section 02 (Config) missing");
check(/Authorization and responsible testing/.test(page), "Prompt section 03 (Auth) missing");
check(/Responsive design and viewport testing/.test(page), "Prompt section 08 (Responsive) missing");
check(/Accessibility audit using axe-core/.test(page), "Prompt section 12 (Accessibility) missing");
check(/Performance testing/.test(page), "Prompt section 13 (Performance) missing");
check(/Final audit deliverables/.test(page), "Prompt section 25 (Deliverables) missing");
check(/Execution workflow/.test(page), "Prompt section 26 (Workflow) missing");
check(/Created by OyeNino/.test(page), "Prompt must end with OyeNino attribution");

// ---------- 5. Configurator ----------
check(/id="cfgUrl"/.test(page), "Configurator URL field missing");
check(/id="cfgCategory"/.test(page), "Configurator category field missing");
check(/id="cfgMode"/.test(page), "Configurator mode field missing");
check(/id="cfgMaxPages"/.test(page), "Configurator max pages field missing");
check(/id="cfgBrowsers"/.test(page), "Configurator browsers field missing");
check(/id="cfgResolutions"/.test(page), "Configurator resolutions field missing");
check(/id="cfgSourceCode"/.test(page), "Configurator source code field missing");
check(/id="chkAccessibility"/.test(page), "Configurator accessibility checkbox missing");
check(/id="chkPerformance"/.test(page), "Configurator performance checkbox missing");
check(/id="chkFunctional"/.test(page), "Configurator functional checkbox missing");
check(/id="chkSEO"/.test(page), "Configurator SEO checkbox missing");
check(/id="chkEvidence"/.test(page), "Configurator evidence checkbox missing");

// Copy and download buttons
check(/id="btnCopyPrompt"/.test(page), "Copy prompt button missing");
check(/id="btnDownloadMd"/.test(page), "Download .md button missing");
check(/id="btnDownloadTxt"/.test(page), "Download .txt button missing");

// ---------- 6. Pre-gate educational content ----------
check(/id="what-is-qa"/.test(page), "Section: What is QA missing");
check(/id="why-qa-matters"/.test(page), "Section: Why QA matters missing");
check(/id="what-testing-finds"/.test(page), "Section: What testing finds missing");
check(/id="playwright-axecore"/.test(page), "Section: Playwright and axe-core missing");
check(/id="hardware-requirements"/.test(page), "Section: Hardware requirements missing");
check(/id="software-setup"/.test(page), "Section: Software setup missing");
check(/id="ai-assistants"/.test(page), "Section: AI assistants missing");
check(/id="deliverables"/.test(page), "Section: Deliverables missing");
check(/id="sample-report"/.test(page), "Section: Sample report missing");
check(/id="responsible-use"/.test(page), "Section: Responsible use missing");
check(/id="faq"/.test(page), "Section: FAQ missing");

// TOC
check(/id="tocSidebar"/.test(page), "Sticky TOC sidebar missing");

// ---------- 7. Navigation ----------
check(/aria-current="page"/.test(page), "qa-prompt.html must have aria-current=page on its own nav link");
check(/href="\/prompts\.html"/.test(page), "Nav link to prompts.html missing");
check(/href="\/starter-pack\.html"/.test(page), "Nav link to starter-pack.html missing");
check(/href="\/git-github-guide\.html"/.test(page), "Nav link to git-github-guide.html missing");
check(/href="\/d3-video-prompt\.html"/.test(page), "Nav link to d3-video-prompt.html missing");

// Nav on other pages
const d3Page = read("d3-video-prompt.html");
check(/href="\/qa-prompt\.html"/.test(d3Page), "d3-video-prompt.html must link to qa-prompt.html");
const gitPage = read("git-github-guide.html");
check(/href="\/qa-prompt\.html"/.test(gitPage), "git-github-guide.html must link to qa-prompt.html");

// Index dropdown and mobile panel
const indexPage = read("index.html");
check(/href="\/qa-prompt\.html"[^>]*data-ga="nav_qa_audit"/.test(indexPage), "index.html dropdown must have qa-prompt.html link");
check(/qa-prompt\.html"[^>]*>.*Website QA/s.test(indexPage), "index.html mobile panel must have Website QA link");

// Prompts page
const promptsPage = read("prompts.html");
check(/href="\/qa-prompt\.html"/.test(promptsPage), "prompts.html must have qa-prompt.html card");
check(/Website QA with AI/.test(promptsPage), "prompts.html card must mention Website QA with AI");

// ---------- 8. GA no-personal-data ----------
// Check that no GA event in qa-prompt.html sends personal fields
const gaPatterns = /gtag\s*\(\s*["']event["']\s*,\s*["'][^"']+["']\s*,\s*\{([^}]*)\}/g;
const personalFields = /\b(name|email|phone|url|website_url|visitor_name|user_email|ip)\s*:/i;
let gaMatch;
while ((gaMatch = gaPatterns.exec(page))) {
  check(!personalFields.test(gaMatch[1]), "GA event sends personal data: " + gaMatch[1].trim().slice(0, 80));
}
// track() helper: check that no personal data is passed
const trackCalls = page.match(/track\(\s*"[^"]+"\s*,\s*\{[^}]*\}/g) || [];
for (const call of trackCalls) {
  check(!personalFields.test(call), "track() sends personal data: " + call.slice(0, 80));
}

// ---------- 9. Sitemap ----------
const sitemap = read("sitemap.xml");
check(sitemap.includes("oyenino.com/qa-prompt.html"), "sitemap.xml must include qa-prompt.html");

// ---------- 10. llms.txt ----------
const llms = read("llms.txt");
check(llms.includes("qa-prompt.html"), "llms.txt must reference qa-prompt.html");

// ---------- 11. README ----------
const readme = read("README.md");
check(readme.includes("qa-prompt.html"), "README.md must reference qa-prompt.html");
check(readme.includes("skills/website-qa/SKILL.md"), "README.md must reference the QA skill");

// ---------- 12. Skill file ----------
check(exists("skills/website-qa/SKILL.md"), "skills/website-qa/SKILL.md must exist");
if (exists("skills/website-qa/SKILL.md")) {
  const skill = read("skills/website-qa/SKILL.md");
  check(skill.length > 500, "Skill file must be substantial (>500 chars)");
  check(/Playwright/.test(skill), "Skill must mention Playwright");
  check(/axe-core/.test(skill), "Skill must mention axe-core");
  check(/oyenino/.test(skill), "Skill must credit OyeNino");
}

// ---------- 13. Sample report ----------
check(exists("example/qa-audit/report.html"), "example/qa-audit/report.html must exist");
if (exists("example/qa-audit/report.html")) {
  const report = read("example/qa-audit/report.html");
  check(report.length > 1000, "Sample report must be substantial (>1000 chars)");
  check(/fictional/i.test(report), "Sample report must be clearly labeled as fictional");
  check(/ExampleShop/i.test(report), "Sample report must use the fictional site name");
}

// ---------- 14. Accessibility basics ----------
check(/aria-label="Main"/.test(page), "Nav must have aria-label");
check(/aria-label="Menu"/.test(page), "Mobile toggle must have aria-label");
check(/aria-expanded=/.test(page), "FAQ buttons must have aria-expanded");
check(/role="region"/.test(page), "FAQ answers must have role=region");
check(/role="alert"/.test(page), "Form error must have role=alert");
check(/<h1[^>]*>/.test(page), "Page must have an h1");
check((page.match(/<h1[^>]*>/g) || []).length === 1, "Page must have exactly one h1");

// ---------- Done ----------
console.log(`\n  QA Guide Check: ${passes} passed, ${failures.length} failed\n`);
if (failures.length) {
  failures.forEach((f) => console.log("  FAIL " + f));
  console.log("");
  process.exit(1);
} else {
  console.log("  All checks passed.\n");
}
