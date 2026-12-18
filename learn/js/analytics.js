/**
 * analytics.js — GA4 event tracking for The 1-Hour Club
 *
 * Wraps oyeTrackEvent / gtag with no-PII enforcement.
 * Never sends: subject, objective, notes, reflection, name, email, phone.
 */

// Fields that must never appear in event params
var PII_FIELDS = ["name", "email", "phone", "subject", "objective", "notes",
  "reflection", "learned", "difficult", "next", "ip", "address"];

function _sanitize(params) {
  if (!params) return {};
  var clean = {};
  Object.keys(params).forEach(function (k) {
    if (PII_FIELDS.indexOf(k) === -1) clean[k] = params[k];
  });
  return clean;
}

function _send(eventName, params) {
  var safe = _sanitize(params);
  try {
    if (typeof window.oyeTrackEvent === "function") window.oyeTrackEvent(eventName, safe);
    else if (typeof window.gtag === "function") window.gtag("event", eventName, safe);
  } catch (e) {}
}

export function timeBracket(seconds) {
  var m = seconds / 60;
  if (m < 15) return "0-15m";
  if (m < 30) return "15-30m";
  if (m < 60) return "30-60m";
  return "60m+";
}

// ===========================
// EVENT FUNCTIONS
// ===========================

export function pageView() { _send("learn_page_view"); }
export function onboardingStart() { _send("learn_onboarding_start"); }
export function onboardingComplete(minutesBracket, studyTime) {
  _send("learn_onboarding_complete", { minutes_bracket: minutesBracket, study_time: studyTime });
}
export function sessionStart(day, stage) { _send("learn_session_start", { day: day, stage: stage }); }
export function sessionComplete(day, stage, seconds) {
  _send("learn_session_complete", { day: day, stage: stage, time_bracket: timeBracket(seconds) });
}
export function sessionUntimed(day) { _send("learn_session_untimed", { day: day }); }
export function routineEdit() { _send("learn_routine_edit"); }
export function calendarExport() { _send("learn_calendar_export"); }
export function progressExport(format) { _send("learn_progress_export", { format: format }); }
export function progressImport() { _send("learn_progress_import"); }
export function techniqueView(technique) { _send("learn_technique_view", { technique: technique }); }
export function recovery(option) { _send("learn_recovery", { option: option }); }
export function communityJoin() { _send("learn_community_join"); }
export function faqOpen(questionId) { _send("learn_faq_open", { question_id: questionId }); }
export function challengeComplete(totalDays) { _send("learn_challenge_complete", { total_days: totalDays }); }
export function resourceDownload(type) { _send("learn_resource_download", { resource_type: type }); }
export function milestoneShare() { _send("learn_milestone_share"); }
export function goalCreate() { _send("learn_goal_create"); }
