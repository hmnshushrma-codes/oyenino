# Website QA Audit with Playwright and axe-core

Audit a live website for accessibility violations, responsive layout bugs, broken functionality, performance issues and SEO problems. Playwright drives real browsers across viewports while axe-core runs WCAG checks on every page. Evidence is captured as screenshots, traces and structured JSON so nothing is hand-waved.

Works with any AI coding agent that can write files and run shell commands (Claude Code, Cursor, Codex CLI and similar). Made by Oye Nino (oyenino.com, Instagram @oye.nino).

## Installation

```bash
mkdir -p .claude/skills
cp skills/website-qa/SKILL.md .claude/skills/
```

Also works with Cursor (drop into `.cursor/rules/`), Codex CLI and any agent that reads Markdown.

## When to use

- The user wants to audit or test a website for bugs, accessibility issues or visual regressions.
- The user wants a responsive design check across phones, tablets and desktops.
- The user wants a WCAG accessibility report.
- The user wants to verify that forms, links and interactions work correctly.

Do not use for building or redesigning websites, security penetration testing, load testing or API testing.

## Requirements

Check before starting. Install what is missing.

```bash
node --version && npm --version
npx playwright --version
```

If Playwright is not installed globally, the workspace setup step will handle it.

## Authorization rules

- Only test websites the user has explicitly authorized. Ask if unclear.
- Never submit forms with real data, make purchases, delete content or perform any destructive action.
- Use read-only interactions: navigate, scroll, click to expand, hover. Nothing that changes state.
- Respect robots.txt and rate-limit requests (at least 1 second between page loads).

## Workflow

1. **Clarify** (ask only what is missing): target URL, audit profile, which categories.
   - **Quick** (default): homepage + 4 key pages, 3 viewports, accessibility + responsive only.
   - **Comprehensive**: up to 20 pages, 6 viewports, all categories.
   - **Deep**: full sitemap (up to 50 pages), all 10 viewports, all categories, cross-browser.
   - Categories: accessibility, responsive, functional, performance, SEO, cross-browser. Default is all that the profile includes.

2. **Discover pages.** Fetch the sitemap (`/sitemap.xml`), crawl navigation links, or accept a manual list. Deduplicate and cap at the profile limit.

3. **Create workspace and install deps.**

```bash
mkdir -p qa-audit && cd qa-audit
npm init -y
npm install playwright @axe-core/playwright
npx playwright install chromium
```

For cross-browser profiles, also install firefox and webkit:

```bash
npx playwright install firefox webkit
```

4. **Generate test suite.** Write test files into the structure below. Each test file is a standalone Playwright script.

5. **Execute tests.** Run all scripts, capture results. Continue past failures so every test runs.

```bash
node tests/accessibility.test.js
node tests/responsive.test.js
node tests/functional.test.js
node tests/performance.test.js
node tests/seo.test.js
```

6. **Collect evidence.** Every finding gets a screenshot. Store in `evidence/`. For complex interaction bugs, capture a Playwright trace.

7. **Generate reports.** Produce three files:
   - `REPORT.html` -- full findings with inline screenshots, sortable by severity.
   - `EXECUTIVE-SUMMARY.md` -- one-page summary with counts by severity and category.
   - `findings.json` -- machine-readable array of all findings.

8. **Provide summary.** State total findings by severity, top 3 issues, and a recommended fix order.

## Viewport configurations

| Name | Width | Height | Type |
|------|-------|--------|------|
| iPhone SE | 320 | 568 | Mobile |
| iPhone 14 | 390 | 844 | Mobile |
| iPhone 14 Pro Max | 430 | 932 | Mobile |
| iPad Mini | 768 | 1024 | Tablet |
| iPad Pro 12.9 | 1024 | 1366 | Tablet |
| Laptop | 1280 | 800 | Desktop |
| Desktop HD | 1440 | 900 | Desktop |
| Desktop Large | 1680 | 1050 | Desktop |
| Ultrawide | 2560 | 1080 | Desktop |
| 4K | 3840 | 2160 | Desktop |

Quick profile: iPhone 14, iPad Mini, Desktop HD.
Comprehensive profile: iPhone SE, iPhone 14, iPad Mini, Laptop, Desktop HD, Ultrawide.
Deep profile: all 10.

## Test file structure

```
qa-audit/
  tests/
    accessibility.test.js    # axe-core WCAG 2.1 AA scans
    responsive.test.js       # viewport screenshots + layout checks
    functional.test.js       # links, forms, navigation, interactions
    performance.test.js      # load times, resource sizes, Core Web Vitals
    seo.test.js              # meta tags, headings, structured data, robots
    cross-browser.test.js    # same checks on Chromium, Firefox, WebKit
  evidence/
    screenshots/             # named {page}-{viewport}-{finding}.png
    traces/                  # Playwright trace zips for complex bugs
  REPORT.html
  EXECUTIVE-SUMMARY.md
  findings.json
```

## accessibility.test.js skeleton

```js
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const results = [];

  for (const url of PAGES) {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();

    for (const v of axeResults.violations) {
      const screenshot = await page.screenshot({ fullPage: true });
      results.push({
        url,
        rule: v.id,
        impact: v.impact,       // critical, serious, moderate, minor
        description: v.description,
        nodes: v.nodes.length,
        evidence: `evidence/screenshots/${slugify(url)}-a11y-${v.id}.png`
      });
    }
  }

  await browser.close();
  // write results to findings.json
})();
```

## responsive.test.js skeleton

```js
const { chromium } = require('playwright');
const VIEWPORTS = [
  { name: 'iPhone 14', width: 390, height: 844 },
  { name: 'iPad Mini', width: 768, height: 1024 },
  { name: 'Desktop HD', width: 1440, height: 900 },
];

(async () => {
  const browser = await chromium.launch();
  const findings = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    for (const url of PAGES) {
      await page.goto(url, { waitUntil: 'networkidle' });

      // Check for horizontal overflow
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (overflow) {
        findings.push({ url, viewport: vp.name, issue: 'horizontal-overflow', severity: 'P1' });
      }

      // Check for text truncation, overlapping elements, tiny tap targets
      await page.screenshot({
        path: `evidence/screenshots/${slugify(url)}-${vp.name}.png`,
        fullPage: true
      });
    }
    await context.close();
  }

  await browser.close();
})();
```

## Severity model

| Level | Name | Meaning | Example |
|-------|------|---------|---------|
| P0 | Blocker | Site is unusable or data is lost | Page crashes, form submits silently fail |
| P1 | Critical | Major feature broken for a user group | Nav menu unreachable on mobile, missing alt text on key images |
| P2 | Major | Significant UX or accessibility issue | Horizontal scroll on tablet, color contrast below 4.5:1 |
| P3 | Minor | Cosmetic or low-impact issue | Slight misalignment at one breakpoint, missing meta description |
| P4 | Enhancement | Improvement opportunity | Could add focus indicators, could lazy-load images |

Map axe-core impact directly: critical = P1, serious = P2, moderate = P3, minor = P4. Promote to P0 only when the issue prevents core functionality.

## Report structure

### REPORT.html

- Header with site name, audit date, profile used, page count.
- Summary bar: counts per severity level, color-coded.
- Findings table: sortable by severity, category, page. Each row links to its screenshot.
- Each finding includes: page URL, description, severity, category, evidence screenshot (inline), how to reproduce, suggested fix.

### EXECUTIVE-SUMMARY.md

```markdown
# QA Audit: {site name}
**Date:** {date}  |  **Profile:** {profile}  |  **Pages tested:** {n}

## Summary
- P0 Blockers: {n}
- P1 Critical: {n}
- P2 Major: {n}
- P3 Minor: {n}
- P4 Enhancements: {n}

## Top issues
1. {description} (P{n}, {category})
2. ...
3. ...

## Recommended fix order
1. ...
```

### findings.json

```json
[
  {
    "id": "F001",
    "url": "https://example.com/about",
    "category": "accessibility",
    "severity": "P2",
    "title": "Color contrast below 4.5:1 on body text",
    "description": "Body text (#777) on white background has 4.1:1 contrast ratio.",
    "evidence": "evidence/screenshots/about-a11y-color-contrast.png",
    "status": "confirmed",
    "axeRule": "color-contrast",
    "suggestedFix": "Change text color to #595959 or darker."
  }
]
```

## Key rules

- **Never fabricate results.** Every finding must come from an actual test run. If a test fails to execute, report the failure, not an assumed result.
- **Never modify the website.** No injecting scripts that change content, no submitting forms, no clicking delete buttons. Read-only.
- **Deduplicate findings.** If the same color-contrast violation appears on 15 pages, report it once and list affected pages. Do not inflate the count.
- **Every finding needs evidence.** A screenshot, a trace, or a code snippet from the page. No evidence, no finding.
- **Distinguish confirmed vs needs-verification.** Mark automated findings (axe-core) as `confirmed`. Mark visual judgments (layout looks off) as `needs-verification`.
- **Run all tests to completion.** A crash in one test must not skip the rest. Wrap each test in try/catch and continue.
- **Respect rate limits.** Wait at least 1 second between page navigations. Do not hammer the server.

## Common mistakes

- Running axe-core before the page finishes loading, so dynamic content is missed.
- Testing only the homepage and missing broken layouts on inner pages.
- Reporting the same accessibility violation once per DOM node instead of grouping by rule.
- Forgetting to set `fullPage: true` on screenshots, so below-the-fold issues have no evidence.
- Not checking horizontal overflow, one of the most common responsive bugs.
- Using `page.goto` without `waitUntil: 'networkidle'`, so lazy-loaded content is not tested.

## Final answer format

Deliver `REPORT.html`, `EXECUTIVE-SUMMARY.md` and `findings.json`. Then in two or three lines: total findings by severity, the single most impactful issue, and a recommended next step (fix P0/P1 items, re-test after fixes, or expand to deep profile).
