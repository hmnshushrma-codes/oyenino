/**
 * calendar.js — ICS calendar export for The 1-Hour Club
 *
 * Generates a downloadable .ics file from a learning routine.
 * Pure client-side, no library dependencies.
 */

import { generateRoutine } from "./routine.js";
import { getTimezone } from "./storage.js";

/**
 * Generate and download an ICS calendar file.
 *
 * @param {Object} onboarding - { subject, minutesPerDay, studyTime, startDate }
 * @param {Object} options - { reminder: boolean }
 */
export function downloadICS(onboarding, options) {
  var routine = generateRoutine(onboarding);
  var tz = getTimezone();
  var opts = options || {};
  var reminder = opts.reminder !== false; // default true

  var lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Oye Nino//The 1-Hour Club//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:1-Hour Club: " + esc(onboarding.subject),
    "X-WR-TIMEZONE:" + tz
  ];

  var hour = studyTimeToHour(onboarding.studyTime);

  routine.forEach(function (day) {
    var dtStart = day.date.replace(/-/g, "") + "T" + pad(hour) + "0000";
    var dtEnd = day.date.replace(/-/g, "") + "T" + pad(hour) + pad(day.minutes) + "00";
    var uid = "learn-day" + day.day + "-" + day.date + "@oyenino.com";

    lines.push("BEGIN:VEVENT");
    lines.push("UID:" + uid);
    lines.push("DTSTART;TZID=" + tz + ":" + dtStart);
    lines.push("DTEND;TZID=" + tz + ":" + dtEnd);
    lines.push("SUMMARY:" + esc("Day " + day.day + ": " + onboarding.subject));
    lines.push("DESCRIPTION:" + esc(day.activity + "\\nTechnique: " + day.technique + "\\nStage " + day.stage + ": " + day.stageLabel));
    lines.push("STATUS:CONFIRMED");

    if (reminder) {
      lines.push("BEGIN:VALARM");
      lines.push("TRIGGER:-PT10M");
      lines.push("ACTION:DISPLAY");
      lines.push("DESCRIPTION:Learning session in 10 minutes");
      lines.push("END:VALARM");
    }

    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");

  var content = lines.join("\r\n");
  download(content, "1-hour-club-" + slug(onboarding.subject) + ".ics", "text/calendar");
}

function studyTimeToHour(studyTime) {
  switch (studyTime) {
    case "morning": return 7;
    case "lunch": return 12;
    case "after_work": return 17;
    case "evening": return 20;
    default: return 9; // flexible
  }
}

function esc(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function pad(n) { return String(n).padStart(2, "0"); }
function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").substring(0, 30); }

function download(content, filename, mime) {
  var blob = new Blob([content], { type: mime });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
