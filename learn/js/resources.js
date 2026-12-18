/**
 * resources.js — Downloadable resources for The 1-Hour Club
 *
 * Generates printable HTML pages and a shareable milestone card.
 * All resources are generated client-side — no placeholders.
 */

import { getActiveGoal, completedCount, totalTimeSpent, currentStreak, stageForDay } from "./goals.js";
import { generateRoutine, ACTIVITIES } from "./routine.js";

// ===========================
// PRINTABLE 30-DAY TRACKER
// ===========================

export function downloadTracker() {
  var goal = getActiveGoal();
  var subject = goal ? goal.subject : "My Learning Challenge";
  var progress = goal ? goal.progress : {};

  var rows = "";
  for (var d = 1; d <= 30; d++) {
    var s = progress[String(d)];
    var stage = stageForDay(d);
    var status = s && s.completed ? "&#10003;" : "";
    var mins = s && s.timeSpent ? Math.round(s.timeSpent / 60) + " min" : "";
    rows += "<tr><td>" + d + "</td><td>Stage " + stage.stage + "</td><td>" + _esc(ACTIVITIES[d - 1]) + "</td><td>" + status + "</td><td>" + mins + "</td><td></td></tr>\n";
  }

  var html = _printPage("30-Day Learning Tracker: " + _esc(subject),
    "<p>Subject: <strong>" + _esc(subject) + "</strong></p>" +
    "<table><thead><tr><th>Day</th><th>Stage</th><th>Activity</th><th>Done</th><th>Time</th><th>Notes</th></tr></thead><tbody>" + rows + "</tbody></table>"
  );
  _downloadHTML(html, "30-day-tracker.html");
}

// ===========================
// WEEKLY PLANNER
// ===========================

export function downloadPlanner() {
  var goal = getActiveGoal();
  var subject = goal ? goal.subject : "My Learning Challenge";
  var onboarding = goal ? goal.onboarding : { subject: subject, minutesPerDay: 15, studyTime: "flexible", startDate: new Date().toISOString().split("T")[0] };
  var routine = generateRoutine(onboarding);

  var html = "";
  for (var w = 0; w < 4; w++) {
    var weekNum = w + 1;
    var start = w * 7;
    var end = weekNum === 4 ? 30 : weekNum * 7;
    html += "<h2>Week " + weekNum + "</h2><table><thead><tr><th>Day</th><th>Date</th><th>Duration</th><th>Activity</th><th>Technique</th><th>Done</th></tr></thead><tbody>";
    for (var i = start; i < end; i++) {
      var day = routine[i];
      html += "<tr><td>" + day.day + "</td><td>" + day.date + "</td><td>" + day.minutes + " min</td><td>" + _esc(day.activity) + "</td><td>" + _esc(day.technique) + "</td><td></td></tr>";
    }
    html += "</tbody></table>";
  }

  _downloadHTML(_printPage("Weekly Learning Planner: " + _esc(subject), html), "weekly-planner.html");
}

// ===========================
// DAILY REFLECTION TEMPLATE
// ===========================

export function downloadReflectionTemplate() {
  var rows = "";
  for (var d = 1; d <= 30; d++) {
    rows += "<tr><td>" + d + "</td><td></td><td></td><td></td><td>/5</td></tr>\n";
  }

  var html = _printPage("Daily Reflection Journal",
    "<p>After each session, take 2 minutes to reflect.</p>" +
    "<table><thead><tr><th>Day</th><th>What I learned</th><th>What was difficult</th><th>What I'll do next</th><th>Focus</th></tr></thead><tbody>" + rows + "</tbody></table>"
  );
  _downloadHTML(html, "reflection-template.html");
}

// ===========================
// SHAREABLE MILESTONE CARD
// ===========================

/**
 * Generate a milestone card as a PNG image.
 * Uses canvas — returns a Promise that resolves when download triggers.
 */
export function downloadMilestoneCard() {
  var goal = getActiveGoal();
  var done = completedCount(goal);
  var total = totalTimeSpent(goal);
  var streak = currentStreak(goal);
  var subject = goal ? goal.subject : "Learning";
  var totalMins = Math.round(total / 60);

  var canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  var ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, 1080, 1080);

  // Accent line
  var grad = ctx.createLinearGradient(80, 0, 600, 0);
  grad.addColorStop(0, "#00F0A0");
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.fillRect(80, 160, 920, 3);

  // Title
  ctx.fillStyle = "#eeeae4";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText("The 1-Hour Club", 80, 240);

  // Subject
  ctx.fillStyle = "#00F0A0";
  ctx.font = "36px system-ui, sans-serif";
  ctx.fillText(subject.length > 30 ? subject.substring(0, 30) + "..." : subject, 80, 310);

  // Stats
  ctx.fillStyle = "#eeeae4";
  ctx.font = "bold 120px system-ui, sans-serif";
  ctx.fillText(String(done), 80, 520);
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillStyle = "#706c66";
  ctx.fillText("days completed", 80, 570);

  ctx.fillStyle = "#eeeae4";
  ctx.font = "bold 72px system-ui, sans-serif";
  ctx.fillText(totalMins + " min", 80, 700);
  ctx.font = "28px system-ui, sans-serif";
  ctx.fillStyle = "#706c66";
  ctx.fillText("total learning time", 80, 740);

  ctx.fillStyle = "#eeeae4";
  ctx.font = "bold 72px system-ui, sans-serif";
  ctx.fillText(String(streak), 600, 700);
  ctx.font = "28px system-ui, sans-serif";
  ctx.fillStyle = "#706c66";
  ctx.fillText("day streak", 600, 740);

  // Footer
  ctx.fillStyle = "#706c66";
  ctx.font = "24px system-ui, sans-serif";
  ctx.fillText("oyenino.com/learn", 80, 980);
  ctx.fillText("@oye.nino", 80, 1020);

  canvas.toBlob(function (blob) {
    if (!blob) return;
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "1-hour-club-milestone.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, "image/png");
}

// ===========================
// HELPERS
// ===========================

function _esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function _printPage(title, body) {
  return '<!doctype html><html lang="en"><head><meta charset="UTF-8"><title>' + _esc(title) + '</title>' +
    '<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:system-ui,sans-serif;padding:2rem;max-width:900px;margin:0 auto;color:#222;font-size:14px;line-height:1.6}' +
    'h1{font-size:1.5rem;margin-bottom:.5rem}h2{font-size:1.1rem;margin:1.5rem 0 .5rem;border-bottom:1px solid #ddd;padding-bottom:.25rem}' +
    'p{margin-bottom:1rem}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:1.5rem;font-size:13px}' +
    'th,td{border:1px solid #ccc;padding:.4rem .6rem;text-align:left;vertical-align:top}' +
    'th{background:#f5f5f5;font-weight:600}' +
    'td:last-child{min-width:120px}' +
    '@media print{body{padding:1rem}}</style></head><body>' +
    '<h1>' + _esc(title) + '</h1>' + body +
    '<p style="margin-top:2rem;font-size:12px;color:#999;">Generated by The 1-Hour Club &middot; oyenino.com/learn</p></body></html>';
}

function _downloadHTML(html, filename) {
  var blob = new Blob([html], { type: "text/html" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
