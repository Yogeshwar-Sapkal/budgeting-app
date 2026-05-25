/**
 * Flexible spending tracker: subtract expenses, reset week.
 */

import { saveState } from "./state.js";

export function subtractExpense(state, label, amount) {
  const trimmed = (label || "").trim() || "Expense";
  const amt = Number(amount);

  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, error: "Enter a valid amount greater than zero." };
  }

  const remaining = state.tracker.vibeRemaining ?? 0;
  if (amt > remaining + 0.001) {
    return { ok: false, error: "Amount exceeds your remaining vibe allowance." };
  }

  state.tracker.vibeRemaining = Math.max(0, remaining - amt);
  state.tracker.expenses.unshift({
    id: crypto.randomUUID?.() ?? String(Date.now()),
    label: trimmed,
    amount: amt,
    timestamp: Date.now(),
  });

  saveState(state);
  return { ok: true };
}

export function getVibeRemaining(state, vibeBaseline) {
  if (state.tracker.vibeRemaining === null) {
    return vibeBaseline;
  }
  return state.tracker.vibeRemaining;
}
