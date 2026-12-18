/**
 * progress.js — Progress calculations and weekly summaries
 *
 * Pure functions operating on goal data objects.
 * No direct storage access.
 */

import { completedCount, totalTimeSpent, currentStreak, stageForDay } from "./goals.js";

/**
 * Calculate a weekly summary for a specific week (1-4).
 * Week 1 = days 1-7, Week 2 = days 8-14, etc.
 *
 * @param {Object} goal
 * @param {number} weekNum 1-4
 * @returns {Object} summary
 */
export function weeklySummary(goal, weekNum) {
  if (!goal || !goal.progress) return _emptySummary(weekNum);

  var startDay = (weekNum - 1) * 7 + 1;
  var endDay = weekNum * 7;
  if (weekNum === 4) endDay = 30; // Week 4 is days 22-30

  var sessions = [];
  var focusRatings = [];
  var totalTime = 0;
  var completed = 0;

  for (var d = startDay; d <= endDay; d++) {
    var s = goal.progress[String(d)];
    if (s) {
      sessions.push(s);
      totalTime += s.timeSpent || 0;
      if (s.completed) completed++;
      if (s.focusRating) focusRatings.push(s.focusRating);
    }
  }

  var planned = endDay - startDay + 1;
  var avgFocus = focusRatings.length > 0
    ? Math.round((focusRatings.reduce(function (a, b) { return a + b; }, 0) / focusRatings.length) * 10) / 10
    : null;

  return {
    week: weekNum,
    startDay: startDay,
    endDay: endDay,
    planned: planned,
    completed: completed,
    totalTime: totalTime,
    avgFocus: avgFocus,
    streak: currentStreak(goal),
    suggestion: _suggestion(weekNum, completed, planned, avgFocus)
  };
}

function _emptySummary(weekNum) {
  return {
    week: weekNum, startDay: (weekNum - 1) * 7 + 1,
    endDay: weekNum === 4 ? 30 : weekNum * 7,
    planned: weekNum === 4 ? 9 : 7, completed: 0, totalTime: 0,
    avgFocus: null, streak: 0, suggestion: "Start your first session to see your progress."
  };
}

function _suggestion(week, completed, planned, avgFocus) {
  var rate = completed / planned;
  if (rate >= 0.85) return "Great consistency this week. Keep going at this pace.";
  if (rate >= 0.5) return "You showed up more often than not. Try to add one more session next week.";
  if (rate > 0) return "Every session counts. Try to find a more consistent time slot that works for you.";
  return "Start your first session to see your progress.";
}

/**
 * Get a summary across the entire challenge so far.
 */
export function overallSummary(goal) {
  var done = completedCount(goal);
  var total = totalTimeSpent(goal);
  var streak = currentStreak(goal);
  var stage = stageForDay(done > 0 ? done : 1);
  var pct = Math.round((done / 30) * 100);

  return {
    completedDays: done,
    totalTime: total,
    currentStreak: streak,
    currentStage: stage.stage,
    stageLabel: stage.label,
    percentComplete: pct
  };
}

/**
 * Determine which weekly reflection is due (if any).
 * Returns weekNum (1-4) if the user just completed the last day
 * of that week, or null if no reflection is due.
 */
export function weeklyReflectionDue(goal) {
  var done = completedCount(goal);
  if (done === 7) return 1;
  if (done === 14) return 2;
  if (done === 21) return 3;
  if (done === 30) return 4;
  return null;
}
