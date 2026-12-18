/**
 * goals.js — Single learning goal management for The 1-Hour Club
 *
 * One active goal at a time. Keeps previous completed goals in
 * history so the data model can extend to multi-goal later.
 *
 * All persistence goes through storage.js.
 */

import { loadGoals, save, nowISO, todayLocal } from "./storage.js";

// ===========================
// ID
// ===========================

function generateId() {
  return "g_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 8);
}

// ===========================
// STAGE DEFINITIONS
// ===========================

var STAGES = [
  { stage: 1, days: [1, 7],   minutes: 15, label: "Build the habit" },
  { stage: 2, days: [8, 14],  minutes: 25, label: "Learn actively" },
  { stage: 3, days: [15, 21], minutes: 40, label: "Practice and revise" },
  { stage: 4, days: [22, 30], minutes: 60, label: "Learn independently" }
];

/**
 * Get stage info for a given challenge day (1-30).
 */
export function stageForDay(day) {
  for (var i = 0; i < STAGES.length; i++) {
    if (day >= STAGES[i].days[0] && day <= STAGES[i].days[1]) return STAGES[i];
  }
  // Beyond day 30: stay on stage 4
  return STAGES[3];
}

// ===========================
// CREATE
// ===========================

/**
 * Create a new learning goal. If an active goal exists, it must be
 * completed first (or this overwrites after confirmation).
 *
 * onboarding: { subject, minutesPerDay, studyTime? }
 * Returns { ok, goal } or { ok: false, reason }.
 */
export function createGoal(onboarding) {
  var all = loadGoals();

  var id = generateId();
  var goal = {
    id: id,
    subject: onboarding.subject,
    status: "active",
    createdAt: nowISO(),
    onboarding: {
      subject: onboarding.subject,
      minutesPerDay: onboarding.minutesPerDay || 15,
      studyTime: onboarding.studyTime || "flexible",
      startDate: todayLocal()
    },
    progress: {}
  };

  all.goals[id] = goal;
  all.activeGoalId = id;

  var res = save("goals", all);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, goal: goal };
}

// ===========================
// READ
// ===========================

/**
 * Get the active goal, or null if none.
 */
export function getActiveGoal() {
  var all = loadGoals();
  if (!all.activeGoalId) return null;
  return all.goals[all.activeGoalId] || null;
}

/**
 * Calculate the current challenge day based on completed sessions.
 * Returns the next uncompleted day number (1-based).
 */
export function getCurrentDay(goal) {
  if (!goal) return 1;
  var completed = Object.keys(goal.progress)
    .filter(function (k) { return goal.progress[k].completed; })
    .map(Number);
  if (completed.length === 0) return 1;
  return Math.max.apply(null, completed) + 1;
}

/**
 * Get the number of completed sessions for a goal.
 */
export function completedCount(goal) {
  if (!goal) return 0;
  return Object.keys(goal.progress)
    .filter(function (k) { return goal.progress[k].completed; }).length;
}

/**
 * Get total learning time in seconds across all sessions.
 */
export function totalTimeSpent(goal) {
  if (!goal) return 0;
  var total = 0;
  Object.keys(goal.progress).forEach(function (k) {
    total += goal.progress[k].timeSpent || 0;
  });
  return total;
}

/**
 * Calculate current streak (consecutive completed days from latest).
 */
export function currentStreak(goal) {
  if (!goal) return 0;
  var days = Object.keys(goal.progress)
    .filter(function (k) { return goal.progress[k].completed; })
    .map(Number)
    .sort(function (a, b) { return b - a; });
  if (days.length === 0) return 0;
  var streak = 1;
  for (var i = 1; i < days.length; i++) {
    if (days[i - 1] - days[i] === 1) streak++;
    else break;
  }
  return streak;
}

/**
 * Determine how many days the user has missed since their last session.
 * Uses calendar dates, not challenge day numbers.
 * Returns 0 if they studied today or yesterday.
 */
export function daysSinceLastSession(goal) {
  if (!goal) return 0;
  var dates = [];
  Object.keys(goal.progress).forEach(function (k) {
    if (goal.progress[k].date) dates.push(goal.progress[k].date);
  });
  if (dates.length === 0) {
    // No sessions yet — count from start date
    var start = goal.onboarding.startDate;
    if (!start) return 0;
    var diff = Math.max(0, Math.floor((new Date() - new Date(start + "T00:00:00")) / 86400000));
    return diff;
  }
  dates.sort();
  var last = dates[dates.length - 1];
  var gap = Math.floor((new Date(todayLocal() + "T00:00:00") - new Date(last + "T00:00:00")) / 86400000);
  return Math.max(0, gap);
}

// ===========================
// EDIT
// ===========================

/**
 * Update the active goal's editable fields.
 * Allowed: subject, minutesPerDay, studyTime.
 */
export function editGoal(updates) {
  var all = loadGoals();
  if (!all.activeGoalId) return { ok: false, reason: "no_active_goal" };
  var goal = all.goals[all.activeGoalId];
  if (!goal) return { ok: false, reason: "no_active_goal" };

  if (updates.subject !== undefined) {
    goal.subject = updates.subject;
    goal.onboarding.subject = updates.subject;
  }
  if (updates.minutesPerDay !== undefined) {
    goal.onboarding.minutesPerDay = updates.minutesPerDay;
  }
  if (updates.studyTime !== undefined) {
    goal.onboarding.studyTime = updates.studyTime;
  }

  var res = save("goals", all);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, goal: goal };
}

// ===========================
// SESSION RECORDING
// ===========================

/**
 * Record a completed or in-progress session.
 * sessionData: { date, day, stage, completed, completedAt?, timeSpent, timedMode, notes?, focusRating?, reflection? }
 */
export function recordSession(sessionData) {
  var all = loadGoals();
  if (!all.activeGoalId) return { ok: false, reason: "no_active_goal" };
  var goal = all.goals[all.activeGoalId];
  if (!goal) return { ok: false, reason: "no_active_goal" };

  var dayKey = String(sessionData.day);

  // Allow overwriting incomplete sessions, block overwriting completed
  var existing = goal.progress[dayKey];
  if (existing && existing.completed) {
    return { ok: false, reason: "day_already_completed" };
  }

  goal.progress[dayKey] = sessionData;
  var res = save("goals", all);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, goal: goal };
}

/**
 * Update fields on an existing session (e.g. adding reflection).
 */
export function updateSession(dayNum, updates) {
  var all = loadGoals();
  if (!all.activeGoalId) return { ok: false, reason: "no_active_goal" };
  var goal = all.goals[all.activeGoalId];
  if (!goal) return { ok: false, reason: "no_active_goal" };

  var session = goal.progress[String(dayNum)];
  if (!session) return { ok: false, reason: "session_not_found" };

  Object.keys(updates).forEach(function (k) { session[k] = updates[k]; });
  var res = save("goals", all);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, goal: goal };
}

// ===========================
// CHALLENGE LIFECYCLE
// ===========================

/**
 * Mark the current challenge as completed.
 */
export function completeChallenge() {
  var all = loadGoals();
  if (!all.activeGoalId) return { ok: false, reason: "no_active_goal" };
  var goal = all.goals[all.activeGoalId];
  goal.status = "completed";
  goal.completedAt = nowISO();
  all.activeGoalId = null;
  var res = save("goals", all);
  if (!res.ok) return { ok: false, reason: res.reason };
  return { ok: true, goal: goal };
}

/**
 * Check if challenge is complete (30 days done).
 */
export function isChallengeComplete(goal) {
  return completedCount(goal) >= 30;
}

/**
 * Get the suggested duration for a given day, respecting user's minutesPerDay
 * preference as a minimum and the stage default as a target.
 */
export function suggestedMinutes(goal, day) {
  var stage = stageForDay(day);
  var userMin = (goal && goal.onboarding && goal.onboarding.minutesPerDay) || 15;
  // In early stages, use whatever is lower (user might have set 5 min)
  // In later stages, the stage duration is the target but user can stay lower
  return Math.max(userMin, stage.minutes);
}
