/**
 * storage.js — Centralised localStorage wrapper for The 1-Hour Club
 *
 * All localStorage access goes through this module.
 * Domain logic modules must NOT access localStorage directly.
 *
 * Features:
 *  - Versioned schema with migration path
 *  - Schema validation on every read
 *  - Quota error handling
 *  - Corrupted data recovery
 *  - Graceful fallback if storage unavailable
 *  - Date/timezone helpers
 *  - Active session state persistence (refresh-safe)
 */

// ===========================
// CONSTANTS
// ===========================

export var SCHEMA_VERSION = 1;

var PREFIX = "learn_";
var VERSION_KEY = PREFIX + "v";
var STRING_KEYS = { community_joined: true };
var MAX_NOTE = 5000;

var STUDY_TIMES = ["morning", "lunch", "after_work", "evening", "flexible"];
var GOAL_STATUSES = ["active", "paused", "completed"];

// ===========================
// STORAGE AVAILABILITY
// ===========================

var _available = null;

export function isAvailable() {
  if (_available !== null) return _available;
  try {
    var t = "__learn_test__";
    localStorage.setItem(t, "1");
    localStorage.removeItem(t);
    _available = true;
  } catch (e) {
    _available = false;
  }
  return _available;
}

export function _resetAvailability() { _available = null; }

// ===========================
// IN-APP BROWSER
// ===========================

export function isInAppBrowser() {
  if (typeof navigator === "undefined") return false;
  return /Instagram|FBAN|FBAV|Line\/|Twitter|Snapchat/i.test(navigator.userAgent || "");
}

// ===========================
// DATE HELPERS
// ===========================

export function todayLocal(now) {
  var d = now || new Date();
  return d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0");
}

export function getTimezone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
  catch (e) { return "UTC"; }
}

export function nowISO() { return new Date().toISOString(); }

export function parseLocalDate(str) {
  if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  var p = str.split("-");
  var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  return isNaN(d.getTime()) ? null : d;
}

export function daysBetween(a, b) {
  var da = parseLocalDate(a), db = parseLocalDate(b);
  if (!da || !db) return NaN;
  return Math.round((db - da) / 86400000);
}

// ===========================
// VERSION / MIGRATION
// ===========================

export function getSchemaVersion() {
  if (!isAvailable()) return 0;
  try {
    var v = localStorage.getItem(VERSION_KEY);
    return v ? parseInt(v, 10) : 0;
  } catch (e) { return 0; }
}

function setSchemaVersion(v) {
  if (!isAvailable()) return;
  try { localStorage.setItem(VERSION_KEY, String(v)); } catch (e) {}
}

export function migrate() {
  var from = getSchemaVersion();
  if (from >= SCHEMA_VERSION) return { migrated: false, from: from, to: from };
  // V0 → V1: baseline, no transform needed
  setSchemaVersion(SCHEMA_VERSION);
  return { migrated: from < SCHEMA_VERSION, from: from, to: SCHEMA_VERSION };
}

// ===========================
// VALIDATION HELPERS
// ===========================

function _isObj(v) { return typeof v === "object" && v !== null && !Array.isArray(v); }
function _isStr(v, max) { return typeof v === "string" && v.length <= (max || MAX_NOTE); }
function _optStr(v, max) { return v == null || v === "" || _isStr(v, max); }
function _isISO(v) { return _isStr(v, 30) && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(v); }
function _isDate(v) { return _isStr(v, 10) && /^\d{4}-\d{2}-\d{2}$/.test(v); }

function _validateSession(s) {
  if (!_isObj(s)) return false;
  if (!_isDate(s.date)) return false;
  if (typeof s.day !== "number" || s.day < 1 || s.day > 999) return false;
  if (typeof s.stage !== "number" || s.stage < 1 || s.stage > 4) return false;
  if (typeof s.completed !== "boolean") return false;
  if (s.completed && !_isISO(s.completedAt)) return false;
  if (typeof s.timeSpent !== "number" || s.timeSpent < 0) return false;
  if (typeof s.timedMode !== "boolean") return false;
  if (s.notes !== undefined && !_optStr(s.notes)) return false;
  if (s.focusRating != null && (typeof s.focusRating !== "number" || s.focusRating < 1 || s.focusRating > 5)) return false;
  if (s.reflection != null) {
    if (!_isObj(s.reflection)) return false;
    if (s.reflection.learned !== undefined && !_optStr(s.reflection.learned)) return false;
    if (s.reflection.difficult !== undefined && !_optStr(s.reflection.difficult)) return false;
    if (s.reflection.next !== undefined && !_optStr(s.reflection.next)) return false;
  }
  return true;
}

function _validateGoal(g) {
  if (!_isObj(g)) return false;
  if (!_isStr(g.id, 50)) return false;
  if (!_isStr(g.subject, 200)) return false;
  if (GOAL_STATUSES.indexOf(g.status) === -1) return false;
  if (!_isISO(g.createdAt)) return false;
  // Onboarding: minimal — subject, minutesPerDay, studyTime (optional)
  if (!_isObj(g.onboarding)) return false;
  if (!_isStr(g.onboarding.subject, 200)) return false;
  if (typeof g.onboarding.minutesPerDay !== "number" || g.onboarding.minutesPerDay < 1 || g.onboarding.minutesPerDay > 180) return false;
  if (g.onboarding.studyTime != null && STUDY_TIMES.indexOf(g.onboarding.studyTime) === -1) return false;
  if (!_isDate(g.onboarding.startDate)) return false;
  // Progress
  if (!_isObj(g.progress)) return false;
  var keys = Object.keys(g.progress);
  for (var i = 0; i < keys.length; i++) {
    if (!/^\d+$/.test(keys[i])) return false;
    if (!_validateSession(g.progress[keys[i]])) return false;
  }
  // Optional timestamps
  if (g.completedAt != null && !_isISO(g.completedAt)) return false;
  return true;
}

function _validateGoals(data) {
  if (!_isObj(data)) return false;
  if (!_isObj(data.goals)) return false;
  if (data.activeGoalId != null && !_isStr(data.activeGoalId, 50)) return false;
  if (data.activeGoalId && !data.goals[data.activeGoalId]) return false;
  var ids = Object.keys(data.goals);
  for (var i = 0; i < ids.length; i++) {
    if (!_validateGoal(data.goals[ids[i]])) return false;
    if (data.goals[ids[i]].id !== ids[i]) return false;
  }
  return true;
}

function _validatePrefs(data) {
  if (!_isObj(data)) return false;
  if (typeof data.timerVisible !== "boolean") return false;
  if (typeof data.soundEnabled !== "boolean") return false;
  return true;
}

function _validateActiveSession(data) {
  if (!_isObj(data)) return false;
  if (!_isStr(data.goalId, 50)) return false;
  if (typeof data.day !== "number") return false;
  if (typeof data.stage !== "number") return false;
  if (!_isISO(data.startedAt)) return false;
  if (typeof data.elapsed !== "number" || data.elapsed < 0) return false;
  if (typeof data.paused !== "boolean") return false;
  if (typeof data.timedMode !== "boolean") return false;
  if (typeof data.targetMinutes !== "number") return false;
  return true;
}

var VALIDATORS = {
  goals: _validateGoals,
  prefs: _validatePrefs,
  active_session: _validateActiveSession,
  community_joined: function (d) { return d === "true"; }
};

export function validate(shortKey, data) {
  var fn = VALIDATORS[shortKey];
  if (!fn) return true;
  try { return fn(data); } catch (e) { return false; }
}

// ===========================
// CORE OPERATIONS
// ===========================

export function load(shortKey) {
  if (!isAvailable()) return null;
  try {
    var raw = localStorage.getItem(PREFIX + shortKey);
    if (raw === null) return null;
    if (STRING_KEYS[shortKey]) {
      return validate(shortKey, raw) ? raw : null;
    }
    var data = JSON.parse(raw);
    return validate(shortKey, data) ? data : null;
  } catch (e) {
    return null;
  }
}

export function save(shortKey, data) {
  if (!isAvailable()) return { ok: false, reason: "unavailable" };
  try {
    localStorage.setItem(PREFIX + shortKey, STRING_KEYS[shortKey] ? String(data) : JSON.stringify(data));
    return { ok: true };
  } catch (e) {
    if (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014) {
      return { ok: false, reason: "quota" };
    }
    return { ok: false, reason: e.message || "unknown" };
  }
}

export function remove(shortKey) {
  if (!isAvailable()) return;
  try { localStorage.removeItem(PREFIX + shortKey); } catch (e) {}
}

export function clear(confirm) {
  if (confirm !== true || !isAvailable()) return false;
  try {
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(PREFIX) === 0) keys.push(k);
    }
    keys.forEach(function (k) { localStorage.removeItem(k); });
    return true;
  } catch (e) { return false; }
}

// ===========================
// DEFAULTS
// ===========================

export function defaultGoals() { return { activeGoalId: null, goals: {} }; }
export function defaultPrefs() { return { timerVisible: true, soundEnabled: false }; }

export function loadGoals() { return load("goals") || defaultGoals(); }
export function loadPrefs() { return load("prefs") || defaultPrefs(); }

// ===========================
// ACTIVE SESSION PERSISTENCE
// ===========================

/**
 * Save in-progress session state so an accidental refresh doesn't lose it.
 * Stored as learn_active_session.
 */
export function saveActiveSession(state) { return save("active_session", state); }
export function loadActiveSession() { return load("active_session"); }
export function clearActiveSession() { remove("active_session"); }

// ===========================
// INIT
// ===========================

export function init() {
  var available = isAvailable();
  var mig = { migrated: false, from: 0, to: 0 };
  if (available) mig = migrate();
  return {
    available: available,
    migrated: mig.migrated,
    inAppBrowser: isInAppBrowser(),
    version: available ? getSchemaVersion() : 0
  };
}
