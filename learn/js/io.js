/**
 * io.js — Import/export for The 1-Hour Club
 *
 * JSON backup/restore and CSV progress export.
 * All file operations are client-side via Blob downloads.
 */

import { loadGoals, save, validate, SCHEMA_VERSION } from "./storage.js";

// ===========================
// JSON EXPORT
// ===========================

/**
 * Export all learning data as a downloadable JSON file.
 */
export function exportJSON() {
  var goals = loadGoals();
  var payload = {
    _format: "1hour-club-backup",
    _version: SCHEMA_VERSION,
    _exportedAt: new Date().toISOString(),
    data: goals
  };
  _download(JSON.stringify(payload, null, 2), "1-hour-club-backup.json", "application/json");
}

// ===========================
// JSON IMPORT
// ===========================

/**
 * Import learning data from a JSON file.
 * Validates the structure before applying.
 *
 * @param {File} file - File object from input[type=file]
 * @returns {Promise<{ ok: boolean, reason?: string, preview?: Object }>}
 */
export function importJSON(file) {
  return new Promise(function (resolve) {
    if (!file) return resolve({ ok: false, reason: "No file selected" });
    if (file.size > 1024 * 1024) return resolve({ ok: false, reason: "File too large (max 1MB)" });

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
      } catch (e) {
        return resolve({ ok: false, reason: "Invalid JSON file" });
      }

      // Validate structure
      if (!parsed || typeof parsed !== "object") {
        return resolve({ ok: false, reason: "Invalid backup format" });
      }

      var data = parsed.data || parsed;
      if (!validate("goals", data)) {
        return resolve({ ok: false, reason: "Backup data failed validation. The file may be corrupted or from an incompatible version." });
      }

      // Apply
      var result = save("goals", data);
      if (!result.ok) {
        return resolve({ ok: false, reason: "Failed to save: " + result.reason });
      }

      resolve({ ok: true, preview: data });
    };
    reader.onerror = function () {
      resolve({ ok: false, reason: "Failed to read file" });
    };
    reader.readAsText(file);
  });
}

// ===========================
// CSV EXPORT
// ===========================

/**
 * Export progress for the active goal as a CSV file.
 */
export function exportCSV() {
  var goals = loadGoals();
  if (!goals.activeGoalId) return;
  var goal = goals.goals[goals.activeGoalId];
  if (!goal) return;

  var rows = [["Day", "Date", "Stage", "Completed", "Duration (min)", "Focus Rating", "Technique", "Notes"]];

  var dayNums = Object.keys(goal.progress).map(Number).sort(function (a, b) { return a - b; });
  dayNums.forEach(function (d) {
    var s = goal.progress[String(d)];
    rows.push([
      d,
      s.date || "",
      s.stage || "",
      s.completed ? "Yes" : "No",
      s.timeSpent ? Math.round(s.timeSpent / 60) : 0,
      s.focusRating || "",
      "",
      csvEsc(s.notes || "")
    ]);
  });

  var csv = rows.map(function (r) { return r.join(","); }).join("\n");
  _download(csv, "1-hour-club-progress.csv", "text/csv");
}

function csvEsc(str) {
  if (!str) return "";
  str = String(str);
  if (str.indexOf(",") !== -1 || str.indexOf('"') !== -1 || str.indexOf("\n") !== -1) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

// ===========================
// FILE DOWNLOAD HELPER
// ===========================

function _download(content, filename, mime) {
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
