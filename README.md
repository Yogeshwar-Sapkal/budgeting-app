# Weekly Budget App

A self-contained weekly budgeting dashboard for paycheck-cycle planning with aggressive debt/savings allocation, fixed-cost conversions, and a real-time flexible spending tracker.

## Quick start

Open [`index.html`](index.html) in any modern browser, or serve locally:

```bash
npx serve .
# or: python -m http.server 8080
```

Then visit `http://localhost:3000` (or the port shown).

## Features

- **Editable inputs**: weekly pay, monthly rent/PATH, subway cap, rent conversion mode, allocation percentages
- **Live calculations**: monthly → weekly conversions, fixed costs, remaining capital, three spending buckets
- **Dual context**: bucket targets from **remaining capital**; UI also shows **% of paycheck**
- **Dashboard**: net pay, fixed costs, leftover capital
- **Visual breakdown**: stacked paycheck bar + doughnut chart (Chart.js)
- **Vibe tracker**: log expenses, subtract from allowance, **Reset Week**
- **Persistence**: all settings and tracker state in `localStorage` (`weeklyBudget_v1`)
- **Themes**: light / dark mode toggle in the header (saved with your preferences)

## Default math (accurate rent mode)

| Input | Value |
|-------|-------|
| Weekly pay | $1,400 |
| Monthly rent | $1,000 → weekly ≈ $230.77 `(×12÷52)` |
| Monthly PATH | $131.50 → weekly ≈ $30.35 |
| Subway cap | $35.00 |
| **Fixed weekly** | ≈ **$296.12** |
| **Remaining capital** | ≈ **$1,103.88** |

Allocation (% of **remaining**):

- 50% priorities ≈ $551.94 (≈ 39.4% of paycheck)
- 17.14% essentials ≈ $189.21 (≈ 13.5% of paycheck)
- 10% vibe ≈ $110.39 (≈ 7.9% of paycheck)

Use **Simple (÷4)** rent mode for $250/week rent if you prefer that tracking style.

## Project structure

```
index.html    # UI shell
js/
  calc.js     # Pure calculation functions
  state.js    # Defaults & localStorage
  ui.js       # Render loop & events
  tracker.js  # Expense subtract & reset
```

## Privacy

No backend — data never leaves your browser unless you clear site data.
