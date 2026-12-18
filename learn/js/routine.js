/**
 * routine.js — Deterministic routine generation for The 1-Hour Club
 *
 * Generates a 30-day schedule from onboarding config.
 * Pure functions — no side effects, no storage access.
 */

import { stageForDay } from "./goals.js";
import { parseLocalDate } from "./storage.js";

/**
 * Generate a 30-day routine from an onboarding config.
 *
 * @param {Object} onboarding - { subject, minutesPerDay, studyTime, startDate }
 * @returns {Array} Array of 30 day objects
 */
export function generateRoutine(onboarding) {
  var startDate = parseLocalDate(onboarding.startDate);
  if (!startDate) startDate = new Date();
  var userMin = onboarding.minutesPerDay || 15;
  var days = [];

  for (var i = 0; i < 30; i++) {
    var dayNum = i + 1;
    var date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    var stage = stageForDay(dayNum);
    var mins = Math.max(userMin, stage.minutes);

    days.push({
      day: dayNum,
      date: formatDate(date),
      stage: stage.stage,
      stageLabel: stage.label,
      minutes: mins,
      activity: ACTIVITIES[i] || ACTIVITIES[29],
      technique: TECHNIQUES[i] || "Self-directed learning"
    });
  }

  return days;
}

/**
 * Get the routine entry for a specific day number.
 */
export function getDay(routine, dayNum) {
  if (!routine || dayNum < 1) return null;
  return routine[dayNum - 1] || null;
}

/**
 * Calculate estimated end date string from a routine.
 */
export function estimatedEndDate(routine) {
  if (!routine || routine.length === 0) return null;
  return routine[routine.length - 1].date;
}

function formatDate(d) {
  return d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0");
}

// ===========================
// 30-DAY CONTENT
// ===========================

var ACTIVITIES = [
  "Choose one skill. Sit down and read or watch for 15 minutes.",
  "Set up a dedicated learning space. Remove unnecessary items.",
  "Put your phone in another room. Learn without it.",
  "Find one good learning resource: a book, course or tutorial.",
  "Explain one thing you learned yesterday, to someone or to yourself.",
  "Revisit something from Day 1. Notice what you remember.",
  "Week 1 reflection: what worked? What was hardest? What will you change?",
  "Take notes while learning. Write key points in your own words.",
  "After learning, close the material and write what you remember.",
  "Read the same topic from a different source. Compare explanations.",
  "Create a simple summary: five bullet points of what you've learned so far.",
  "Teach a concept to an imaginary student. Where do you get stuck?",
  "Identify one concept you don't fully understand. Focus on that.",
  "Week 2 reflection: compare your focus now to Day 1.",
  "Do an exercise or project related to what you've learned.",
  "Review your notes from Week 1. What would you add or change?",
  "Try a practice test, quiz or hands-on challenge.",
  "Combine two concepts you've learned into one explanation.",
  "Find a community or forum for your subject. Read what others ask.",
  "Identify your weakest area. Spend the entire session there.",
  "Week 3 reflection: can you explain your subject to a beginner?",
  "Plan your own session. Decide what to study and how.",
  "Learn something new without following a tutorial step by step.",
  "Revisit the hardest concept from the past three weeks.",
  "Create something: write, build, design, record or solve.",
  "Help someone else learn. Answer a question or explain to a friend.",
  "Assess what you knew on Day 1 versus now. Write the difference.",
  "Plan your next 30 days. What will you focus on?",
  "Final learning session: choose your favourite technique and go deep.",
  "Final reflection: what did this challenge teach you about how you learn?"
];

var TECHNIQUES = [
  "Focused reading", "Environment design", "Environment design", "Focused reading",
  "Feynman technique", "Spaced practice", "Weekly reflection",
  "Note-taking", "Active recall", "Focused reading", "Note-taking",
  "Feynman technique", "Focused reading", "Weekly reflection",
  "Learning by doing", "Spaced practice", "Active recall", "Elaboration",
  "Community learning", "Focused practice", "Weekly reflection",
  "Self-directed learning", "Self-directed learning", "Spaced practice",
  "Learning by doing", "Teaching others", "Reflection journaling",
  "Planning", "Deep practice", "Weekly reflection"
];

export { ACTIVITIES, TECHNIQUES };
