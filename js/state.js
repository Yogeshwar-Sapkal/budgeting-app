/**
 * Application state, defaults, and localStorage persistence.
 */

const STORAGE_KEY = "weeklyBudget_v1";

export const DEFAULT_SETTINGS = {
  weeklyPay: 1400,
  monthlyRent: 1000,
  monthlyPath: 131.5,
  subwayCap: 35,
  rentMode: "accurate",
  prioritiesPct: 50,
  essentialsPct: 17.14,
  groceriesSharePct: 60,
  vibePct: 10,
};

export function createDefaultState() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    ui: {
      paycheckVisible: false,
      theme: "dark",
    },
    tracker: {
      vibeRemaining: null,
      expenses: [],
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      ui: {
        paycheckVisible: Boolean(parsed.ui?.paycheckVisible),
        theme: parsed.ui?.theme === "light" ? "light" : "dark",
      },
      tracker: {
        vibeRemaining: parsed.tracker?.vibeRemaining ?? null,
        expenses: Array.isArray(parsed.tracker?.expenses)
          ? parsed.tracker.expenses
          : [],
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* quota or private mode */
  }
}

export function updateSettings(state, partial) {
  state.settings = { ...state.settings, ...partial };
  saveState(state);
  return state;
}

export function syncVibeBaseline(state, vibeAmount) {
  if (state.tracker.vibeRemaining === null) {
    state.tracker.vibeRemaining = vibeAmount;
  }
  return state;
}

export function resetWeek(state, vibeAmount) {
  state.tracker.vibeRemaining = vibeAmount;
  state.tracker.expenses = [];
  saveState(state);
  return state;
}
