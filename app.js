/* ============================================================
   APP.JS — Our Training Tracker
   Plain JavaScript, no frameworks, no build step.
   All data lives in localStorage under the key "trainingTrackerData".

   File structure:
   1.  DATA SCHEMA & DEFAULTS
   2.  STORAGE — load / save helpers
   3.  DATE UTILITIES
   4.  PROFILE HELPERS
   5.  NAVIGATION
   6.  HOME SCREEN
   7.  ACHIEVEMENT LOGIC
   8.  WEIGHTS PANEL
   9.  QUICK ACTIVITY PANEL (Yoga / BJJ / Cardio)
  10.  CALENDAR SCREEN
  11.  HISTORY SCREEN
  12.  SETTINGS SCREEN
  13.  EXERCISE TEMPLATE PANEL
  14.  CONFIRM DIALOG
  15.  TOAST
  16.  SERVICE WORKER REGISTRATION
  17.  ICON GENERATION (canvas → PNG)
  18.  BOOT
   ============================================================ */


/* ════════════════════════════════════════════════════════════
   1. DATA SCHEMA & DEFAULTS
   ════════════════════════════════════════════════════════════ */

/* The key used to read/write from localStorage */
const STORAGE_KEY = "trainingTrackerData";

/**
 * Returns a fresh, empty data object with sensible defaults.
 * Used the very first time the app runs on a new device.
 */
function getDefaultData() {
  return {
    version: 1,
    selectedProfileId: "begum",

    profiles: {
      begum: {
        name: "Begüm",
        weeklyTarget: 3,
        /* pushPullIndex: even = next session is Push; odd = Pull */
        pushPullIndex: 0,
        templates: {
          push: [
            { id: uid(), name: "Bench Press",        sets: 4, reps: 8  },
            { id: uid(), name: "Overhead Press",     sets: 3, reps: 10 },
            { id: uid(), name: "Incline Dumbbell",   sets: 3, reps: 10 },
            { id: uid(), name: "Tricep Pushdown",    sets: 3, reps: 12 },
            { id: uid(), name: "Lateral Raise",      sets: 3, reps: 15 }
          ],
          pull: [
            { id: uid(), name: "Lat Pulldown",       sets: 4, reps: 8  },
            { id: uid(), name: "Seated Cable Row",   sets: 3, reps: 10 },
            { id: uid(), name: "Face Pull",          sets: 3, reps: 15 },
            { id: uid(), name: "Bicep Curl",         sets: 3, reps: 12 },
            { id: uid(), name: "Hammer Curl",        sets: 3, reps: 12 }
          ]
        },
        trainingDays: []
      },

      ozan: {
        name: "Ozan",
        weeklyTarget: 4,
        pushPullIndex: 0,
        templates: {
          push: [
            { id: uid(), name: "Bench Press",        sets: 5, reps: 5  },
            { id: uid(), name: "Overhead Press",     sets: 4, reps: 6  },
            { id: uid(), name: "Incline Dumbbell",   sets: 3, reps: 8  },
            { id: uid(), name: "Dips",               sets: 3, reps: 10 },
            { id: uid(), name: "Tricep Extension",   sets: 3, reps: 12 }
          ],
          pull: [
            { id: uid(), name: "Deadlift",           sets: 3, reps: 5  },
            { id: uid(), name: "Pull-Up",            sets: 4, reps: 6  },
            { id: uid(), name: "Barbell Row",        sets: 4, reps: 8  },
            { id: uid(), name: "Face Pull",          sets: 3, reps: 15 },
            { id: uid(), name: "Barbell Curl",       sets: 3, reps: 10 }
          ]
        },
        trainingDays: []
      }
    }
  };
}

/* ════════════════════════════════════════════════════════════
   2. STORAGE — load / save helpers
   ════════════════════════════════════════════════════════════ */

/** The live data object — everything reads from and writes to this. */
let appData = null;

/**
 * Reads the stored JSON from localStorage.
 * If nothing is stored yet, initialises with defaults.
 */
function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      appData = JSON.parse(raw);
    } catch (e) {
      /* Corrupt data: start fresh */
      appData = getDefaultData();
    }
  } else {
    appData = getDefaultData();
  }
}

/**
 * Writes the entire appData object back to localStorage as JSON.
 * Call this after every mutation.
 */
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

/* ════════════════════════════════════════════════════════════
   3. DATE UTILITIES
   ════════════════════════════════════════════════════════════ */

/**
 * Returns today's date as "YYYY-MM-DD" in LOCAL time.
 * Using local time avoids the UTC-midnight timezone bug.
 */
function todayStr() {
  const d = new Date();
  return localDateStr(d);
}

/** Converts a Date object to "YYYY-MM-DD" using local time. */
function localDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Parses a "YYYY-MM-DD" string into a local-time Date object. */
function parseDate(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Returns the Monday of the week containing the given Date.
 * ISO weeks start on Monday.
 */
function weekStart(d) {
  const copy = new Date(d);
  const dow = copy.getDay(); /* 0=Sun … 6=Sat */
  const diff = (dow === 0) ? -6 : 1 - dow; /* shift to Monday */
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** Returns the Sunday of the week containing the given Date. */
function weekEnd(d) {
  const start = weekStart(d);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return end;
}

/**
 * Returns a human-readable month name and year.
 * e.g. "July 2026"
 */
function monthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric"
  });
}

/**
 * Short day names for the calendar header row.
 * Starts on Monday to match ISO weeks.
 */
const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month names for history date display */
const MONTHS_SHORT = [
  "Jan","Feb","Mar","Apr","May","Jun",
  "Jul","Aug","Sep","Oct","Nov","Dec"
];

/** Formats "YYYY-MM-DD" as a human-readable string like "Mon 21 Jul 2026" */
function formatDateLong(str) {
  const d = parseDate(str);
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

/* ════════════════════════════════════════════════════════════
   4. PROFILE HELPERS
   ════════════════════════════════════════════════════════════ */

/** Returns the currently selected profile object. */
function currentProfile() {
  return appData.profiles[appData.selectedProfileId];
}

/**
 * Finds a training day by date string within the active profile.
 * Returns the day object, or undefined if not found.
 */
function findDayByDate(dateStr) {
  return currentProfile().trainingDays.find((d) => d.date === dateStr);
}

/**
 * Returns the set of unique training dates for the active profile
 * as a Set of "YYYY-MM-DD" strings.
 */
function trainingDateSet() {
  return new Set(currentProfile().trainingDays.map((d) => d.date));
}

/**
 * Returns an array of dates (YYYY-MM-DD) that were active training
 * days within the given Monday–Sunday week.
 */
function trainingDaysInWeek(monDate) {
  const sunDate = weekEnd(monDate);
  const monStr = localDateStr(monDate);
  const sunStr = localDateStr(sunDate);
  return currentProfile().trainingDays
    .map((d) => d.date)
    .filter((s) => s >= monStr && s <= sunStr);
}

/**
 * Counts the "perfect week" streak ending in the most recently
 * completed week. A perfect week = unique training days >= weeklyTarget.
 * Counts backwards from the last full week that is NOT the current week.
 */
function calcPerfectWeekStreak() {
  const profile = currentProfile();
  const target  = profile.weeklyTarget;
  const today   = new Date();

  /* Start from the Monday of the PREVIOUS complete week */
  let cursor = weekStart(today);
  cursor.setDate(cursor.getDate() - 7); /* go back one full week */

  let streak = 0;
  /* Check up to 52 weeks back to avoid infinite loop */
  for (let i = 0; i < 52; i++) {
    const daysInWeek = trainingDaysInWeek(cursor);
    const uniqueDays = new Set(daysInWeek).size;
    if (uniqueDays >= target) {
      streak++;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Returns true if every ISO week that overlaps the given month
 * had at least `target` training days.
 * "Overlaps" means the week contains at least one day in the month.
 */
function wasMonthPerfect(year, month) {
  const profile = currentProfile();
  const target  = profile.weeklyTarget;

  /* Collect all Mondays of weeks that overlap this month */
  const mondays = [];
  const firstDay = new Date(year, month, 1);
  const lastDay  = new Date(year, month + 1, 0);

  /* Find the first Monday at or before the 1st of the month */
  let cursor = weekStart(firstDay);

  while (cursor <= lastDay) {
    /* Only include weeks that have at least 1 day in the month */
    const wEnd = weekEnd(cursor);
    if (wEnd >= firstDay) {
      mondays.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 7);
  }

  if (mondays.length === 0) return false;

  return mondays.every((mon) => {
    const days = trainingDaysInWeek(mon);
    return new Set(days).size >= target;
  });
}

/* ════════════════════════════════════════════════════════════
   5. NAVIGATION
   ════════════════════════════════════════════════════════════ */

/** All screen IDs in tab order */
const SCREENS = ["home", "calendar", "history", "settings"];

/**
 * Switches to the requested screen and updates the nav bar.
 * Also refreshes the screen's content.
 */
function navigateTo(screenId) {
  /* Deactivate all screens */
  SCREENS.forEach((id) => {
    document.getElementById(`screen-${id}`).classList.remove("active");
    document.getElementById(`nav-${id}`).classList.remove("active");
  });

  /* Activate the requested screen */
  document.getElementById(`screen-${screenId}`).classList.add("active");
  document.getElementById(`nav-${screenId}`).classList.add("active");

  /* Refresh content for the newly shown screen */
  switch (screenId) {
    case "home":     renderHome();     break;
    case "calendar": renderCalendar(); break;
    case "history":  renderHistory();  break;
    case "settings": renderSettings(); break;
  }
}

/** Wires the bottom nav buttons. */
function initNavigation() {
  SCREENS.forEach((id) => {
    document.getElementById(`nav-${id}`).addEventListener("click", () => {
      navigateTo(id);
    });
  });
}

/* ════════════════════════════════════════════════════════════
   6. HOME SCREEN
   ════════════════════════════════════════════════════════════ */

/** Renders all dynamic content on the Home screen. */
function renderHome() {
  renderProfileSwitcher();
  renderWeeklyProgress();
  renderNextSession();
  renderAchievementCard();
}

/** Highlights the active profile button. */
function renderProfileSwitcher() {
  document.querySelectorAll(".profile-btn").forEach((btn) => {
    const isActive = btn.dataset.profile === appData.selectedProfileId;
    btn.classList.toggle("active", isActive);
  });
}

/** Updates the weekly progress card with current week stats. */
function renderWeeklyProgress() {
  const profile = currentProfile();
  const target  = profile.weeklyTarget;
  const today   = new Date();
  const mon     = weekStart(today);
  const sun     = weekEnd(today);

  /* Count unique training days this week */
  const daysThisWeek  = trainingDaysInWeek(mon);
  const uniqueCount   = new Set(daysThisWeek).size;
  const pct           = Math.min(100, Math.round((uniqueCount / target) * 100));

  /* Labels */
  document.getElementById("weekly-days-label").textContent =
    `${uniqueCount} / ${target} days`;

  document.getElementById("weekly-progress-bar").style.width = `${pct}%`;

  document.getElementById("weekly-dates-label").textContent =
    `${mon.toLocaleDateString("en-GB",{day:"numeric",month:"short"})} – ` +
    `${sun.toLocaleDateString("en-GB",{day:"numeric",month:"short"})}`;

  /* Streak badge */
  const streak = calcPerfectWeekStreak();
  const badgeEl = document.getElementById("weekly-streak-badge");
  if (streak > 0) {
    badgeEl.style.display = "inline-flex";
    document.getElementById("streak-count").textContent = streak;
  } else {
    badgeEl.style.display = "none";
  }
}

/** Shows which Push or Pull program comes next. */
function renderNextSession() {
  const profile  = currentProfile();
  const isPush   = (profile.pushPullIndex % 2 === 0);
  const label    = isPush ? "Push 💪" : "Pull 🔄";
  document.getElementById("next-session-value").textContent = label;
}

/** Wires profile switcher clicks. */
function initProfileSwitcher() {
  document.querySelectorAll(".profile-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      appData.selectedProfileId = btn.dataset.profile;
      saveData();
      renderHome();
    });
  });
}

/* ════════════════════════════════════════════════════════════
   7. ACHIEVEMENT LOGIC
   ════════════════════════════════════════════════════════════ */

/*
 * Achievement messages.
 * Each entry: [emoji, title, body].
 * Messages are chosen deterministically from the profile + period key
 * so the same card always appears for the same achievement period.
 */
const WEEK_MESSAGES = [
  ["🏆", "Perfect Week!", "You nailed every session. That consistency is what builds real results."],
  ["🔥", "On Fire!", "Full week complete. The grind is paying off — keep going!"],
  ["⚡", "Full Power!", "Target hit. You're building something great, week by week."],
  ["💪", "Crushed It!", "Every session ticked off. Strength comes from showing up — and you did."],
  ["🌟", "Unstoppable!", "Another perfect week. Your future self will thank you for today."],
  ["🎯", "Bullseye!", "Right on target. Consistency like this is rarer than talent."],
  ["🚀", "Launching!", "Perfect week achieved. Momentum is building — don't stop now."],
  ["✨", "Brilliant Week!", "You did what most people don't. Every rep counted this week."]
];

const MONTH_MESSAGES = [
  ["🏅", "Perfect Month!", "Every single week hit — this is what a real training block looks like."],
  ["🌙", "Month Mastered!", "Not one week missed. Your discipline this month is exceptional."],
  ["🦁", "Relentless!", "A whole month of perfect weeks. That's the mark of a serious athlete."],
  ["🎖️", "Elite Month!", "Full month complete. This level of consistency is truly rare."],
  ["🔮", "Future Champion!", "Month perfected. The results you're after are already on their way."]
];

/**
 * Picks a message index deterministically from a seed string.
 * Same seed → always the same message index.
 */
function stableMessageIndex(seed, listLength) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash) % listLength;
}

/**
 * Returns the ISO week number for a given Date.
 * Used to build the achievement seed string.
 */
function isoWeekNumber(d) {
  const tmp = new Date(d);
  tmp.setHours(0, 0, 0, 0);
  tmp.setDate(tmp.getDate() + 4 - (tmp.getDay() || 7));
  const yearStart = new Date(tmp.getFullYear(), 0, 1);
  return Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
}

/**
 * Checks for a perfect previous week or previous month and updates
 * the achievement card. The card is hidden when neither qualifies.
 */
function renderAchievementCard() {
  const card      = document.getElementById("achievement-card");
  const today     = new Date();
  const profileId = appData.selectedProfileId;

  /* ── Check previous complete week ── */
  const prevMon = weekStart(today);
  prevMon.setDate(prevMon.getDate() - 7);
  const prevWeekDays   = trainingDaysInWeek(prevMon);
  const prevWeekUnique = new Set(prevWeekDays).size;
  const weekTarget     = currentProfile().weeklyTarget;
  const prevWeekPerfect = prevWeekUnique >= weekTarget;

  /* ── Check previous complete month ── */
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthPerfect = wasMonthPerfect(
    prevMonthDate.getFullYear(),
    prevMonthDate.getMonth()
  );

  /* ── Prefer the month message (higher achievement) ── */
  if (prevMonthPerfect) {
    const y = prevMonthDate.getFullYear();
    const m = prevMonthDate.getMonth();
    const seed  = `${profileId}-${y}-${m}`;
    const idx   = stableMessageIndex(seed, MONTH_MESSAGES.length);
    const [emoji, title, body] = MONTH_MESSAGES[idx];
    showAchievementCard(card, emoji, title, body, "#1e3a29");
    return;
  }

  if (prevWeekPerfect) {
    const weekNum = isoWeekNumber(prevMon);
    const seed    = `${profileId}-${prevMon.getFullYear()}-W${weekNum}`;
    const idx     = stableMessageIndex(seed, WEEK_MESSAGES.length);
    const [emoji, title, body] = WEEK_MESSAGES[idx];
    showAchievementCard(card, emoji, title, body, "#1a1e3a");
    return;
  }

  /* Nothing to show */
  card.style.display = "none";
}

/** Fills and shows the achievement card with provided content. */
function showAchievementCard(card, emoji, title, body, bgColor) {
  document.getElementById("achieve-emoji").textContent = emoji;
  document.getElementById("achieve-title").textContent = title;
  document.getElementById("achieve-body").textContent  = body;
  card.style.background = bgColor;
  card.style.border      = "1px solid rgba(255,255,255,0.08)";
  card.style.display     = "block";
}

/* ════════════════════════════════════════════════════════════
   8. WEIGHTS PANEL
   ════════════════════════════════════════════════════════════ */

/** The activity currently being logged via the quick panel */
let pendingActivity = null;

/** Opens the Weights logging panel. */
function openWeightsPanel() {
  const profile  = currentProfile();
  const isPush   = (profile.pushPullIndex % 2 === 0);
  const program  = isPush ? "push" : "pull";
  const label    = isPush ? "Push" : "Pull";
  const template = profile.templates[program];

  /* Set header content */
  document.getElementById("weights-panel-title").textContent = `Weights – ${label}`;
  document.getElementById("weights-panel-date").textContent  = formatDateLong(todayStr());
  document.getElementById("weights-program-badge").textContent = label;

  /* Render exercise rows */
  const list = document.getElementById("weights-exercises-list");
  list.innerHTML = "";

  if (template.length === 0) {
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon">📝</span>
      <p>No ${label} exercises set up yet.<br>Add some in Settings → ${label} Exercises.</p>
    </div>`;
  } else {
    template.forEach((ex) => {
      list.appendChild(buildExerciseRow(ex));
    });
  }

  /* Store which program this session uses */
  document.getElementById("panel-weights").dataset.program = program;

  /* Show panel */
  document.getElementById("panel-weights").classList.add("open");
}

/**
 * Builds one exercise input row for the weights panel.
 * Returns a DOM element.
 */
function buildExerciseRow(exercise) {
  const row = document.createElement("div");
  row.className   = "exercise-row";
  row.dataset.id  = exercise.id;
  row.dataset.name = exercise.name;

  row.innerHTML = `
    <div class="exercise-name">${exercise.name}</div>
    <div class="exercise-meta">${exercise.sets} sets × ${exercise.reps} reps</div>
    <div class="exercise-controls">
      <input
        class="weight-input"
        type="number"
        placeholder="kg"
        min="0"
        max="500"
        step="2.5"
        aria-label="${exercise.name} weight in kg"
      />
      <button class="result-btn" data-result="completed" aria-label="Mark completed">✓ Done</button>
      <button class="result-btn" data-result="failed"    aria-label="Mark failed">✗ Fail</button>
    </div>
  `;

  /* Toggle selected state on result buttons */
  row.querySelectorAll(".result-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      /* Deselect all buttons in this row first */
      row.querySelectorAll(".result-btn").forEach((b) => {
        b.classList.remove("selected-completed", "selected-failed");
      });
      /* Toggle on if not already selected; otherwise leave deselected */
      const cls = `selected-${btn.dataset.result}`;
      btn.classList.add(cls);
    });
  });

  return row;
}

/** Reads all exercise rows, saves the session, closes the panel. */
function saveWeightsSession() {
  const panel   = document.getElementById("panel-weights");
  const program = panel.dataset.program;

  /* Gather exercise results from the DOM */
  const exercises = [];
  panel.querySelectorAll(".exercise-row").forEach((row) => {
    const weightInput  = row.querySelector(".weight-input");
    const doneBtn      = row.querySelector('[data-result="completed"]');
    const failBtn      = row.querySelector('[data-result="failed"]');

    let result = "unmarked";
    if (doneBtn && doneBtn.classList.contains("selected-completed")) result = "completed";
    if (failBtn && failBtn.classList.contains("selected-failed"))     result = "failed";

    exercises.push({
      name:   row.dataset.name,
      sets:   currentProfile().templates[program].find(t => t.name === row.dataset.name)?.sets || 0,
      reps:   currentProfile().templates[program].find(t => t.name === row.dataset.name)?.reps || 0,
      weight: parseFloat(weightInput.value) || 0,
      result: result
    });
  });

  /* Build (or update) the training day */
  const today    = todayStr();
  const profile  = currentProfile();
  let   day      = findDayByDate(today);

  if (!day) {
    day = { id: uid(), date: today, activities: [], weightSession: null };
    profile.trainingDays.push(day);
  }

  /* Add "weights" to activities if not already there */
  if (!day.activities.includes("weights")) {
    day.activities.push("weights");
  }

  /* Record the weight session */
  day.weightSession = {
    program: program,
    exercises: exercises
  };

  /* Advance Push/Pull index for next time */
  profile.pushPullIndex++;

  saveData();
  closePanel("panel-weights");
  renderHome();
  showToast("Weights session saved! 💪");
}

/* ════════════════════════════════════════════════════════════
   9. QUICK ACTIVITY PANEL (Yoga / BJJ / Cardio)
   ════════════════════════════════════════════════════════════ */

const ACTIVITY_ICONS = {
  yoga:   "🧘",
  bjj:    "🥋",
  cardio: "🏃",
  weights:"🏋️"
};

const ACTIVITY_LABELS = {
  yoga:   "Yoga",
  bjj:    "BJJ",
  cardio: "Cardio",
  weights:"Weights"
};

/** Opens the quick-log panel for Yoga, BJJ, or Cardio. */
function openQuickPanel(activity) {
  pendingActivity = activity;
  const icon  = ACTIVITY_ICONS[activity]  || "🏃";
  const label = ACTIVITY_LABELS[activity] || activity;

  document.getElementById("quick-panel-title").textContent = label;
  document.getElementById("quick-panel-date").textContent  = formatDateLong(todayStr());
  document.getElementById("quick-panel-icon").textContent  = icon;

  /* Check if already logged today */
  const day = findDayByDate(todayStr());
  const alreadyLogged = day && day.activities.includes(activity);

  document.getElementById("quick-panel-msg").textContent = alreadyLogged
    ? `You already logged ${label} today. Save again to confirm.`
    : `Ready to log ${label} for today?`;

  document.getElementById("panel-quick").classList.add("open");
}

/** Saves the quick activity and closes the panel. */
function saveQuickActivity() {
  if (!pendingActivity) return;

  const today   = todayStr();
  const profile = currentProfile();
  let   day     = findDayByDate(today);

  if (!day) {
    day = { id: uid(), date: today, activities: [], weightSession: null };
    profile.trainingDays.push(day);
  }

  if (!day.activities.includes(pendingActivity)) {
    day.activities.push(pendingActivity);
  }

  saveData();
  closePanel("panel-quick");
  pendingActivity = null;
  renderHome();
  showToast(`${ACTIVITY_LABELS[pendingActivity] || "Session"} saved! ✅`);
}

/* ════════════════════════════════════════════════════════════
   10. CALENDAR SCREEN
   ════════════════════════════════════════════════════════════ */

/* Calendar state: which month/year is displayed */
let calYear  = new Date().getFullYear();
let calMonth = new Date().getMonth(); /* 0-indexed */
let calSelectedDate = null; /* "YYYY-MM-DD" or null */

/** Renders the full calendar grid for calYear / calMonth. */
function renderCalendar() {
  const grid      = document.getElementById("cal-grid");
  const todayDate = todayStr();
  const profile   = currentProfile();

  /* Update the month label */
  document.getElementById("cal-month-label").textContent = monthLabel(calYear, calMonth);

  grid.innerHTML = "";

  /* Render the day-name header row (Mon … Sun) */
  SHORT_DAYS.forEach((name) => {
    const cell = document.createElement("div");
    cell.className   = "cal-day-header";
    cell.textContent = name;
    grid.appendChild(cell);
  });

  /* First day of the month */
  const firstDay  = new Date(calYear, calMonth, 1);
  /* ISO day-of-week: Mon=0, Tue=1 … Sun=6 */
  const startDow  = (firstDay.getDay() + 6) % 7; /* shift from Sun=0 to Mon=0 */
  /* Last date number in the month */
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  /* Empty cells before day 1 */
  for (let i = 0; i < startDow; i++) {
    grid.appendChild(document.createElement("div")); /* blank */
  }

  /* Build a quick lookup of days that have training data */
  const trainingMap = {}; /* "YYYY-MM-DD" → day object */
  profile.trainingDays.forEach((d) => { trainingMap[d.date] = d; });

  /* Render each day cell */
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const cell    = document.createElement("div");
    cell.className   = "cal-cell";
    cell.textContent = d;
    cell.dataset.date = dateStr;

    /* Today highlight */
    if (dateStr === todayDate) cell.classList.add("today");

    /* Training colour logic */
    const day = trainingMap[dateStr];
    if (day) {
      const hasCardio  = day.activities.includes("cardio");
      const hasOther   = day.activities.some((a) => a !== "cardio");

      if (hasOther) {
        /* Any non-cardio activity → teal */
        cell.classList.add("has-training");
      } else if (hasCardio) {
        /* Cardio only → amber */
        cell.classList.add("cardio-only");
      }

      /* Star if cardio is present (alone or combined) */
      if (hasCardio) {
        const star = document.createElement("span");
        star.className   = "cal-star";
        star.textContent = "★";
        cell.appendChild(star);
      }
    }

    /* Selected state */
    if (dateStr === calSelectedDate) cell.classList.add("selected-day");

    /* Tap to show details */
    cell.addEventListener("click", () => {
      calSelectedDate = dateStr;
      renderCalendar();      /* re-render to update selection highlight */
      renderDayDetail(dateStr);
    });

    grid.appendChild(cell);
  }

  /* If a day is selected, show its details */
  if (calSelectedDate) {
    renderDayDetail(calSelectedDate);
  } else {
    document.getElementById("day-detail").innerHTML = "";
  }
}

/** Shows the detail card for the tapped calendar day. */
function renderDayDetail(dateStr) {
  const detail  = document.getElementById("day-detail");
  const profile = currentProfile();
  const day     = profile.trainingDays.find((d) => d.date === dateStr);

  if (!day) {
    detail.innerHTML = `
      <div class="card" style="text-align:center; color:var(--text-muted); font-size:0.85rem;">
        No training recorded for ${formatDateLong(dateStr)}.
      </div>`;
    return;
  }

  /* Build activity pills */
  const pillsHtml = day.activities.map((a) => `
    <span class="pill pill-${a}">${ACTIVITY_ICONS[a]} ${ACTIVITY_LABELS[a]}</span>
  `).join("");

  /* Weight session detail */
  let weightHtml = "";
  if (day.weightSession) {
    const ws       = day.weightSession;
    const program  = ws.program.charAt(0).toUpperCase() + ws.program.slice(1);
    const exRows   = ws.exercises.map((ex) => {
      const weightStr = ex.weight ? `${ex.weight} kg` : "–";
      const resultStr = ex.result !== "unmarked"
        ? `<span class="${ex.result === "completed" ? "text-success" : "text-danger"}">
             ${ex.result === "completed" ? "✓" : "✗"} ${ex.result}
           </span>`
        : '<span class="text-secondary">–</span>';
      return `<div class="flex-between mt-8">
        <span style="font-size:0.85rem">${ex.name}</span>
        <span style="font-size:0.82rem; color:var(--text-secondary)">${weightStr} &nbsp; ${resultStr}</span>
      </div>`;
    }).join("");

    weightHtml = `
      <div class="divider"></div>
      <div class="bold mb-8" style="font-size:0.85rem">🏋️ ${program} Program</div>
      ${exRows}
    `;
  }

  detail.innerHTML = `
    <div class="card">
      <div class="bold mb-8">${formatDateLong(dateStr)}</div>
      <div class="history-pills">${pillsHtml}</div>
      ${weightHtml}
    </div>`;
}

/** Wires the calendar month navigation arrows. */
function initCalendar() {
  document.getElementById("cal-prev").addEventListener("click", () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    calSelectedDate = null;
    renderCalendar();
  });

  document.getElementById("cal-next").addEventListener("click", () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    calSelectedDate = null;
    renderCalendar();
  });
}

/* ════════════════════════════════════════════════════════════
   11. HISTORY SCREEN
   ════════════════════════════════════════════════════════════ */

/** Renders the full history list, newest first. */
function renderHistory() {
  const list    = document.getElementById("history-list");
  const profile = currentProfile();

  /* Sort training days newest first */
  const sorted = [...profile.trainingDays].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  if (sorted.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📭</span>
        <p>No training sessions recorded yet.<br>Tap an activity on the Home screen to get started!</p>
      </div>`;
    return;
  }

  list.innerHTML = "";
  sorted.forEach((day) => {
    list.appendChild(buildHistoryItem(day));
  });
}

/**
 * Builds one history list item for a training day.
 * Returns a DOM element.
 */
function buildHistoryItem(day) {
  const d = parseDate(day.date);
  const dayNum   = d.getDate();
  const monthStr = MONTHS_SHORT[d.getMonth()];

  /* Activity pills */
  const pillsHtml = day.activities.map((a) =>
    `<span class="pill pill-${a}">${ACTIVITY_ICONS[a]} ${ACTIVITY_LABELS[a]}</span>`
  ).join("");

  /* Program label */
  let programHtml = "";
  if (day.weightSession) {
    const prog = day.weightSession.program;
    programHtml = `<div class="history-program">💪 ${prog.charAt(0).toUpperCase() + prog.slice(1)} program</div>`;
  }

  const item = document.createElement("div");
  item.className = "history-item";
  item.innerHTML = `
    <div class="history-date-col">
      <div class="history-date-day">${dayNum}</div>
      <div class="history-date-month">${monthStr}</div>
    </div>
    <div class="history-main">
      <div class="history-pills">${pillsHtml}</div>
      ${programHtml}
      <div class="history-actions">
        <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${day.id}">✏️ Edit</button>
        <button class="btn btn-danger btn-sm"    data-action="delete" data-id="${day.id}">🗑 Delete</button>
      </div>
    </div>
  `;

  /* Edit: open a panel pre-filled for this day (simplified: re-open quick panel) */
  item.querySelector('[data-action="edit"]').addEventListener("click", () => {
    openEditPanel(day.id);
  });

  /* Delete: confirm then remove */
  item.querySelector('[data-action="delete"]').addEventListener("click", () => {
    openConfirm(
      "Delete Session?",
      `Remove ${formatDateLong(day.date)}? This cannot be undone.`,
      () => deleteTrainingDay(day.id)
    );
  });

  return item;
}

/**
 * Deletes a training day by its ID.
 * Also decrements pushPullIndex if the day had a weights session
 * so the rotation stays correct.
 */
function deleteTrainingDay(id) {
  const profile = currentProfile();
  const idx     = profile.trainingDays.findIndex((d) => d.id === id);
  if (idx === -1) return;

  const day = profile.trainingDays[idx];

  /* If we're deleting a weights session, revert the push/pull counter */
  if (day.weightSession && profile.pushPullIndex > 0) {
    profile.pushPullIndex--;
  }

  profile.trainingDays.splice(idx, 1);
  saveData();
  renderHistory();
  showToast("Session deleted.");
}

/**
 * Opens a simple edit panel for an existing day.
 * Lets the user change which activities were logged.
 * The weights session exercises are NOT re-editable in this MVP
 * (too complex for a first version — re-logging replaces).
 */
function openEditPanel(id) {
  const profile = currentProfile();
  const day     = profile.trainingDays.find((d) => d.id === id);
  if (!day) return;

  /* Use the exercise panel to show a basic edit UI.
     We'll repurpose the exercise form panel as an "edit day" panel. */
  const panel = document.getElementById("panel-exercise-form");
  panel.dataset.editDayId = id;
  panel.dataset.mode      = "editDay";

  document.getElementById("exercise-form-title").textContent = `Edit ${formatDateLong(day.date)}`;

  /* Build checkboxes for activities */
  const body = panel.querySelector(".panel-body");
  body.innerHTML = `
    <p class="text-secondary mb-12">Toggle which activities were logged on this day.</p>
    ${["weights","yoga","bjj","cardio"].map((a) => `
      <label class="settings-row" style="cursor:pointer" for="edit-chk-${a}">
        <span class="settings-label">${ACTIVITY_ICONS[a]} ${ACTIVITY_LABELS[a]}</span>
        <input type="checkbox" id="edit-chk-${a}" value="${a}"
          ${day.activities.includes(a) ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--accent);" />
      </label>
    `).join("")}
    <div class="mt-16">
      <button class="btn btn-primary" id="edit-day-save-btn">Save Changes</button>
    </div>
  `;

  body.querySelector("#edit-day-save-btn").addEventListener("click", () => {
    const checked = ["weights","yoga","bjj","cardio"]
      .filter((a) => body.querySelector(`#edit-chk-${a}`)?.checked);

    day.activities = checked;

    /* If weights was unchecked and there was a session, handle push/pull */
    if (!checked.includes("weights") && day.weightSession) {
      day.weightSession = null;
      if (currentProfile().pushPullIndex > 0) {
        currentProfile().pushPullIndex--;
      }
    }

    saveData();
    closePanel("panel-exercise-form");
    renderHistory();
    showToast("Session updated.");
  });

  panel.classList.add("open");
}

/* ════════════════════════════════════════════════════════════
   12. SETTINGS SCREEN
   ════════════════════════════════════════════════════════════ */

/** Renders the full settings screen. */
function renderSettings() {
  renderWeeklyTargetSteppers();
  renderExerciseTemplates("push");
  renderExerciseTemplates("pull");
}

/** Updates the target stepper displays. */
function renderWeeklyTargetSteppers() {
  document.getElementById("begum-target-val").textContent =
    appData.profiles.begum.weeklyTarget;
  document.getElementById("ozan-target-val").textContent =
    appData.profiles.ozan.weeklyTarget;
}

/** Renders the exercise list for "push" or "pull" in settings. */
function renderExerciseTemplates(program) {
  const listEl  = document.getElementById(`${program}-template-list`);
  const profile = currentProfile();
  const list    = profile.templates[program];

  if (list.length === 0) {
    listEl.innerHTML = `<div class="text-secondary" style="padding:8px 0; font-size:0.85rem">
      No exercises yet. Tap Add below.
    </div>`;
    return;
  }

  listEl.innerHTML = "";
  list.forEach((ex) => {
    const row = document.createElement("div");
    row.className = "exercise-template-item";
    row.innerHTML = `
      <div style="flex:1">
        <div class="exercise-template-name">${ex.name}</div>
        <div class="exercise-template-meta">${ex.sets} sets × ${ex.reps} reps</div>
      </div>
      <button class="btn btn-secondary btn-sm btn-icon" data-action="edit-ex" title="Edit">✏️</button>
      <button class="btn btn-danger btn-sm btn-icon"    data-action="del-ex"  title="Delete">🗑</button>
    `;

    row.querySelector('[data-action="edit-ex"]').addEventListener("click", () => {
      openExerciseForm(program, ex.id);
    });

    row.querySelector('[data-action="del-ex"]').addEventListener("click", () => {
      openConfirm(
        "Delete Exercise?",
        `Remove "${ex.name}" from the ${program} template?`,
        () => deleteExerciseTemplate(program, ex.id)
      );
    });

    listEl.appendChild(row);
  });
}

/** Initialises all settings controls. */
function initSettings() {
  /* Weekly target steppers */
  const targets = [
    { profileId: "begum", valId: "begum-target-val", minusId: "begum-target-minus", plusId: "begum-target-plus" },
    { profileId: "ozan",  valId: "ozan-target-val",  minusId: "ozan-target-minus",  plusId: "ozan-target-plus"  }
  ];

  targets.forEach(({ profileId, valId, minusId, plusId }) => {
    document.getElementById(minusId).addEventListener("click", () => {
      const p = appData.profiles[profileId];
      if (p.weeklyTarget > 1) {
        p.weeklyTarget--;
        saveData();
        renderWeeklyTargetSteppers();
      }
    });
    document.getElementById(plusId).addEventListener("click", () => {
      const p = appData.profiles[profileId];
      if (p.weeklyTarget < 7) {
        p.weeklyTarget++;
        saveData();
        renderWeeklyTargetSteppers();
      }
    });
  });

  /* Add exercise buttons */
  document.getElementById("btn-add-push").addEventListener("click", () => {
    openExerciseForm("push", null);
  });
  document.getElementById("btn-add-pull").addEventListener("click", () => {
    openExerciseForm("pull", null);
  });

  /* Export */
  document.getElementById("btn-export").addEventListener("click", exportBackup);

  /* Import */
  document.getElementById("import-file-input").addEventListener("change", importBackup);

  /* Clear all */
  document.getElementById("btn-clear-all").addEventListener("click", () => {
    openConfirm(
      "Clear All Data?",
      "This will erase every training session and reset the app. This cannot be undone.",
      () => {
        localStorage.removeItem(STORAGE_KEY);
        appData = getDefaultData();
        saveData();
        navigateTo("home");
        showToast("All data cleared.");
      }
    );
  });
}

/* ════════════════════════════════════════════════════════════
   13. EXERCISE TEMPLATE PANEL
   ════════════════════════════════════════════════════════════ */

/**
 * Opens the exercise form panel.
 * If exerciseId is null, we're adding a new exercise.
 * If exerciseId is set, we're editing an existing one.
 */
function openExerciseForm(program, exerciseId) {
  const panel   = document.getElementById("panel-exercise-form");
  panel.dataset.mode = "exercise";
  panel.dataset.editDayId = "";

  document.getElementById("exercise-form-program").value = program;
  document.getElementById("exercise-form-id").value      = exerciseId || "";

  const isEditing = !!exerciseId;
  document.getElementById("exercise-form-title").textContent =
    isEditing ? "Edit Exercise" : `Add ${program.charAt(0).toUpperCase() + program.slice(1)} Exercise`;

  /* Rebuild the body back to the exercise form */
  const body = panel.querySelector(".panel-body");
  body.innerHTML = `
    <div class="form-group">
      <label class="form-label" for="exercise-name-input">Exercise Name</label>
      <input class="form-input" id="exercise-name-input" type="text" placeholder="e.g. Bench Press" />
    </div>
    <div class="form-group">
      <label class="form-label" for="exercise-sets-input">Sets</label>
      <input class="form-input" id="exercise-sets-input" type="number" min="1" max="10" value="4" />
    </div>
    <div class="form-group">
      <label class="form-label" for="exercise-reps-input">Reps</label>
      <input class="form-input" id="exercise-reps-input" type="number" min="1" max="30" value="8" />
    </div>
    <button class="btn btn-primary" id="exercise-form-save-btn">Save Exercise</button>
  `;

  if (isEditing) {
    /* Pre-fill with existing values */
    const profile  = currentProfile();
    const existing = profile.templates[program].find((e) => e.id === exerciseId);
    if (existing) {
      body.querySelector("#exercise-name-input").value = existing.name;
      body.querySelector("#exercise-sets-input").value = existing.sets;
      body.querySelector("#exercise-reps-input").value = existing.reps;
    }
  }

  /* Wire the save button */
  body.querySelector("#exercise-form-save-btn").addEventListener("click", () => {
    saveExerciseForm(program, exerciseId);
  });

  panel.classList.add("open");
}

/** Reads the exercise form and saves/updates the template. */
function saveExerciseForm(program, exerciseId) {
  const panel = document.getElementById("panel-exercise-form");
  const body  = panel.querySelector(".panel-body");

  const name = body.querySelector("#exercise-name-input").value.trim();
  const sets = parseInt(body.querySelector("#exercise-sets-input").value, 10);
  const reps = parseInt(body.querySelector("#exercise-reps-input").value, 10);

  if (!name) { showToast("Please enter an exercise name."); return; }
  if (isNaN(sets) || sets < 1) { showToast("Enter a valid number of sets."); return; }
  if (isNaN(reps) || reps < 1) { showToast("Enter a valid number of reps."); return; }

  const profile  = currentProfile();
  const template = profile.templates[program];

  if (exerciseId) {
    /* Editing existing */
    const ex = template.find((e) => e.id === exerciseId);
    if (ex) { ex.name = name; ex.sets = sets; ex.reps = reps; }
  } else {
    /* Adding new */
    template.push({ id: uid(), name, sets, reps });
  }

  saveData();
  closePanel("panel-exercise-form");
  renderExerciseTemplates(program);
  showToast(`Exercise ${exerciseId ? "updated" : "added"}.`);
}

/** Removes an exercise from a template. */
function deleteExerciseTemplate(program, exerciseId) {
  const profile  = currentProfile();
  const template = profile.templates[program];
  const idx      = template.findIndex((e) => e.id === exerciseId);
  if (idx !== -1) template.splice(idx, 1);
  saveData();
  renderExerciseTemplates(program);
  showToast("Exercise removed.");
}

/* ════════════════════════════════════════════════════════════
   BACKUP: EXPORT & IMPORT
   ════════════════════════════════════════════════════════════ */

/** Downloads the current appData as a JSON file. */
function exportBackup() {
  const json     = JSON.stringify(appData, null, 2);
  const blob     = new Blob([json], { type: "application/json" });
  const url      = URL.createObjectURL(blob);
  const date     = todayStr();
  const filename = `training-backup-${date}.json`;

  /* Create a temporary link and click it */
  const a  = document.createElement("a");
  a.href   = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("Backup exported.");
}

/** Reads a JSON file from the file input and restores data. */
function importBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      /* Basic validation */
      if (!parsed.profiles || !parsed.profiles.begum || !parsed.profiles.ozan) {
        showToast("Invalid backup file.");
        return;
      }
      openConfirm(
        "Restore Backup?",
        "This will replace all current data with the backup. Continue?",
        () => {
          appData = parsed;
          saveData();
          navigateTo("home");
          showToast("Backup restored! ✅");
        }
      );
    } catch (err) {
      showToast("Could not read file. Is it a valid JSON backup?");
    }
  };
  reader.readAsText(file);

  /* Reset the input so the same file can be re-imported */
  event.target.value = "";
}

/* ════════════════════════════════════════════════════════════
   14. CONFIRM DIALOG
   ════════════════════════════════════════════════════════════ */

let confirmCallback = null;

/** Opens the confirm dialog with the given question and callback. */
function openConfirm(title, message, onOk) {
  document.getElementById("confirm-title").textContent   = title;
  document.getElementById("confirm-message").textContent = message;
  confirmCallback = onOk;
  document.getElementById("confirm-dialog").classList.add("open");
}

/** Wires the confirm dialog buttons. */
function initConfirmDialog() {
  document.getElementById("confirm-ok-btn").addEventListener("click", () => {
    document.getElementById("confirm-dialog").classList.remove("open");
    if (confirmCallback) { confirmCallback(); confirmCallback = null; }
  });
  document.getElementById("confirm-cancel-btn").addEventListener("click", () => {
    document.getElementById("confirm-dialog").classList.remove("open");
    confirmCallback = null;
  });
}

/* ════════════════════════════════════════════════════════════
   PANEL HELPERS
   ════════════════════════════════════════════════════════════ */

/** Closes any full-screen panel by removing the "open" class. */
function closePanel(panelId) {
  document.getElementById(panelId).classList.remove("open");
}

/** Wires all panel close buttons. */
function initPanels() {
  /* Weights panel */
  document.getElementById("weights-close-btn").addEventListener("click", () => {
    closePanel("panel-weights");
  });
  document.getElementById("weights-save-btn").addEventListener("click", saveWeightsSession);

  /* Quick panel */
  document.getElementById("quick-close-btn").addEventListener("click", () => {
    closePanel("panel-quick");
    pendingActivity = null;
  });
  document.getElementById("quick-save-btn").addEventListener("click", saveQuickActivity);

  /* Exercise form panel */
  document.getElementById("exercise-form-close-btn").addEventListener("click", () => {
    closePanel("panel-exercise-form");
  });
}

/** Wires the four large activity buttons on the Home screen. */
function initActivityButtons() {
  document.querySelectorAll(".activity-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const activity = btn.dataset.activity;
      if (activity === "weights") {
        openWeightsPanel();
      } else {
        openQuickPanel(activity);
      }
    });
  });
}

/* ════════════════════════════════════════════════════════════
   15. TOAST
   ════════════════════════════════════════════════════════════ */

let toastTimer = null;

/**
 * Shows a brief notification at the bottom of the screen.
 * Automatically disappears after 2.5 seconds.
 */
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

/* ════════════════════════════════════════════════════════════
   16. SERVICE WORKER REGISTRATION
   ════════════════════════════════════════════════════════════ */

/** Registers the service worker for offline support. */
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js").catch((err) => {
      /* Registration failure is non-fatal — the app still works online */
      console.warn("Service worker registration failed:", err);
    });
  }
}

/* ════════════════════════════════════════════════════════════
   17. ICON GENERATION
   Creates canvas-based PNG icons (192×192 and 512×512)
   and stores them as data URLs.
   ════════════════════════════════════════════════════════════ */

/**
 * Draws a simple training icon on a canvas and returns a data URL.
 * This eliminates the need for an external icon.png file.
 */
function drawIcon(size) {
  const canvas = document.createElement("canvas");
  canvas.width  = size;
  canvas.height = size;
  const ctx     = canvas.getContext("2d");

  /* Background: deep purple */
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#1a0a4a");
  grad.addColorStop(1, "#0f1117");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.22);
  ctx.fill();

  /* Dumbbell emoji / text */
  ctx.fillStyle = "#ffffff";
  ctx.font = `${size * 0.5}px serif`;
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🏋️", size / 2, size / 2);

  return canvas.toDataURL("image/png");
}

/* ════════════════════════════════════════════════════════════
   UTILITY: UID
   Generates a simple unique ID for records.
   ════════════════════════════════════════════════════════════ */

/** Returns a pseudo-random string suitable for use as a record ID. */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ════════════════════════════════════════════════════════════
   18. BOOT — runs when the DOM is ready
   ════════════════════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
  /* Step 1: Load or initialise data */
  loadData();

  /* Step 2: Wire all interactive elements */
  initNavigation();
  initProfileSwitcher();
  initCalendar();
  initSettings();
  initPanels();
  initActivityButtons();
  initConfirmDialog();

  /* Step 3: Render the default Home screen */
  renderHome();

  /* Step 4: Register service worker for offline support */
  registerServiceWorker();

  /* Step 5: Generate icons so the manifest can reference them
     (for GitHub Pages, we instead just embed icons as data URLs
      and update apple-touch-icon dynamically) */
  try {
    const icon192 = drawIcon(192);
    const icon512 = drawIcon(512);

    /* Update apple-touch-icon meta tag dynamically */
    const appleIconLink = document.querySelector('link[rel="apple-touch-icon"]');
    if (appleIconLink) appleIconLink.href = icon192;
  } catch (e) {
    /* Canvas may be blocked in some privacy modes; non-fatal */
    console.warn("Icon generation skipped:", e);
  }
});
