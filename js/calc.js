/**
 * Pure calculation functions for weekly budgeting.
 */

export function weeklyRent(monthlyRent, rentMode) {
  if (rentMode === "simple") {
    return monthlyRent / 4;
  }
  return (monthlyRent * 12) / 52;
}

export function weeklyPath(monthlyPath) {
  return (monthlyPath * 12) / 52;
}

export function computeAll(settings) {
  const {
    weeklyPay,
    monthlyRent,
    monthlyPath,
    subwayCap,
    rentMode,
    prioritiesPct,
    essentialsPct,
    groceriesSharePct = 60,
    vibePct,
  } = settings;

  const rent = weeklyRent(monthlyRent, rentMode);
  const path = weeklyPath(monthlyPath);
  const travel = path + subwayCap;
  const fixedWeekly = rent + travel;
  const remainingCapital = weeklyPay - fixedWeekly;

  const priorities$ = remainingCapital * (prioritiesPct / 100);
  const essentials$ = remainingCapital * (essentialsPct / 100);
  const groceriesShare = Math.min(100, Math.max(0, groceriesSharePct));
  const groceries$ = essentials$ * (groceriesShare / 100);
  const utilities$ = essentials$ - groceries$;
  const vibe$ = remainingCapital * (vibePct / 100);

  const allocationPctSum = prioritiesPct + essentialsPct + vibePct;
  const allocatedFromRemaining = priorities$ + essentials$ + vibe$;
  const unallocated$ = Math.max(0, remainingCapital - allocatedFromRemaining);

  const pctOfPay = (amount) => (weeklyPay > 0 ? (amount / weeklyPay) * 100 : 0);

  const chartSegments = [
    { key: "fixed", label: "Fixed Costs", amount: fixedWeekly, color: "#6366f1" },
    { key: "priorities", label: "Financial Priorities", amount: priorities$, color: "#10b981" },
    { key: "essentials", label: "Variable Essentials", amount: essentials$, color: "#f59e0b" },
    { key: "vibe", label: "Flexible Spending", amount: vibe$, color: "#8b5cf6" },
  ];

  if (unallocated$ > 0.01) {
    chartSegments.push({
      key: "unallocated",
      label: "Unallocated",
      amount: unallocated$,
      color: "#52525b",
    });
  }

  const warnings = [];
  if (fixedWeekly > weeklyPay) {
    warnings.push("Fixed weekly costs exceed your paycheck.");
  }
  if (allocationPctSum > 100) {
    warnings.push(
      `Allocation percentages total ${allocationPctSum.toFixed(1)}% (over 100% of remaining capital).`
    );
  }

  return {
    weeklyRent: rent,
    weeklyPath: path,
    fixedWeekly,
    remainingCapital,
    buckets: {
      priorities: {
        amount: priorities$,
        pctOfRemaining: prioritiesPct,
        pctOfPaycheck: pctOfPay(priorities$),
      },
      essentials: {
        amount: essentials$,
        pctOfRemaining: essentialsPct,
        pctOfPaycheck: pctOfPay(essentials$),
        groceries: {
          amount: groceries$,
          pctOfPaycheck: pctOfPay(groceries$),
        },
        utilities: {
          amount: utilities$,
          pctOfPaycheck: pctOfPay(utilities$),
        },
        groceriesSharePct: groceriesShare,
      },
      vibe: {
        amount: vibe$,
        pctOfRemaining: vibePct,
        pctOfPaycheck: pctOfPay(vibe$),
      },
    },
    allocationPctSum,
    unallocated$,
    chartSegments,
    warnings,
    fixedBreakdown: {
      rent,
      travel,
      path,
      subway: subwayCap,
    },
  };
}

export function formatMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}
