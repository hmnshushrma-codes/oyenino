/**
 * app.js — Main controller for The 1-Hour Club
 *
 * Wires together: storage, goals, onboarding, daily view, session,
 * reflection, missed-day recovery, downloads, and challenge completion.
 *
 * Educational content in the HTML does not depend on this module.
 */

import {
  init as initStorage, loadActiveSession, saveActiveSession,
  clearActiveSession, todayLocal, nowISO
} from "./storage.js";

import {
  createGoal, getActiveGoal, getCurrentDay, completedCount,
  totalTimeSpent, currentStreak, daysSinceLastSession,
  stageForDay, suggestedMinutes, recordSession, updateSession,
  editGoal, completeChallenge, isChallengeComplete
} from "./goals.js";

import { generateRoutine, ACTIVITIES, TECHNIQUES } from "./routine.js";
import * as analytics from "./analytics.js";
import { downloadICS } from "./calendar.js";
import { exportJSON, importJSON, exportCSV } from "./io.js";
import { downloadTracker, downloadPlanner, downloadReflectionTemplate, downloadMilestoneCard } from "./resources.js";

// ===========================
// 30-DAY GUIDANCE (duplicated from routine.js for quick access)
// ===========================

function guidanceForDay(day) {
  var idx = Math.min(day, 30) - 1;
  return ACTIVITIES[idx] || ACTIVITIES[29];
}

function techniqueForDay(day) {
  var idx = Math.min(day, 30) - 1;
  return TECHNIQUES[idx] || "Self-directed learning";
}

// ===========================
// DOM HELPERS
// ===========================

function $(id) { return document.getElementById(id); }
function show(id) { var el = $(id); if (el) el.classList.remove("hidden"); }
function hide(id) { var el = $(id); if (el) el.classList.add("hidden"); }
function text(id, t) { var el = $(id); if (el) el.textContent = t; }

function formatTime(seconds) {
  var h = Math.floor(seconds / 3600);
  var m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return h + "h " + m + "m";
  return m + "m";
}

function formatTimer(seconds) {
  var m = Math.floor(Math.abs(seconds) / 60);
  var s = Math.abs(seconds) % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

// ===========================
// VIEWS
// ===========================

var VIEWS = ["onboarding", "dashboard", "sessionMode"];

function showView(id) {
  VIEWS.forEach(function (v) { hide(v); });
  show(id);
  // Show downloads when user has a goal
  var goal = getActiveGoal();
  if (goal) show("downloadsSection"); else hide("downloadsSection");
  var el = $(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ===========================
// INIT
// ===========================

var _timerInterval = null;
var _sessionState = null;

function init() {
  var storageState = initStorage();
  if (storageState.inAppBrowser) show("iabWarning");

  var goal = getActiveGoal();

  if (goal) {
    var activeSession = loadActiveSession();
    if (activeSession) {
      _sessionState = activeSession;
      showView("sessionMode");
      renderSessionView(goal);
      resumeTimerFromState();
    } else if (isChallengeComplete(goal)) {
      showView("sessionMode");
      renderCompletionView(goal);
    } else {
      showView("dashboard");
      renderDailyView(goal);
    }
  }

  wireOnboarding();
  wireDailyView();
  wireSessionView();
  wireDownloads();

  analytics.pageView();
}

// ===========================
// ONBOARDING
// ===========================

function wireOnboarding() {
  var startBtn = $("startChallengeBtn");
  if (startBtn) {
    startBtn.addEventListener("click", function () {
      showView("onboarding");
      var inp = $("ob-subject");
      if (inp) inp.focus();
      analytics.onboardingStart();
    });
  }

  var form = $("onboardForm");
  if (!form) return;

  var subjectInput = $("ob-subject");
  var btn = $("onboardBtn");
  if (subjectInput && btn) {
    subjectInput.addEventListener("input", function () {
      btn.disabled = !subjectInput.value.trim();
    });
    btn.disabled = true;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var subject = ($("ob-subject") || {}).value;
    if (!subject || !subject.trim()) return;
    var minutes = parseInt(($("ob-minutes") || {}).value, 10) || 15;
    var studyTime = ($("ob-time") || {}).value || "flexible";

    var result = createGoal({ subject: subject.trim(), minutesPerDay: minutes, studyTime: studyTime });
    if (result.ok) {
      analytics.onboardingComplete(minutes <= 15 ? "5-15" : minutes <= 30 ? "16-30" : "31-60", studyTime);
      showView("dashboard");
      renderDailyView(result.goal);
    }
  });
}

// ===========================
// DAILY VIEW
// ===========================

function renderDailyView(goal) {
  if (!goal) return;
  var day = getCurrentDay(goal);
  var stage = stageForDay(day);
  var done = completedCount(goal);
  var total = totalTimeSpent(goal);
  var streak = currentStreak(goal);
  var missed = daysSinceLastSession(goal);
  var mins = suggestedMinutes(goal, day);

  text("todayStageTag", "Stage " + stage.stage + ": " + stage.label);
  text("todayDayTag", "Day " + day + " of 30");
  text("todayTitle", guidanceForDay(day));
  text("todayGuidance", "");
  text("todayMinutes", mins);
  text("todayTechName", techniqueForDay(day));

  var pct = Math.round((done / 30) * 100);
  var fill = $("progressFill");
  if (fill) fill.style.width = pct + "%";
  text("progressText", done + " of 30 days");
  text("progressPct", pct + "%");

  text("statStreak", streak);
  text("statTime", formatTime(total));
  text("statDone", done);

  // Recovery banner
  if (missed >= 2 && done > 0) {
    show("recoveryBanner");
    var msg = "";
    if (missed <= 3) msg = "You missed " + missed + " days. No worries — just pick up where you left off.";
    else if (missed <= 7) msg = "It's been " + missed + " days. Your progress is safe. Try a shorter session today if that helps.";
    else msg = "It's been " + missed + " days since your last session. Everything is still here. Continue or repeat your current stage — whatever feels right.";
    text("recoveryMsg", msg);
  } else {
    hide("recoveryBanner");
  }

  // Edit panel
  var editSubject = $("edit-subject");
  var editMinutes = $("edit-minutes");
  var editTime = $("edit-time");
  if (editSubject) editSubject.value = goal.onboarding.subject;
  if (editMinutes) editMinutes.value = String(goal.onboarding.minutesPerDay);
  if (editTime) editTime.value = goal.onboarding.studyTime || "flexible";

  // Challenge already complete?
  if (day > 30 && isChallengeComplete(goal)) {
    showView("sessionMode");
    renderCompletionView(goal);
  }
}

function wireDailyView() {
  var settingsToggle = $("settingsToggle");
  if (settingsToggle) {
    settingsToggle.addEventListener("click", function () {
      var panel = $("editPanel");
      if (!panel) return;
      var open = panel.classList.contains("visible");
      panel.classList.toggle("visible", !open);
      settingsToggle.setAttribute("aria-expanded", !open ? "true" : "false");
    });
    settingsToggle.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); settingsToggle.click(); }
    });
  }

  var editSave = $("editSave");
  if (editSave) {
    editSave.addEventListener("click", function () {
      var subject = ($("edit-subject") || {}).value;
      var minutes = parseInt(($("edit-minutes") || {}).value, 10);
      var studyTime = ($("edit-time") || {}).value;
      if (subject && subject.trim()) {
        editGoal({ subject: subject.trim(), minutesPerDay: minutes, studyTime: studyTime });
        var goal = getActiveGoal();
        if (goal) renderDailyView(goal);
        var panel = $("editPanel");
        if (panel) panel.classList.remove("visible");
        analytics.routineEdit();
      }
    });
  }

  var startSession = $("startSessionBtn");
  if (startSession) {
    startSession.addEventListener("click", function () {
      var goal = getActiveGoal();
      if (goal) startNewSession(goal);
    });
  }

  var recoveryContinue = $("recoveryContinue");
  if (recoveryContinue) {
    recoveryContinue.addEventListener("click", function () {
      hide("recoveryBanner");
      analytics.recovery("continue");
    });
  }
}

// ===========================
// SESSION
// ===========================

function startNewSession(goal) {
  var day = getCurrentDay(goal);
  var stage = stageForDay(day);
  var mins = suggestedMinutes(goal, day);

  _sessionState = {
    goalId: goal.id,
    day: day,
    stage: stage.stage,
    startedAt: nowISO(),
    elapsed: 0,
    paused: false,
    timedMode: true,
    targetMinutes: mins,
    notes: ""
  };

  saveActiveSession(_sessionState);
  showView("sessionMode");
  renderSessionView(goal);
  analytics.sessionStart(day, stage.stage);
}

function renderSessionView(goal) {
  if (!_sessionState) return;
  var day = _sessionState.day;
  var stage = stageForDay(day);

  text("sessionDayLabel", "Day " + day + " of 30 \u00B7 Stage " + stage.stage);
  text("sessionObjective", guidanceForDay(day));

  updateTimerDisplay();
  show("btnStart"); hide("btnPause"); hide("btnResume");
  show("btnFinish");
  hide("reflectionCard");
  hide("completeCard");
  show("sessionCard");

  var toggle = $("untimedToggle");
  if (toggle) {
    toggle.checked = !_sessionState.timedMode;
  }

  var notes = $("sessionNotes");
  if (notes) notes.value = _sessionState.notes || "";
}

function updateTimerDisplay() {
  var display = $("timerDisplay");
  var label = $("timerLabel");
  if (!display || !_sessionState) return;

  if (!_sessionState.timedMode) {
    display.textContent = formatTime(_sessionState.elapsed);
    if (label) label.textContent = "Time spent";
    display.className = "timer-display";
    return;
  }

  var target = _sessionState.targetMinutes * 60;
  var remaining = Math.max(0, target - _sessionState.elapsed);
  display.textContent = formatTimer(remaining);
  if (label) label.textContent = remaining > 0 ? "Time remaining" : "Session complete!";
  display.className = "timer-display" + (_sessionState.paused ? " paused" : "") + (remaining === 0 ? " finished" : "");
}

function startTimer() {
  stopTimer();
  var lastTick = Date.now();
  _timerInterval = setInterval(function () {
    if (!_sessionState || _sessionState.paused) return;
    var now = Date.now();
    _sessionState.elapsed += Math.round((now - lastTick) / 1000);
    lastTick = now;
    updateTimerDisplay();
    if (_sessionState.elapsed % 10 === 0) saveActiveSession(_sessionState);
  }, 1000);
}

function stopTimer() {
  if (_timerInterval) { clearInterval(_timerInterval); _timerInterval = null; }
}

function resumeTimerFromState() {
  if (!_sessionState) return;
  if (!_sessionState.paused) {
    var started = new Date(_sessionState.startedAt).getTime();
    if (started > 0) {
      var totalElapsed = Math.round((Date.now() - started) / 1000);
      if (totalElapsed - _sessionState.elapsed < 7200) {
        _sessionState.elapsed = totalElapsed;
      }
    }
    startTimer();
    show("btnPause"); hide("btnStart"); hide("btnResume");
  } else {
    show("btnResume"); hide("btnStart"); hide("btnPause");
  }
  updateTimerDisplay();
}

function wireSessionView() {
  var btnStart = $("btnStart");
  if (btnStart) btnStart.addEventListener("click", function () {
    if (!_sessionState) return;
    _sessionState.paused = false;
    _sessionState.startedAt = nowISO();
    saveActiveSession(_sessionState);
    startTimer();
    hide("btnStart"); show("btnPause"); hide("btnResume");
  });

  var btnPause = $("btnPause");
  if (btnPause) btnPause.addEventListener("click", function () {
    if (!_sessionState) return;
    _sessionState.paused = true;
    saveActiveSession(_sessionState);
    stopTimer();
    hide("btnPause"); show("btnResume");
    updateTimerDisplay();
  });

  var btnResume = $("btnResume");
  if (btnResume) btnResume.addEventListener("click", function () {
    if (!_sessionState) return;
    _sessionState.paused = false;
    saveActiveSession(_sessionState);
    startTimer();
    show("btnPause"); hide("btnResume");
  });

  var btnFinish = $("btnFinish");
  if (btnFinish) btnFinish.addEventListener("click", finishSession);

  // Untimed toggle
  var untimedToggle = $("untimedToggle");
  if (untimedToggle) {
    untimedToggle.addEventListener("change", function () {
      if (!_sessionState) return;
      _sessionState.timedMode = !untimedToggle.checked;
      saveActiveSession(_sessionState);
      updateTimerDisplay();
      if (!_sessionState.timedMode) analytics.sessionUntimed(_sessionState.day);
    });
  }

  // Notes auto-save
  var notesEl = $("sessionNotes");
  if (notesEl) {
    notesEl.addEventListener("input", function () {
      if (_sessionState) _sessionState.notes = notesEl.value;
    });
  }

  // Focus rating
  document.querySelectorAll("#focusRating .focus-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#focusRating .focus-btn").forEach(function (b) { b.classList.remove("selected"); });
      btn.classList.add("selected");
    });
  });

  var saveRef = $("btnSaveReflection");
  if (saveRef) saveRef.addEventListener("click", saveReflection);
  var skipRef = $("btnSkipReflection");
  if (skipRef) skipRef.addEventListener("click", afterReflection);

  var newChallenge = $("btnNewChallenge");
  if (newChallenge) newChallenge.addEventListener("click", function () {
    completeChallenge();
    showView("onboarding");
    analytics.goalCreate();
  });

  var cont30 = $("btnContinue30");
  if (cont30) cont30.addEventListener("click", function () {
    var goal = getActiveGoal();
    if (goal) { showView("dashboard"); renderDailyView(goal); }
  });
}

function finishSession() {
  if (!_sessionState) return;
  stopTimer();

  var notesEl = $("sessionNotes");
  if (notesEl && _sessionState) _sessionState.notes = notesEl.value;

  recordSession({
    date: todayLocal(),
    day: _sessionState.day,
    stage: _sessionState.stage,
    completed: true,
    completedAt: nowISO(),
    timeSpent: _sessionState.elapsed,
    timedMode: _sessionState.timedMode,
    notes: (_sessionState.notes || "").substring(0, 5000)
  });

  clearActiveSession();
  analytics.sessionComplete(_sessionState.day, _sessionState.stage, _sessionState.elapsed);

  hide("sessionCard");
  show("reflectionCard");
}

function saveReflection() {
  if (!_sessionState) { afterReflection(); return; }

  var focusSelected = document.querySelector("#focusRating .focus-btn.selected");
  var focusRating = focusSelected ? parseInt(focusSelected.getAttribute("data-val"), 10) : null;
  var learned = ($("refLearned") || {}).value || "";
  var difficult = ($("refDifficult") || {}).value || "";

  var updates = {};
  if (focusRating) updates.focusRating = focusRating;
  if (learned.trim() || difficult.trim()) {
    updates.reflection = {};
    if (learned.trim()) updates.reflection.learned = learned.trim().substring(0, 5000);
    if (difficult.trim()) updates.reflection.difficult = difficult.trim().substring(0, 5000);
  }

  if (Object.keys(updates).length > 0) updateSession(_sessionState.day, updates);
  afterReflection();
}

function afterReflection() {
  document.querySelectorAll("#focusRating .focus-btn").forEach(function (b) { b.classList.remove("selected"); });
  var refL = $("refLearned"); if (refL) refL.value = "";
  var refD = $("refDifficult"); if (refD) refD.value = "";

  var goal = getActiveGoal();
  if (goal && isChallengeComplete(goal)) {
    hide("reflectionCard");
    renderCompletionView(goal);
    analytics.challengeComplete(completedCount(goal));
  } else {
    _sessionState = null;
    showView("dashboard");
    if (goal) renderDailyView(goal);
  }
}

function renderCompletionView(goal) {
  hide("sessionCard");
  hide("reflectionCard");
  show("completeCard");
  text("completeDays", completedCount(goal));
  text("completeTime", formatTime(totalTimeSpent(goal)));
}

// ===========================
// DOWNLOADS
// ===========================

function wireDownloads() {
  _wire("dlTracker", function () { downloadTracker(); analytics.resourceDownload("tracker"); });
  _wire("dlPlanner", function () { downloadPlanner(); analytics.resourceDownload("planner"); });
  _wire("dlReflection", function () { downloadReflectionTemplate(); analytics.resourceDownload("reflection"); });
  _wire("dlMilestone", function () { downloadMilestoneCard(); analytics.milestoneShare(); });
  _wire("dlCalendar", function () {
    var goal = getActiveGoal();
    if (goal) { downloadICS(goal.onboarding); analytics.calendarExport(); }
  });
  _wire("dlCSV", function () { exportCSV(); analytics.progressExport("csv"); });
  _wire("dlBackup", function () { exportJSON(); analytics.progressExport("json"); });

  var importFile = $("importFile");
  if (importFile) {
    importFile.addEventListener("change", function () {
      var file = importFile.files[0];
      if (!file) return;
      var status = $("importStatus");
      importJSON(file).then(function (result) {
        if (status) {
          status.textContent = result.ok ? "Backup restored successfully." : result.reason;
          status.className = "import-status " + (result.ok ? "ok" : "err");
        }
        if (result.ok) {
          analytics.progressImport();
          var goal = getActiveGoal();
          if (goal) { showView("dashboard"); renderDailyView(goal); }
        }
        importFile.value = "";
      });
    });
  }
}

function _wire(id, fn) {
  var el = $(id);
  if (el) el.addEventListener("click", fn);
}

// ===========================
// BOOTSTRAP
// ===========================

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
