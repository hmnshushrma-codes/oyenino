# Oye Nino

Free guides, AI prompts and tools for building websites, apps, home servers and videos with code.

[![Website](https://img.shields.io/badge/oyenino.com-live-00F0A0?style=flat-square)](https://oyenino.com)
[![Instagram](https://img.shields.io/badge/@oye.nino-Instagram-E4405F?style=flat-square)](https://www.instagram.com/oye.nino)
[![YouTube](https://img.shields.io/badge/@oye__nino-YouTube-FF0000?style=flat-square)](https://youtube.com/@oye_nino)

## Start here

| What | Link | Format |
|------|------|--------|
| All free prompts and guides | [prompts.html](https://oyenino.com/prompts.html) | Landing page |
| Home Server Starter Pack | [starter-pack.html](https://oyenino.com/starter-pack.html) | Gated guide |
| Git and GitHub beginner guide | [git-github-guide.html](https://oyenino.com/git-github-guide.html) | Gated guide |
| Video with d3.js and Claude | [d3-video-prompt.html](https://oyenino.com/d3-video-prompt.html) | Gated guide |
| AI Career Roadmap: 10 paths | [ai-career-roadmap.html](https://oyenino.com/ai-career-roadmap.html) | Gated guide |
| Website QA with AI | [qa-prompt.html](https://oyenino.com/qa-prompt.html) | Gated guide |
| The 1-Hour Club | [learn/](https://oyenino.com/learn/) | Open challenge |
| SQL cheat sheet | [sql-cheat-sheet.html](https://oyenino.com/sql-cheat-sheet.html) | Open page |

## What is inside

**Prompts:** 12+ free AI prompts for shopping websites, booking apps, AI agents, ecommerce stores, fraud detection, job hunting and more. Each is a standalone HTML page with a copy button.

**Guides:** step-by-step guides for home servers, Git and GitHub, frontend deploy, backend deploy and making videos with code. Guides mix public explainer content with gated prompts and steps.

**Demos:** working examples in `example/` and a live salon booking app at [book.oyenino.com](https://book.oyenino.com/).

## Free AI skills

### Code Video with d3.js

The file `skills/code-video-d3/SKILL.md` is a free, shareable AI skill that teaches AI coding agents how to make animated explainer videos with d3.js, Playwright and FFmpeg.

### Website QA Audit

The file `skills/website-qa/SKILL.md` is a free, shareable AI skill that teaches AI coding agents how to perform comprehensive website QA audits with Playwright and axe-core.

**Install either skill in Claude Code:**

```
mkdir -p .claude/skills
cp skills/code-video-d3/SKILL.md .claude/skills/
cp skills/website-qa/SKILL.md .claude/skills/
```

They also work with Cursor, Codex CLI and any agent that reads Markdown and runs shell commands. Attach them or drop them in the agent's context.

## How form-gated guides work

Some guides (Starter Pack, Git guide, Video guide, AI Career Roadmap) show public content that anyone can read, then ask for a name and email before unlocking the prompts, steps and cheat sheets. The sign-up is for sharing the guide and replying to questions. It is not a security wall.

The form submits to `forms.oyenino.com`, which records the data and returns a success response. On success, the page sets a flag in sessionStorage (or localStorage for the Starter Pack) and reveals the hidden content. `form-utils.js` handles validation, Turnstile CAPTCHA and device fingerprinting across all gated pages.

See `guide.md` for the full build guide, including IDs, CSS variables, the two patterns (static and dynamic) and the per-page checklist.

## AI Career Roadmap page

`ai-career-roadmap.html` supports the Instagram carousel and Reel about AI career paths ("Will AI take my job and what should I learn?"). Link to it from the post caption, bio and DMs: `https://oyenino.com/ai-career-roadmap.html`.

- **Public:** the H1, a short answer paragraph, the 10 path names with one line each, the "Your 30 day plan" headline, the FAQ (mirrored word for word in the FAQPage JSON-LD) and the "not a job or income guarantee" note.
- **Gate:** Pattern B, the same form, Turnstile and states as the Video guide. `formName: "ai_career_roadmap_gate"`, `source: "ai_career_roadmap_page"`. The unlock is remembered in sessionStorage under `ai_career_roadmap_unlocked`. The backend accepts any form name, so no Worker change is needed (adding it to `FORM_MAP` in the Worker only gives the notification email a nicer label).
- **Gated content:** `ai-career-roadmap-data.json`, fetched after unlock and rendered with `textContent` only. It holds each path's Learn, Tools, First project, How to earn, a 4 week plan, suggested time and proof of work, plus the 30 day plan, the scheduler template and the Next step links. It is disallowed in robots.txt for all bots.
- **30 day scheduler:** a gated "Build your 30 day scheduler" section. The reader picks a path, time per day, start date, level and output (Excel or Google Sheets), sees a live preview of the prompt and copies it for ChatGPT, Claude or Gemini. The answers stay in the browser and are never sent anywhere. The template lives in the JSON under `scheduler.template`; every `{{placeholder}}` is filled before copying.
- **GA4 events** (no personal data, no form answers): `roadmap_page_view`, `roadmap_form_start`, `roadmap_form_submit`, `roadmap_unlock`, `roadmap_path_open` (`path_number`), `roadmap_prompt_copy` (`path_number`, `output_type`) and `roadmap_next_click` (`target`). `form-utils.js` also sends its usual form events.
- **Checks:** `node scripts/check-ai-career-roadmap.js`.
- **OG image:** `ai-career-roadmap-og.jpg`, rendered with `node scripts/render-og-images.mjs career`.

## How to add a new gated guide

1. Copy `salon-booking-prompt.html` (Pattern B) or `booking-prompt.html` (Pattern A).
2. Change the title, meta tags, `formName`, `sessionStorage` key and hero content.
3. For Pattern B, create a JSON data file and update `renderPromptContent` to handle your data shape.
4. Run `node scripts/nav-add-link.mjs /your-page.html "Label"` to add the nav link to all pages.
5. Add the page to `index.html` (dropdown and mobile panel), `prompts.html`, `sitemap.xml`, `llms.txt` and the footer.
6. Run `node scripts/nav-mobile-breakpoint.mjs` to fix the hamburger breakpoint.
7. Run `node scripts/check-starter-pack.js`, `node scripts/check-git-github-guide.js` and `node scripts/check-ai-career-roadmap.js` to verify nothing broke.

## Repo map

```
index.html                    Portfolio and landing page
prompts.html                  All free prompts listing
form-utils.js                 Shared form validation (do not edit casually)
guide.md                      Build guide for form-gated pages
llms.txt                      AI-crawler-friendly site index
robots.txt                    Crawl rules
sitemap.xml                   Sitemap for search engines

*.html                        Individual prompt and guide pages
*-data.json                   Dynamic content for Pattern B pages

starter-pack-content.js       Gated content for the Starter Pack
starter-pack-render.js        Markdown renderer for the Starter Pack
git-github-guide-content.js   Gated content for the Git guide

skills/code-video-d3/SKILL.md Free AI skill: video with d3.js
skills/website-qa/SKILL.md    Free AI skill: website QA audit
example/                      Demo files and videos

learn/
  index.html                  The 1-Hour Club: 30-day learning challenge
  js/app.js                   Challenge entry point (ES module)
  js/storage.js               Centralised localStorage wrapper
  js/routine.js               Routine generation
  js/goals.js                 Goal management
  js/session.js               Session and timer
  js/progress.js              Streak and progress calculations
  js/calendar.js              ICS calendar export
  js/io.js                    JSON/CSV import and export
  js/render.js                DOM rendering utilities
  js/analytics.js             GA4 event wrapper
  js/resources.js             Printable resources and milestone card

scripts/
  nav-add-link.mjs            Add a nav link to all pages
  nav-mobile-breakpoint.mjs   Fix hamburger breakpoint after adding links
  render-og-images.mjs        Render social preview images (needs Chrome)
  check-starter-pack.js       Starter Pack checks (content, GA, SEO, nav)
  check-git-github-guide.js   Git guide checks
  check-ai-career-roadmap.js  AI Career Roadmap checks (meta, JSON-LD, data, scheduler, nav)
  check-qa-guide.js           Website QA guide checks
  check-learn.js              1-Hour Club checks (meta, JSON-LD, nav, analytics)
  test-learn.mjs              1-Hour Club unit tests (routine, progress, storage)
  build-starter-pack-content.mjs
  build-git-github-guide.mjs
  og/template.html             OG image template

.github/workflows/static.yml  Deploy to GitHub Pages
```

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. To test the unlock flow without submitting the live form, open the browser console and run:

```js
sessionStorage.setItem("d3_video_unlocked", "true"); location.reload();
```

## Checks and scripts

```bash
node scripts/check-starter-pack.js       # Content, GA personal data scan, SEO, nav
node scripts/check-git-github-guide.js    # Git guide content and config
node scripts/check-ai-career-roadmap.js   # AI Career Roadmap page, data and nav
node scripts/check-qa-guide.js            # Website QA guide checks
node scripts/check-learn.js               # 1-Hour Club page, nav, SEO, analytics
node scripts/test-learn.mjs               # 1-Hour Club unit tests
node scripts/nav-add-link.mjs /page.html "Label"   # Add nav link
node scripts/nav-mobile-breakpoint.mjs    # Fix hamburger breakpoint
node scripts/render-og-images.mjs         # Render all OG images (needs Chrome)
node scripts/render-og-images.mjs video   # Render only the video guide OG image
node scripts/render-og-images.mjs career  # Render only the AI Career Roadmap OG image
```

## GA no-personal-data rule

Never send personal data (name, email, phone, IP or anything that identifies a person) to Google Analytics, in any event, on any page. Send flags and categories only. `scripts/check-starter-pack.js` scans every GA call in `form-utils.js` and every `.html` page and fails if an event includes personal fields.

## Deploy

The site deploys via `.github/workflows/static.yml` to GitHub Pages. Push to `main` and the workflow builds and publishes the root directory.

## Follow along

- [oyenino.com](https://oyenino.com)
- [Instagram @oye.nino](https://www.instagram.com/oye.nino)
- [YouTube @oye_nino](https://youtube.com/@oye_nino)
