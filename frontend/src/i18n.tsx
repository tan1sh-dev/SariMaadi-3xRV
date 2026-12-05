import { createContext, useContext, useState, type ReactNode } from 'react'
import type { IncidentStatus, IncidentType } from './api/types'

// Resident-facing text in English and Kannada. Have a native speaker check the
// Kannada before the demo. Add a language by adding a column to every entry.

export type Lang = 'en' | 'kn'

const strings = {
  appName: { en: 'SariMaadi', kn: 'ಸರಿಮಾಡಿ' },
  greeting: { en: 'Namaskara', kn: 'ನಮಸ್ಕಾರ' },
  homeTitle: { en: 'See a problem on your street?', kn: 'ನಿಮ್ಮ ರಸ್ತೆಯಲ್ಲಿ ಸಮಸ್ಯೆ ಕಂಡಿತೆ?' },
  homeSub: {
    en: 'Take one photo. A worker fixes it, we check the proof, and only then is anyone paid.',
    kn: 'ಒಂದು ಫೋಟೋ ತೆಗೆಯಿರಿ. ಕೆಲಸಗಾರರು ಸರಿಪಡಿಸುತ್ತಾರೆ, ನಾವು ಪುರಾವೆ ಪರಿಶೀಲಿಸುತ್ತೇವೆ, ನಂತರವೇ ಹಣ ಪಾವತಿ.',
  },
  reportCta: { en: 'Report a problem', kn: 'ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ' },
  reportCtaSub: { en: 'Opens the camera', kn: 'ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತದೆ' },
  yourReports: { en: 'Your reports', kn: 'ನಿಮ್ಮ ವರದಿಗಳು' },
  noReports: { en: 'Nothing reported yet. Your reports will show up here.', kn: 'ಇನ್ನೂ ಯಾವುದೇ ವರದಿ ಇಲ್ಲ. ನಿಮ್ಮ ವರದಿಗಳು ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.' },
  nearby: { en: 'Fixed near you', kn: 'ನಿಮ್ಮ ಹತ್ತಿರ ಸರಿಯಾದವು' },
  checkFix: { en: 'Check this fix', kn: 'ಈ ಕೆಲಸ ಪರಿಶೀಲಿಸಿ' },
  needsYou: { en: 'Needs your check', kn: 'ನಿಮ್ಮ ಪರಿಶೀಲನೆ ಬೇಕು' },
  back: { en: 'Back', kn: 'ಹಿಂದೆ' },

  pointCamera: { en: 'Point the camera at the problem', kn: 'ಸಮಸ್ಯೆಯ ಕಡೆ ಕ್ಯಾಮೆರಾ ತೋರಿಸಿ' },
  liveOnly: { en: 'Live photo only. Gallery photos are not accepted.', kn: 'ನೇರ ಫೋಟೋ ಮಾತ್ರ. ಗ್ಯಾಲರಿ ಫೋಟೋ ಸ್ವೀಕರಿಸುವುದಿಲ್ಲ.' },
  findingLocation: { en: 'Finding your location…', kn: 'ನಿಮ್ಮ ಸ್ಥಳ ಹುಡುಕಲಾಗುತ್ತಿದೆ…' },
  locationOk: { en: 'Location ±{n} m', kn: 'ಸ್ಥಳ ±{n} ಮೀ' },
  locationDenied: { en: 'Location is off. Allow it to report.', kn: 'ಸ್ಥಳ ಆಫ್ ಆಗಿದೆ. ವರದಿಗೆ ಅನುಮತಿ ನೀಡಿ.' },
  cameraBlocked: {
    en: 'Camera is blocked. Allow camera access in the browser, or open the phone camera below.',
    kn: 'ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ಇಲ್ಲ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ, ಅಥವಾ ಕೆಳಗೆ ಫೋನ್ ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ.',
  },
  openPhoneCamera: { en: 'Open phone camera', kn: 'ಫೋನ್ ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ' },
  takePhoto: { en: 'Take photo', kn: 'ಫೋಟೋ ತೆಗೆಯಿರಿ' },
  retake: { en: 'Retake', kn: 'ಮತ್ತೆ ತೆಗೆಯಿರಿ' },
  send: { en: 'Send report', kn: 'ವರದಿ ಕಳುಹಿಸಿ' },
  notePlaceholder: { en: 'Add a landmark (optional)', kn: 'ಗುರುತಿನ ಸ್ಥಳ ಸೇರಿಸಿ (ಐಚ್ಛಿಕ)' },
  reading: { en: 'Reading your photo…', kn: 'ನಿಮ್ಮ ಫೋಟೋ ಓದಲಾಗುತ್ತಿದೆ…' },
  readingSub: { en: 'Checking what it is and whether others reported it', kn: 'ಏನು ಎಂದು ಮತ್ತು ಬೇರೆಯವರು ವರದಿ ಮಾಡಿದ್ದಾರೆಯೇ ಎಂದು ನೋಡುತ್ತಿದ್ದೇವೆ' },
  sendFailed: { en: 'Could not send. Check your internet and try again.', kn: 'ಕಳುಹಿಸಲು ಆಗಲಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' },
  tryAgain: { en: 'Try again', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' },

  thanks: { en: 'Thank you. It’s reported.', kn: 'ಧನ್ಯವಾದಗಳು. ವರದಿಯಾಗಿದೆ.' },
  merged: { en: 'You and {n} others reported this spot. One job covers it.', kn: 'ನೀವು ಮತ್ತು ಇನ್ನೂ {n} ಜನ ಈ ಸ್ಥಳ ವರದಿ ಮಾಡಿದ್ದೀರಿ. ಒಂದೇ ಕೆಲಸದಲ್ಲಿ ಸರಿಯಾಗುತ್ತದೆ.' },
  first: { en: 'You’re the first to report this spot.', kn: 'ಈ ಸ್ಥಳವನ್ನು ಮೊದಲು ವರದಿ ಮಾಡಿದವರು ನೀವು.' },
  whatWeSaw: { en: 'What we saw', kn: 'ನಾವು ಕಂಡದ್ದು' },
  sure: { en: '{n}% sure', kn: '{n}% ಖಚಿತ' },
  whatNext: { en: 'What happens next', kn: 'ಮುಂದೆ ಏನಾಗುತ್ತದೆ' },
  next1: { en: 'The ward plans today’s jobs within its budget', kn: 'ವಾರ್ಡ್ ತನ್ನ ಬಜೆಟ್‌ನಲ್ಲಿ ಇಂದಿನ ಕೆಲಸಗಳನ್ನು ಯೋಜಿಸುತ್ತದೆ' },
  next2: { en: 'A known worker fixes it and takes before and after photos', kn: 'ಗುರುತಿರುವ ಕೆಲಸಗಾರರು ಸರಿಪಡಿಸಿ, ಮೊದಲು ಮತ್ತು ನಂತರದ ಫೋಟೋ ತೆಗೆಯುತ್ತಾರೆ' },
  next3: { en: 'We check the proof, then you confirm it’s clean', kn: 'ನಾವು ಪುರಾವೆ ಪರಿಶೀಲಿಸುತ್ತೇವೆ, ನಂತರ ನೀವು ಸ್ವಚ್ಛವಾಗಿದೆ ಎಂದು ಖಚಿತಪಡಿಸುತ್ತೀರಿ' },
  done: { en: 'Done', kn: 'ಆಯಿತು' },
  trackIt: { en: 'Track this report', kn: 'ಈ ವರದಿ ನೋಡಿ' },

  reports: { en: '{n} reports', kn: '{n} ವರದಿಗಳು' },
  reportsOne: { en: '1 report', kn: '1 ವರದಿ' },
  rainAhead: { en: '{n} mm rain expected in the next 24 h', kn: 'ಮುಂದಿನ 24 ಗಂಟೆಯಲ್ಲಿ {n} ಮಿ.ಮೀ ಮಳೆ ನಿರೀಕ್ಷೆ' },
  reportedOn: { en: 'Reported {d}', kn: '{d} ವರದಿ' },
  isItClean: { en: 'Is it clean now?', kn: 'ಈಗ ಸ್ವಚ್ಛವಾಗಿದೆಯೇ?' },
  isItCleanSub: { en: 'Look at the spot, or compare the photos.', kn: 'ಸ್ಥಳ ನೋಡಿ, ಅಥವಾ ಫೋಟೋಗಳನ್ನು ಹೋಲಿಸಿ.' },
  yesClean: { en: 'Yes, it’s clean', kn: 'ಹೌದು, ಸ್ವಚ್ಛವಾಗಿದೆ' },
  stillDirty: { en: 'Still dirty', kn: 'ಇನ್ನೂ ಕೊಳಕಾಗಿದೆ' },
  before: { en: 'Before', kn: 'ಮೊದಲು' },
  after: { en: 'After', kn: 'ನಂತರ' },
  proofChecked: { en: 'Proof checked', kn: 'ಪುರಾವೆ ಪರಿಶೀಲಿಸಲಾಗಿದೆ' },
  paidWorker: { en: 'Worker paid ₹{n} after the checks passed', kn: 'ಪರಿಶೀಲನೆ ಪಾಸ್ ಆದ ನಂತರ ಕೆಲಸಗಾರರಿಗೆ ₹{n} ಪಾವತಿ' },
  thanksClean: { en: 'Thanks for confirming. This fix is now on the public record.', kn: 'ಖಚಿತಪಡಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ಈ ಕೆಲಸ ಈಗ ಸಾರ್ವಜನಿಕ ದಾಖಲೆಯಲ್ಲಿದೆ.' },
  sentBack: { en: 'Sent back. The worker must redo it free within 7 days.', kn: 'ಮರಳಿ ಕಳುಹಿಸಲಾಗಿದೆ. ಕೆಲಸಗಾರರು 7 ದಿನಗಳಲ್ಲಿ ಉಚಿತವಾಗಿ ಮತ್ತೆ ಮಾಡಬೇಕು.' },
  whyPlanned: { en: 'Why it’s a priority', kn: 'ಏಕೆ ಆದ್ಯತೆ' },

  step_reported: { en: 'Reported', kn: 'ವರದಿಯಾಗಿದೆ' },
  step_planned: { en: 'Planned', kn: 'ಯೋಜನೆಯಲ್ಲಿದೆ' },
  step_fixing: { en: 'Being fixed', kn: 'ಸರಿಪಡಿಸಲಾಗುತ್ತಿದೆ' },
  step_fixed: { en: 'Fixed', kn: 'ಸರಿಯಾಗಿದೆ' },

  status_open: { en: 'Waiting for today’s plan', kn: 'ಇಂದಿನ ಯೋಜನೆಗೆ ಕಾಯುತ್ತಿದೆ' },
  status_planned: { en: 'In today’s plan', kn: 'ಇಂದಿನ ಯೋಜನೆಯಲ್ಲಿದೆ' },
  status_posted: { en: 'Looking for a worker', kn: 'ಕೆಲಸಗಾರರನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ' },
  status_accepted: { en: 'Worker on the way', kn: 'ಕೆಲಸಗಾರರು ಬರುತ್ತಿದ್ದಾರೆ' },
  status_before_taken: { en: 'Worker is cleaning', kn: 'ಕೆಲಸಗಾರರು ಸ್ವಚ್ಛಗೊಳಿಸುತ್ತಿದ್ದಾರೆ' },
  status_checking: { en: 'Checking the proof', kn: 'ಪುರಾವೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ' },
  status_review: { en: 'A person is checking the proof', kn: 'ಒಬ್ಬರು ಪುರಾವೆ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ' },
  status_rejected: { en: 'Proof failed. The worker must redo it.', kn: 'ಪುರಾವೆ ವಿಫಲ. ಕೆಲಸಗಾರರು ಮತ್ತೆ ಮಾಡಬೇಕು.' },
  status_redo: { en: 'Sent back for a free redo', kn: 'ಉಚಿತವಾಗಿ ಮತ್ತೆ ಮಾಡಲು ಕಳುಹಿಸಲಾಗಿದೆ' },
  status_paid: { en: 'Fixed and checked', kn: 'ಸರಿಪಡಿಸಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ' },

  type_garbage: { en: 'Garbage', kn: 'ಕಸ' },
  type_drain: { en: 'Blocked drain', kn: 'ಕಟ್ಟಿದ ಚರಂಡಿ' },
  type_pothole: { en: 'Pothole', kn: 'ರಸ್ತೆ ಗುಂಡಿ' },
  type_debris: { en: 'Debris', kn: 'ಕಟ್ಟಡ ತ್ಯಾಜ್ಯ' },
  type_other: { en: 'Other', kn: 'ಇತರೆ' },

  // ---- worker ----
  w_online: { en: 'Online', kn: 'ಆನ್‌ಲೈನ್' },
  w_offline: { en: 'Offline', kn: 'ಆಫ್‌ಲೈನ್' },
  w_offlineHint: { en: 'Go online to get new jobs near you', kn: 'ಹತ್ತಿರದ ಹೊಸ ಕೆಲಸ ಪಡೆಯಲು ಆನ್‌ಲೈನ್ ಆಗಿ' },
  w_today: { en: 'Today', kn: 'ಇಂದು' },
  w_jobsDone: { en: '{n} jobs done', kn: '{n} ಕೆಲಸ ಮುಗಿದಿದೆ' },
  w_jobsDoneOne: { en: '1 job done', kn: '1 ಕೆಲಸ ಮುಗಿದಿದೆ' },
  w_tabJobs: { en: 'Jobs', kn: 'ಕೆಲಸ' },
  w_tabEarnings: { en: 'Earnings', kn: 'ಗಳಿಕೆ' },
  w_tabProfile: { en: 'Profile', kn: 'ಪ್ರೊಫೈಲ್' },
  w_newRequest: { en: 'New job request', kn: 'ಹೊಸ ಕೆಲಸದ ವಿನಂತಿ' },
  w_accept: { en: 'Accept job', kn: 'ಕೆಲಸ ಸ್ವೀಕರಿಸಿ' },
  w_skip: { en: 'Skip', kn: 'ಬಿಡಿ' },
  w_away: { en: '{d} away', kn: '{d} ದೂರ' },
  w_estTime: { en: 'About {n} min', kn: 'ಸುಮಾರು {n} ನಿಮಿಷ' },
  w_youEarn: { en: 'You earn', kn: 'ನಿಮ್ಮ ಗಳಿಕೆ' },
  w_whyYou: { en: 'Why this job', kn: 'ಈ ಕೆಲಸ ಏಕೆ' },
  w_jobsNear: { en: 'Jobs near you', kn: 'ನಿಮ್ಮ ಹತ್ತಿರದ ಕೆಲಸಗಳು' },
  w_noJobs: { en: 'No jobs right now. New ones appear when the ward publishes today’s plan.', kn: 'ಈಗ ಯಾವುದೇ ಕೆಲಸ ಇಲ್ಲ. ವಾರ್ಡ್ ಇಂದಿನ ಯೋಜನೆ ಪ್ರಕಟಿಸಿದಾಗ ಹೊಸ ಕೆಲಸ ಬರುತ್ತದೆ.' },
  w_current: { en: 'Current job', kn: 'ಈಗಿನ ಕೆಲಸ' },
  w_continue: { en: 'Continue', kn: 'ಮುಂದುವರಿಸಿ' },
  w_taken: { en: 'Someone else took this job', kn: 'ಈ ಕೆಲಸವನ್ನು ಬೇರೊಬ್ಬರು ತೆಗೆದುಕೊಂಡಿದ್ದಾರೆ' },

  w_step1: { en: 'Reach the spot', kn: 'ಸ್ಥಳ ತಲುಪಿ' },
  w_step2: { en: 'Before photo', kn: 'ಮೊದಲಿನ ಫೋಟೋ' },
  w_step3: { en: 'Clean up', kn: 'ಸ್ವಚ್ಛಗೊಳಿಸಿ' },
  w_step4: { en: 'After photo', kn: 'ನಂತರದ ಫೋಟೋ' },
  w_navigate: { en: 'Navigate', kn: 'ದಾರಿ ತೋರಿಸಿ' },
  w_distanceNow: { en: 'You are {d} from the spot', kn: 'ನೀವು ಸ್ಥಳದಿಂದ {d} ದೂರದಲ್ಲಿದ್ದೀರಿ' },
  w_insideZone: { en: 'You are at the spot', kn: 'ನೀವು ಸ್ಥಳದಲ್ಲಿದ್ದೀರಿ' },
  w_needZone: { en: 'Photos work only within {n} m of the spot', kn: 'ಸ್ಥಳದ {n} ಮೀ ಒಳಗೆ ಮಾತ್ರ ಫೋಟೋ ತೆಗೆಯಬಹುದು' },
  w_takeBefore: { en: 'Take before photo', kn: 'ಮೊದಲಿನ ಫೋಟೋ ತೆಗೆಯಿರಿ' },
  w_beforeHint: { en: 'Show the whole problem, from where you can stand again later', kn: 'ಪೂರ್ತಿ ಸಮಸ್ಯೆ ಕಾಣುವಂತೆ, ನಂತರ ಮತ್ತೆ ನಿಲ್ಲಬಹುದಾದ ಜಾಗದಿಂದ ತೆಗೆಯಿರಿ' },
  w_afterHint: { en: 'Stand where you took the before photo', kn: 'ಮೊದಲಿನ ಫೋಟೋ ತೆಗೆದ ಜಾಗದಲ್ಲೇ ನಿಲ್ಲಿ' },
  w_checklist: { en: 'Before you finish', kn: 'ಮುಗಿಸುವ ಮೊದಲು' },
  w_c1: { en: 'Wearing gloves and mask', kn: 'ಕೈಗವಸು ಮತ್ತು ಮಾಸ್ಕ್ ಧರಿಸಿದ್ದೇನೆ' },
  w_c2: { en: 'Wet and dry waste kept separate', kn: 'ಹಸಿ ಮತ್ತು ಒಣ ಕಸ ಬೇರೆ ಮಾಡಿದ್ದೇನೆ' },
  w_c3: { en: 'Waste taken to the collection point', kn: 'ಕಸವನ್ನು ಸಂಗ್ರಹ ಕೇಂದ್ರಕ್ಕೆ ತಲುಪಿಸಿದ್ದೇನೆ' },
  w_takeAfter: { en: 'Take after photo', kn: 'ನಂತರದ ಫೋಟೋ ತೆಗೆಯಿರಿ' },
  w_retakeAfter: { en: 'Retake after photo', kn: 'ನಂತರದ ಫೋಟೋ ಮತ್ತೆ ತೆಗೆಯಿರಿ' },
  w_sending: { en: 'Uploading photo…', kn: 'ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ…' },
  w_outside: { en: 'You are {d} from the spot. Move closer and try again.', kn: 'ನೀವು ಸ್ಥಳದಿಂದ {d} ದೂರದಲ್ಲಿದ್ದೀರಿ. ಹತ್ತಿರ ಹೋಗಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' },
  w_beforeSaved: { en: 'Before photo saved', kn: 'ಮೊದಲಿನ ಫೋಟೋ ಉಳಿಸಲಾಗಿದೆ' },

  w_verifying: { en: 'Checking your work', kn: 'ನಿಮ್ಮ ಕೆಲಸ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ' },
  w_verifyingSub: { en: 'Payment is released only when every check passes', kn: 'ಎಲ್ಲಾ ಪರಿಶೀಲನೆ ಪಾಸ್ ಆದರೆ ಮಾತ್ರ ಹಣ ಬಿಡುಗಡೆ' },
  layer_geofence: { en: 'At the right place', kn: 'ಸರಿಯಾದ ಸ್ಥಳದಲ್ಲಿ' },
  layer_reuse: { en: 'New photo, not reused', kn: 'ಹೊಸ ಫೋಟೋ, ಹಳೆಯದಲ್ಲ' },
  layer_same_scene: { en: 'Same scene as before photo', kn: 'ಮೊದಲಿನ ಫೋಟೋದ ಅದೇ ಜಾಗ' },
  layer_clean: { en: 'Waste is gone', kn: 'ಕಸ ತೆಗೆಯಲಾಗಿದೆ' },
  layer_ai_judgement: { en: 'Final AI check', kn: 'ಅಂತಿಮ AI ಪರಿಶೀಲನೆ' },
  w_paid: { en: 'Payment sent', kn: 'ಹಣ ಕಳುಹಿಸಲಾಗಿದೆ' },
  w_paidTo: { en: 'to your UPI · {ref}', kn: 'ನಿಮ್ಮ UPIಗೆ · {ref}' },
  w_review: { en: 'Sent for a person to check', kn: 'ವ್ಯಕ್ತಿಯ ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ' },
  w_reviewSub: { en: 'You will be paid as soon as it is approved', kn: 'ಅನುಮೋದನೆಯಾದ ತಕ್ಷಣ ಹಣ ಸಿಗುತ್ತದೆ' },
  w_rejected: { en: 'Not accepted yet', kn: 'ಇನ್ನೂ ಸ್ವೀಕಾರವಾಗಿಲ್ಲ' },
  w_rejectedSub: { en: 'No payment for this photo. Fix the reason below and take the after photo again.', kn: 'ಈ ಫೋಟೋಗೆ ಹಣ ಇಲ್ಲ. ಕೆಳಗಿನ ಕಾರಣ ಸರಿಪಡಿಸಿ, ನಂತರದ ಫೋಟೋ ಮತ್ತೆ ತೆಗೆಯಿರಿ.' },
  w_residentsRate: { en: 'Nearby residents will confirm the spot is clean. If not, you redo it free within 7 days.', kn: 'ಹತ್ತಿರದ ನಿವಾಸಿಗಳು ಸ್ವಚ್ಛತೆ ಖಚಿತಪಡಿಸುತ್ತಾರೆ. ಇಲ್ಲದಿದ್ದರೆ 7 ದಿನಗಳಲ್ಲಿ ಉಚಿತವಾಗಿ ಮತ್ತೆ ಮಾಡಬೇಕು.' },
  w_backToJobs: { en: 'Back to jobs', kn: 'ಕೆಲಸಗಳಿಗೆ ಹಿಂತಿರುಗಿ' },

  w_earningsTitle: { en: 'Earnings', kn: 'ಗಳಿಕೆ' },
  w_paidJobs: { en: 'Paid jobs', kn: 'ಹಣ ಸಿಕ್ಕ ಕೆಲಸಗಳು' },
  w_noEarnings: { en: 'Finished jobs and payments show up here.', kn: 'ಮುಗಿದ ಕೆಲಸ ಮತ್ತು ಪಾವತಿಗಳು ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.' },
  w_verified: { en: 'ID verified', kn: 'ಗುರುತು ಪರಿಶೀಲಿಸಲಾಗಿದೆ' },
  w_insured: { en: 'Accident insurance active', kn: 'ಅಪಘಾತ ವಿಮೆ ಸಕ್ರಿಯ' },
  w_partner: { en: 'SariMaadi partner', kn: 'ಸರಿಮಾಡಿ ಪಾಲುದಾರ' },
  w_language: { en: 'App language', kn: 'ಆ್ಯಪ್ ಭಾಷೆ' },
} satisfies Record<string, Record<Lang, string>>

export type StringKey = keyof typeof strings

type T = (key: StringKey, vars?: Record<string, string | number>) => string

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: T } | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('sarimaadi.lang') as Lang) || 'en')
  const setLang = (l: Lang) => {
    localStorage.setItem('sarimaadi.lang', l)
    document.documentElement.lang = l
    setLangState(l)
  }
  const t: T = (key, vars) => {
    let s: string = strings[key][lang]
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
    return s
  }
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>
}

export function useT() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useT outside LangProvider')
  return ctx
}

export const typeKey = (t: IncidentType) => `type_${t}` as StringKey
export const layerKey = (l: string) => `layer_${l}` as StringKey
export const statusKey = (s: IncidentStatus) => `status_${s}` as StringKey
