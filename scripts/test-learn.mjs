#!/usr/bin/env node
/**
 * test-learn.mjs — Unit tests for The 1-Hour Club modules
 * Run: node scripts/test-learn.mjs
 * Exits with code 1 if any test fails.
 */

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// ===========================
// MOCK localStorage + navigator
// ===========================

class MockStorage {
  constructor() { this._data = {}; this._quotaLimit = Infinity; }
  get length() { return Object.keys(this._data).length; }
  key(i) { return Object.keys(this._data)[i] || null; }
  getItem(k) { return this._data.hasOwnProperty(k) ? this._data[k] : null; }
  setItem(k, v) {
    if (JSON.stringify(this._data).length + String(v).length > this._quotaLimit) {
      const e = new Error("QuotaExceededError"); e.name = "QuotaExceededError"; e.code = 22; throw e;
    }
    this._data[k] = String(v);
  }
  removeItem(k) { delete this._data[k]; }
  clear() { this._data = {}; }
  _setQuotaLimit(n) { this._quotaLimit = n; }
}

globalThis.localStorage = new MockStorage();
function setUA(ua) {
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: ua }, writable: true, configurable: true });
}
setUA("Mozilla/5.0 (Test)");
globalThis.Intl = globalThis.Intl || {};

// ===========================
// TEST FRAMEWORK
// ===========================

let _passed = 0, _failed = 0;
const _failures = [];

function assert(ok, msg) { if (ok) _passed++; else { _failed++; _failures.push(msg); console.error("  FAIL: " + msg); } }
function assertEqual(a, b, msg) { const aj = JSON.stringify(a), bj = JSON.stringify(b); assert(aj === bj, msg + " (got " + aj + ", expected " + bj + ")"); }
function group(name) { console.log("\n--- " + name + " ---"); }

// ===========================
// IMPORTS
// ===========================

const S = await import(join(ROOT, "learn/js/storage.js"));
const G = await import(join(ROOT, "learn/js/goals.js"));

function reset() {
  localStorage.clear();
  localStorage._setQuotaLimit(Infinity);
  S._resetAvailability();
  S.init();
}

// ===========================
// STORAGE TESTS
// ===========================

group("Date helpers");
assertEqual(S.todayLocal(new Date(2026, 11, 18)), "2026-12-18", "todayLocal");
assertEqual(S.todayLocal(new Date(2026, 0, 5)), "2026-01-05", "todayLocal pads");
assert(S.parseLocalDate("2026-12-18") instanceof Date, "parseLocalDate returns Date");
assertEqual(S.parseLocalDate("bad"), null, "parseLocalDate rejects invalid");
assertEqual(S.daysBetween("2026-12-01", "2026-12-18"), 17, "daysBetween");
assertEqual(S.daysBetween("2026-12-18", "2026-12-18"), 0, "daysBetween same day");

group("Storage availability and init");
reset();
assertEqual(S.isAvailable(), true, "isAvailable");
assertEqual(S.getSchemaVersion(), S.SCHEMA_VERSION, "version after init");

group("In-app browser detection");
setUA("Instagram 300.0"); assertEqual(S.isInAppBrowser(), true, "Instagram");
setUA("FBAN/FBIOS"); assertEqual(S.isInAppBrowser(), true, "Facebook");
setUA("Chrome/120"); assertEqual(S.isInAppBrowser(), false, "Chrome");
setUA("Mozilla/5.0 (Test)");

group("Save and load");
reset();
S.save("prefs", { timerVisible: false, soundEnabled: true });
const p = S.load("prefs");
assertEqual(p.timerVisible, false, "prefs roundtrip");
S.save("community_joined", "true");
assertEqual(S.load("community_joined"), "true", "string key roundtrip");
assertEqual(S.load("nonexistent"), null, "missing key");

group("Active session persistence");
reset();
const sess = { goalId: "g_1", day: 3, stage: 1, startedAt: "2026-12-18T10:00:00Z", elapsed: 120, paused: false, timedMode: true, targetMinutes: 15 };
S.saveActiveSession(sess);
const loaded = S.loadActiveSession();
assertEqual(loaded.goalId, "g_1", "active session roundtrip goalId");
assertEqual(loaded.elapsed, 120, "active session roundtrip elapsed");
S.clearActiveSession();
assertEqual(S.loadActiveSession(), null, "active session cleared");

group("Validation — simplified goals");
function makeGoal(id) {
  return {
    id: id || "g_1", subject: "German", status: "active",
    createdAt: "2026-12-18T10:00:00Z",
    onboarding: { subject: "German", minutesPerDay: 15, studyTime: "morning", startDate: "2026-12-18" },
    progress: {}
  };
}
function makeGoals(id) { var g = makeGoal(id || "g_1"); return { activeGoalId: g.id, goals: { [g.id]: g } }; }

assert(S.validate("goals", makeGoals()), "valid goals");
assert(S.validate("goals", { activeGoalId: null, goals: {} }), "empty goals");
assert(!S.validate("goals", { activeGoalId: "nope", goals: {} }), "dangling activeGoalId");
assert(!S.validate("goals", { activeGoalId: null }), "missing goals property");

// Bad onboarding
var badMin = makeGoals(); badMin.goals.g_1.onboarding.minutesPerDay = 0;
assert(!S.validate("goals", badMin), "minutesPerDay 0 rejected");
var badTime = makeGoals(); badTime.goals.g_1.onboarding.studyTime = "midnight";
assert(!S.validate("goals", badTime), "invalid studyTime rejected");

// Session validation
var withSess = makeGoals();
withSess.goals.g_1.progress["1"] = {
  date: "2026-12-19", day: 1, stage: 1, completed: true,
  completedAt: "2026-12-19T07:15:00Z", timeSpent: 900, timedMode: true
};
assert(S.validate("goals", withSess), "goal with valid session");

var badStage = makeGoals();
badStage.goals.g_1.progress["1"] = { date: "2026-12-19", day: 1, stage: 5, completed: false, timeSpent: 0, timedMode: true };
assert(!S.validate("goals", badStage), "stage 5 rejected");

group("Corrupt data recovery");
reset();
localStorage.setItem("learn_goals", "{broken");
assertEqual(S.load("goals"), null, "corrupt JSON returns null");
assertEqual(S.loadGoals().activeGoalId, null, "loadGoals fallback");

group("Quota handling");
reset();
localStorage._setQuotaLimit(100);
var r1 = S.save("prefs", S.defaultPrefs());
assertEqual(r1.ok, true, "small save ok");
var huge = makeGoals(); huge.goals.g_1.subject = "x".repeat(200);
var r2 = S.save("goals", huge);
assertEqual(r2.ok, false, "quota exceeded");
assertEqual(r2.reason, "quota", "reason=quota");
localStorage._setQuotaLimit(Infinity);

group("Clear");
reset();
S.save("prefs", S.defaultPrefs());
S.save("goals", makeGoals());
assertEqual(S.clear(false), false, "clear(false) rejected");
assertEqual(S.clear(true), true, "clear(true) succeeds");
assertEqual(S.load("prefs"), null, "data gone");

// ===========================
// GOALS TESTS
// ===========================

group("createGoal");
reset();
var cResult = G.createGoal({ subject: "Python", minutesPerDay: 20, studyTime: "evening" });
assertEqual(cResult.ok, true, "createGoal ok");
assert(cResult.goal.id.startsWith("g_"), "goal id prefix");
assertEqual(cResult.goal.subject, "Python", "goal subject");
assertEqual(cResult.goal.onboarding.minutesPerDay, 20, "goal minutes");
assertEqual(cResult.goal.status, "active", "goal status active");

group("getActiveGoal");
var active = G.getActiveGoal();
assert(active !== null, "active goal exists");
assertEqual(active.subject, "Python", "active goal subject");

group("getCurrentDay");
assertEqual(G.getCurrentDay(active), 1, "day 1 when no sessions");

group("stageForDay");
assertEqual(G.stageForDay(1).stage, 1, "day 1 = stage 1");
assertEqual(G.stageForDay(7).stage, 1, "day 7 = stage 1");
assertEqual(G.stageForDay(8).stage, 2, "day 8 = stage 2");
assertEqual(G.stageForDay(14).stage, 2, "day 14 = stage 2");
assertEqual(G.stageForDay(15).stage, 3, "day 15 = stage 3");
assertEqual(G.stageForDay(22).stage, 4, "day 22 = stage 4");
assertEqual(G.stageForDay(30).stage, 4, "day 30 = stage 4");
assertEqual(G.stageForDay(31).stage, 4, "day 31 = stage 4 (beyond)");

group("recordSession");
var sResult = G.recordSession({
  date: "2026-12-19", day: 1, stage: 1, completed: true,
  completedAt: "2026-12-19T07:15:00Z", timeSpent: 900, timedMode: true, notes: "Good"
});
assertEqual(sResult.ok, true, "recordSession ok");

// Day should advance
var afterRecord = G.getActiveGoal();
assertEqual(G.getCurrentDay(afterRecord), 2, "day advances to 2");
assertEqual(G.completedCount(afterRecord), 1, "1 completed");
assertEqual(G.totalTimeSpent(afterRecord), 900, "900s total");
assertEqual(G.currentStreak(afterRecord), 1, "streak = 1");

// Duplicate prevention
var dupResult = G.recordSession({
  date: "2026-12-19", day: 1, stage: 1, completed: true,
  completedAt: "2026-12-19T08:00:00Z", timeSpent: 100, timedMode: true
});
assertEqual(dupResult.ok, false, "duplicate day rejected");
assertEqual(dupResult.reason, "day_already_completed", "reason: day_already_completed");

group("updateSession");
var uResult = G.updateSession(1, { focusRating: 4, reflection: { learned: "Variables" } });
assertEqual(uResult.ok, true, "updateSession ok");
var updated = G.getActiveGoal();
assertEqual(updated.progress["1"].focusRating, 4, "focus rating saved");
assertEqual(updated.progress["1"].reflection.learned, "Variables", "reflection saved");

group("editGoal");
var eResult = G.editGoal({ subject: "JavaScript", minutesPerDay: 30 });
assertEqual(eResult.ok, true, "editGoal ok");
var edited = G.getActiveGoal();
assertEqual(edited.subject, "JavaScript", "subject edited");
assertEqual(edited.onboarding.minutesPerDay, 30, "minutes edited");

group("Multiple sessions and streak");
reset();
G.createGoal({ subject: "German", minutesPerDay: 15 });
for (var d = 1; d <= 5; d++) {
  G.recordSession({
    date: "2026-12-" + String(18 + d).padStart(2, "0"),
    day: d, stage: 1, completed: true,
    completedAt: "2026-12-" + String(18 + d).padStart(2, "0") + "T07:00:00Z",
    timeSpent: 900, timedMode: true
  });
}
var g5 = G.getActiveGoal();
assertEqual(G.completedCount(g5), 5, "5 sessions done");
assertEqual(G.currentStreak(g5), 5, "5-day streak");
assertEqual(G.getCurrentDay(g5), 6, "next is day 6");
assertEqual(G.totalTimeSpent(g5), 4500, "total 4500s");

group("Broken streak");
// Record day 7, skip day 6
G.recordSession({
  date: "2026-12-25", day: 7, stage: 1, completed: true,
  completedAt: "2026-12-25T07:00:00Z", timeSpent: 900, timedMode: true
});
var g6 = G.getActiveGoal();
assertEqual(G.currentStreak(g6), 1, "streak broken, now 1");
assertEqual(G.completedCount(g6), 6, "6 total sessions");

group("suggestedMinutes");
reset();
G.createGoal({ subject: "Test", minutesPerDay: 5 });
var sg = G.getActiveGoal();
// Stage 1 wants 15 min, user set 5 min — max(5, 15) = 15
assertEqual(G.suggestedMinutes(sg, 1), 15, "stage min overrides low user pref");
// Stage 4 wants 60 min
assertEqual(G.suggestedMinutes(sg, 22), 60, "stage 4 suggests 60");

reset();
G.createGoal({ subject: "Test", minutesPerDay: 45 });
var sg2 = G.getActiveGoal();
// Stage 1 wants 15, user set 45 — max(45, 15) = 45
assertEqual(G.suggestedMinutes(sg2, 1), 45, "user pref overrides low stage");

group("completeChallenge");
reset();
G.createGoal({ subject: "Test", minutesPerDay: 15 });
for (var cd = 1; cd <= 30; cd++) {
  G.recordSession({
    date: "2026-12-" + String(cd).padStart(2, "0"), day: cd,
    stage: G.stageForDay(cd).stage, completed: true,
    completedAt: "2026-12-" + String(cd).padStart(2, "0") + "T07:00:00Z",
    timeSpent: 900, timedMode: true
  });
}
var preComplete = G.getActiveGoal();
assert(G.isChallengeComplete(preComplete), "challenge is complete at 30 days");
var ccResult = G.completeChallenge();
assertEqual(ccResult.ok, true, "completeChallenge ok");
assertEqual(ccResult.goal.status, "completed", "status = completed");
assertEqual(G.getActiveGoal(), null, "no active goal after completion");

// History preserved
var allGoals = S.loadGoals();
assertEqual(Object.keys(allGoals.goals).length, 1, "completed goal preserved");

// Can start new challenge
var newResult = G.createGoal({ subject: "Spanish", minutesPerDay: 15 });
assertEqual(newResult.ok, true, "new goal after completion ok");
var newActive = G.getActiveGoal();
assertEqual(newActive.subject, "Spanish", "new active goal");
assertEqual(Object.keys(S.loadGoals().goals).length, 2, "both goals in storage");

group("daysSinceLastSession");
reset();
G.createGoal({ subject: "Test", minutesPerDay: 15 });
// No sessions yet — returns days since start date (which is today)
assertEqual(G.daysSinceLastSession(G.getActiveGoal()), 0, "0 days since start when no sessions");

// ===========================
// ROUTINE TESTS
// ===========================

const R = await import(join(ROOT, "learn/js/routine.js"));

group("generateRoutine");
reset();
var routine = R.generateRoutine({ subject: "German", minutesPerDay: 15, studyTime: "morning", startDate: "2026-12-19" });
assertEqual(routine.length, 30, "routine has 30 days");
assertEqual(routine[0].day, 1, "first day is 1");
assertEqual(routine[0].date, "2026-12-19", "first date matches startDate");
assertEqual(routine[0].stage, 1, "day 1 is stage 1");
assertEqual(routine[0].minutes, 15, "day 1 is 15 min");
assertEqual(routine[6].day, 7, "day 7 exists");
assertEqual(routine[7].stage, 2, "day 8 is stage 2");
assertEqual(routine[7].minutes, 25, "day 8 is 25 min");
assertEqual(routine[14].stage, 3, "day 15 is stage 3");
assertEqual(routine[14].minutes, 40, "day 15 is 40 min");
assertEqual(routine[21].stage, 4, "day 22 is stage 4");
assertEqual(routine[21].minutes, 60, "day 22 is 60 min");
assertEqual(routine[29].day, 30, "last day is 30");
assert(routine[0].activity.length > 10, "day 1 has activity text");
assert(routine[0].technique.length > 3, "day 1 has technique");

// High user minutes
var highRoutine = R.generateRoutine({ subject: "Test", minutesPerDay: 45, studyTime: "evening", startDate: "2026-12-19" });
assertEqual(highRoutine[0].minutes, 45, "user 45 min overrides stage 1 (15)");
assertEqual(highRoutine[21].minutes, 60, "stage 4 60 min overrides user 45");

group("getDay and estimatedEndDate");
assertEqual(R.getDay(routine, 1).day, 1, "getDay returns day 1");
assertEqual(R.getDay(routine, 30).day, 30, "getDay returns day 30");
assertEqual(R.getDay(routine, 0), null, "getDay day 0 is null");
assertEqual(R.estimatedEndDate(routine), "2027-01-17", "estimated end date");

// ===========================
// PROGRESS TESTS
// ===========================

const P = await import(join(ROOT, "learn/js/progress.js"));

group("weeklySummary");
reset();
G.createGoal({ subject: "Test", minutesPerDay: 15 });
// Record 5 sessions in week 1
for (var wd = 1; wd <= 5; wd++) {
  G.recordSession({
    date: "2026-12-" + String(18 + wd).padStart(2, "0"),
    day: wd, stage: 1, completed: true,
    completedAt: "2026-12-" + String(18 + wd).padStart(2, "0") + "T07:00:00Z",
    timeSpent: 900, timedMode: true, focusRating: wd
  });
}
var ws = P.weeklySummary(G.getActiveGoal(), 1);
assertEqual(ws.week, 1, "weekly summary week 1");
assertEqual(ws.completed, 5, "5 completed in week 1");
assertEqual(ws.planned, 7, "7 planned in week 1");
assertEqual(ws.totalTime, 4500, "total time 4500s");
assertEqual(ws.avgFocus, 3, "avg focus 3.0");
assert(ws.suggestion.length > 10, "has suggestion text");

// Empty week
var ws2 = P.weeklySummary(G.getActiveGoal(), 2);
assertEqual(ws2.completed, 0, "week 2 no sessions");

group("overallSummary");
var os = P.overallSummary(G.getActiveGoal());
assertEqual(os.completedDays, 5, "overall 5 days");
assertEqual(os.totalTime, 4500, "overall 4500s");
assertEqual(os.percentComplete, 17, "17% complete");

group("weeklyReflectionDue");
assertEqual(P.weeklyReflectionDue(G.getActiveGoal()), null, "no reflection due at 5 days");
// Record days 6 and 7
for (var rd = 6; rd <= 7; rd++) {
  G.recordSession({
    date: "2026-12-" + String(18 + rd).padStart(2, "0"),
    day: rd, stage: 1, completed: true,
    completedAt: "2026-12-" + String(18 + rd).padStart(2, "0") + "T07:00:00Z",
    timeSpent: 900, timedMode: true
  });
}
assertEqual(P.weeklyReflectionDue(G.getActiveGoal()), 1, "reflection due after day 7");

// ===========================
// ANALYTICS TESTS
// ===========================

const A = await import(join(ROOT, "learn/js/analytics.js"));

group("analytics timeBracket");
assertEqual(A.timeBracket(60), "0-15m", "1 min = 0-15m");
assertEqual(A.timeBracket(899), "0-15m", "14.9 min = 0-15m");
assertEqual(A.timeBracket(900), "15-30m", "15 min = 15-30m");
assertEqual(A.timeBracket(1800), "30-60m", "30 min = 30-60m");
assertEqual(A.timeBracket(3600), "60m+", "60 min = 60m+");

// ===========================
// IO TESTS (import validation)
// ===========================

group("CSV escape");
// We can't easily test file downloads in Node, but we can test the io module loads
const IO = await import(join(ROOT, "learn/js/io.js"));
assert(typeof IO.exportJSON === "function", "exportJSON exists");
assert(typeof IO.importJSON === "function", "importJSON exists");
assert(typeof IO.exportCSV === "function", "exportCSV exists");

// ===========================
// REPORT
// ===========================

console.log("\n========================================");
console.log("  Tests: " + _passed + " passed, " + _failed + " failed");
if (_failures.length) {
  console.log("\n  Failures:");
  _failures.forEach(function (f) { console.log("    - " + f); });
}
console.log("========================================\n");
process.exit(_failed > 0 ? 1 : 0);
