#!/usr/bin/env node
// Checks for the AI Career Roadmap page (ai-career-roadmap.html + ai-career-roadmap-data.json).
// Run: node scripts/check-ai-career-roadmap.js   (exits 1 if any check fails)
// Covers: required meta, JSON-LD parses and matches the visible FAQ, no gated text in the public HTML,
// the data JSON loads with 10 paths x 4 weeks, the scheduler template fills for every answer combination,
// GA calls carry no personal data, the nav link is on every page, and robots, sitemap and llms.txt entries.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const PAGE = "ai-career-roadmap.html";
const DATA = "ai-career-roadmap-data.json";
const URL = "https://oyenino.com/ai-career-roadmap.html";

let passed = 0;
const failures = [];
function check(ok, label) {
  if (ok) passed++;
  else failures.push(label);
}
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const attr = (html, re) => (html.match(re) || [])[1];
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const stripTags = (s) => decode(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

const html = read(PAGE);

// ---------- Meta ----------
const title = attr(html, /<title>([^<]*)<\/title>/);
check(title && title.length < 60, `title present and under 60 chars (got ${title && title.length})`);
const desc = attr(html, /<meta name="description" content="([^"]*)"/);
check(desc && desc.length < 155, `meta description present and under 155 chars (got ${desc && desc.length})`);
check(/<html lang="en">/.test(html), "html lang attribute");
check(html.includes(`<link rel="canonical" href="${URL}" />`), "canonical URL");
for (const p of ["og:title", "og:description", "og:type", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt"]) {
  check(new RegExp(`<meta property="${p}" content="[^"]+"`).test(html), `meta ${p}`);
}
for (const n of ["twitter:card", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"]) {
  check(new RegExp(`<meta name="${n}" content="[^"]+"`).test(html), `meta ${n}`);
}
check(attr(html, /<meta property="og:url" content="([^"]+)"/) === URL, "og:url matches canonical");
const ogImg = attr(html, /<meta property="og:image" content="https:\/\/www\.oyenino\.com\/([^"]+)"/);
const ogPath = ogImg && path.join(ROOT, ogImg);
check(ogPath && fs.existsSync(ogPath), "OG image file exists");
if (ogPath && fs.existsSync(ogPath)) {
  const buf = fs.readFileSync(ogPath);
  check(buf.length < 300 * 1024, "OG image under 300 KB");
  // Read JPEG dimensions from the first SOF marker
  let w = 0, h = 0;
  for (let i = 2; i < buf.length - 9; ) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  check(w === 1200 && h === 630, `OG image is 1200x630 (got ${w}x${h})`);
}
check((html.match(/<h1[\s>]/g) || []).length === 1, "exactly one H1");
const h1 = stripTags(attr(html, /<h1>([\s\S]*?)<\/h1>/) || "");
check(h1 === "AI Career Roadmap: 10 Paths to Prepare For", `H1 text (got "${h1}")`);

// Heading order: no level jumps by more than one on the way down
const levels = [...html.replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]);
check(levels.every((l, i) => i === 0 || l <= levels[i - 1] + 1), `heading levels do not skip (${levels.join(",")})`);
check(!/<img(?![^>]*\balt=)[^>]*>/.test(html), "every img has alt text");

// AEO answer paragraph: 40 to 60 words, after the question label
const answer = stripTags(attr(html, /<p class="hero-answer" id="short-answer">([\s\S]*?)<\/p>/) || "")
  .replace("Will AI take my job, and what should I learn? ", "");
const words = answer.split(/\s+/).filter(Boolean).length;
check(words >= 40 && words <= 60, `answer paragraph is 40 to 60 words (got ${words})`);
check(html.includes("These are skills and roles to explore, not job or income guarantees."), "public disclaimer line");
check(html.includes(">Get the full roadmap, free</h2>"), "form heading");
check(html.includes(">Your 30 day plan</h2>"), "30 day plan headline");

// ---------- JSON-LD ----------
const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let graph = [];
check(blocks.length === 1, "one JSON-LD block");
try {
  graph = JSON.parse(blocks[0])["@graph"] || [];
  passed++;
} catch (e) {
  failures.push("JSON-LD parses: " + e.message);
}
const byType = (t) => graph.find((n) => n["@type"] === t);
for (const t of ["WebPage", "BreadcrumbList", "FAQPage"]) check(byType(t), `JSON-LD has ${t}`);
const faqLd = (byType("FAQPage") || { mainEntity: [] }).mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
const faqHtml = [...html.matchAll(/<button class="faq-q"[^>]*>([\s\S]*?)<span class="faq-arrow"[\s\S]*?<div class="faq-a"[^>]*>([\s\S]*?)<\/div>/g)]
  .map((m) => [stripTags(m[1]), stripTags(m[2])]);
check(faqHtml.length >= 4 && faqHtml.length <= 6, `visible FAQ has 4 to 6 questions (got ${faqHtml.length})`);
check(JSON.stringify(faqLd) === JSON.stringify(faqHtml), "FAQPage JSON-LD matches the visible FAQ word for word");
for (const q of ["Is this guide free?", "Do I need a technical degree?", "How long does it take to start?", "Can I get a 30 day plan as a spreadsheet?"]) {
  check(faqHtml.some(([n]) => n === q), `FAQ includes "${q}"`);
}
const crumbs = (byType("BreadcrumbList") || { itemListElement: [] }).itemListElement;
check(crumbs.length === 3 && crumbs[2].name === "AI Career Roadmap", "breadcrumb ends at this page");

// ---------- Data JSON ----------
let data = null;
try {
  data = JSON.parse(read(DATA));
  passed++;
} catch (e) {
  failures.push("data JSON loads: " + e.message);
}
const paths = (data && data.paths) || [];
check(paths.length === 10, `10 paths (got ${paths.length})`);
paths.forEach((p, i) => {
  const id = `path ${i + 1}`;
  check(p.num === i + 1, `${id}: numbered in order`);
  for (const k of ["title", "goodAt", "learn", "project", "earn", "proof"]) check(typeof p[k] === "string" && p[k].length > 0, `${id}: ${k}`);
  check(Array.isArray(p.tools) && p.tools.length >= 3, `${id}: tools list`);
  check(p.time && p.time.full && /1 hour/.test(p.time.full) && /30 minutes/.test(p.time.light || ""), `${id}: 1 hour and 30 minute time`);
  const w = p.weeks || [];
  check(w.length === 4 && w.every((x, j) => x.week === j + 1), `${id}: 4 weeks`);
  if (w.length === 4) {
    check(w[0].topics && w[0].topics.length >= 3 && w[0].topics.length <= 5 && w[0].topics.every((t) => t.topic && t.resource), `${id}: week 1 has 3 to 5 topics with a resource type`);
    check(w[0].topics.every((t) => /^(Official docs|Free course|YouTube tutorial)/.test(t.resource)), `${id}: week 1 resources are generic types`);
    check(w[1].exercises && w[1].exercises.length === 2, `${id}: week 2 has 2 exercises`);
    check(w[2].steps && w[2].steps.length >= 3 && w[2].done && w[2].done.length >= 2, `${id}: week 3 has steps and a done checklist`);
    check(w[3].publish && w[3].where && w[3].message && w[3].message.length === 3, `${id}: week 4 has publish, where and a 3 line message`);
  }
  // No URLs and no money figures in gated copy
  const text = JSON.stringify(p);
  check(!/https?:\/\//.test(text), `${id}: no URLs`);
  check(!/(₹|\$|€|£|\brs\.?\s?\d|\binr\b|\d+\s?(k|lakh|lakhs)\b|per month|\/month)/i.test(text), `${id}: no income numbers`);
});
check(data && data.plan && data.plan.steps.length === 4, "30 day plan has 4 steps");
check(data && data.plan && data.plan.closing === "You do not need to learn everything. Focus on one skill, build proof and start.", "30 day plan closing line");
check(data && data.learningNote === "This is a learning plan, not a job or income guarantee.", "learning plan note");
check(data && data.next && data.next.links.every((l) => /^https:\/\//.test(l.href)), "Next step links are https");

// Gated text must not appear in the public HTML
const gatedSamples = paths.flatMap((p) => [p.learn, p.project, p.earn, p.proof, ...(p.weeks || []).flatMap((w) => (w.exercises || []).concat(w.steps || []))]);
const leaked = gatedSamples.filter((t) => t && html.includes(t));
check(leaked.length === 0, `no gated text in the public HTML (${leaked.length} leaked)`);
check(!html.includes("You are a career coach and a spreadsheet expert"), "scheduler template is not in the public HTML");

// ---------- Scheduler template ----------
const S = (data && data.scheduler) || {};
const PLACEHOLDERS = ["path", "start_date", "hours", "level", "output"];
const tpl = S.template || "";
check(PLACEHOLDERS.every((k) => tpl.includes(`{{${k}}}`)), "template has every placeholder");
const used = [...tpl.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]);
check(used.every((k) => PLACEHOLDERS.includes(k)), `template has no unknown placeholders (${used.join(",")})`);
check(tpl.startsWith("You are a career coach and a spreadsheet expert.") && tpl.endsWith("so you can adjust the plan."), "template text is complete");
check(S.note === "Paste it into your AI chat. If it cannot create files, use the CSV fallback inside the prompt.", "scheduler note");
check((S.hours || []).length === 3 && (S.levels || []).length === 2 && (S.outputs || []).length === 2, "3 times, 2 levels, 2 outputs");
check((S.assistants || []).map((a) => a.id).join() === "chatgpt,claude,gemini", "ChatGPT, Claude and Gemini tabs");

// Run the page's own fill function (extracted from the HTML) over every combination
const fillSrc = (html.match(/function fillTemplate\(tpl, values\) \{[\s\S]*?\n {8}\}/) || [])[0];
check(fillSrc, "fillTemplate found in the page");
if (fillSrc && paths.length) {
  const fill = vm.runInNewContext(`(${fillSrc})`);
  let combos = 0, bad = 0;
  for (const p of paths) for (const h of S.hours) for (const l of S.levels) for (const o of S.outputs) {
    const out = fill(tpl, { path: p.title, start_date: "Thursday, 3 December 2026 (2026-12-03)", hours: h.text, level: l.text, output: o.text });
    combos++;
    if (/\{\{|\}\}/.test(out) || !out.includes(`"${p.title}"`) || !out.includes(`- Time per day: ${h.text}`) || !out.includes(`- Level: ${l.text}`) || !out.includes(`- Output: ${o.text}`)) bad++;
  }
  check(combos === 120 && bad === 0, `all ${combos} combinations fill cleanly (${bad} bad)`);
  check(!/\{\{/.test(fill(tpl, {})), "missing values never leave a {{placeholder}}");
}

// ---------- GA: no personal data ----------
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
const trackCalls = [...scripts.matchAll(/track\("([a-z_]+)"(?:, (\{[^}]*\}))?\)/g)];
const names = trackCalls.map((m) => m[1]);
for (const e of ["roadmap_page_view", "roadmap_form_start", "roadmap_form_submit", "roadmap_unlock", "roadmap_path_open", "roadmap_prompt_copy"]) {
  check(names.includes(e), `GA event ${e}`);
}
const PERSONAL = /\b(name|email|phone|mobile|ip|address|value|answers?|start_date|level|date)\s*:/i;
check(trackCalls.every((m) => !m[2] || !PERSONAL.test(m[2])), "GA event params carry no personal data or form answers");
check(/track\("roadmap_path_open", \{ path_number: p\.num \}\)/.test(scripts), "roadmap_path_open sends only the path number");
check(/track\("roadmap_prompt_copy", \{ path_number: \+pathSel\.value, output_type: outSel\.value \}\)/.test(scripts), "roadmap_prompt_copy sends only path number and output type");
check(!/fetch\((?!DATA_URL)/.test(scripts), "the page fetches nothing except the data file");
check(/formName: "ai_career_roadmap_gate"/.test(scripts) && /source: "ai_career_roadmap_page"/.test(scripts), "OyeNinoForm formName and source");
check(/<script src="\/form-utils\.js"><\/script>/.test(html), "form-utils.js loaded");
check(/data-sitekey="0x4AAAAAACgSvRvZpT5d_Ab5"/.test(html), "Turnstile site key");

// ---------- No em dashes ----------
for (const f of [PAGE, DATA, "scripts/check-ai-career-roadmap.js"]) check(!read(f).includes(String.fromCharCode(0x2014)), `no em dashes in ${f}`);

// ---------- Nav link on every page that has the site nav ----------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name.startsWith(".") || ["node_modules", "example", "docs", "scripts", "content"].includes(d.name)) return [];
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : d.name.endsWith(".html") ? [p] : [];
  });
}
// Same rule as check-starter-pack.js: index.html, plus every page whose .nav-links block links to /prompts.html
const navPages = walk(ROOT).filter((f) => {
  const src = fs.readFileSync(f, "utf8");
  if (path.relative(ROOT, f) === "index.html") return true;
  const nav = src.match(/class="nav-links"[\s\S]*?<\/(div|ul)>/);
  return nav && nav[0].includes('href="/prompts.html"');
});
const missing = navPages.filter((f) => {
  const src = fs.readFileSync(f, "utf8");
  if (path.relative(ROOT, f) === "index.html") return !src.includes('href="/ai-career-roadmap.html"');
  return !src.match(/class="nav-links"[\s\S]*?<\/(div|ul)>/)[0].includes('href="/ai-career-roadmap.html"');
}).map((f) => path.relative(ROOT, f));
check(navPages.length >= 25, `found the site nav on ${navPages.length} pages`);
check(missing.length === 0, `nav link on every page (missing: ${missing.join(", ")})`);
check(/<a href="\/ai-career-roadmap\.html" aria-current="page">AI Career Roadmap<\/a>/.test(html), "nav marks this page as current");
check(read("prompts.html").includes('<a href="/ai-career-roadmap.html" class="prompt-card">'), "prompts.html card");
check((read("index.html").match(/href="\/ai-career-roadmap\.html"/g) || []).length >= 2, "index.html dropdown and mobile links");

// ---------- robots, sitemap, llms ----------
const robots = read("robots.txt");
const groups = robots.split(/\n(?=User-agent:)/);
for (const ua of ["*", "Googlebot", "Bingbot"]) {
  const g = groups.find((x) => x.startsWith(`User-agent: ${ua}\n`)) || "";
  check(g.includes("Disallow: /ai-career-roadmap-data.json"), `robots: data JSON disallowed for ${ua}`);
  check(!/Disallow: \/ai-career-roadmap\.html/.test(g) && !/Disallow: \/\s*$/m.test(g), `robots: page allowed for ${ua}`);
}
check(read("sitemap.xml").includes(`<loc>${URL}</loc>`), "sitemap entry");
check(read("llms.txt").includes(URL), "llms.txt entry");

// ---------- Summary ----------
console.log(`${passed} checks passed, ${failures.length} failed`);
failures.forEach((f) => console.log("FAIL " + f));
process.exit(failures.length ? 1 : 0);
