/**
 * DOM bindings, render loop, chart, and event wiring.
 */

import { computeAll, formatMoney } from "./calc.js";
import {
  loadState,
  updateSettings,
  syncVibeBaseline,
  resetWeek,
  saveState,
} from "./state.js";
import { subtractExpense, getVibeRemaining } from "./tracker.js";
import {
  applyThemeClass,
  chartLegendColor,
  chartTooltipTheme,
  isDarkTheme,
} from "./theme.js";

let state = loadState();
let chartInstance = null;
let debounceTimer = null;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function debounceRender() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(render, 50);
}

function readSettingsFromForm() {
  const rentMode =
    document.querySelector('input[name="rentMode"]:checked')?.value ?? "accurate";

  return {
    weeklyPay: parseFloat($("#weeklyPay")?.value) || 0,
    monthlyRent: parseFloat($("#monthlyRent")?.value) || 0,
    monthlyPath: parseFloat($("#monthlyPath")?.value) || 0,
    subwayCap: parseFloat($("#subwayCap")?.value) || 0,
    rentMode,
    prioritiesPct: parseFloat($("#prioritiesPct")?.value) || 0,
    essentialsPct: parseFloat($("#essentialsPct")?.value) || 0,
    groceriesSharePct: parseFloat($("#groceriesSharePct")?.value) || 0,
    vibePct: parseFloat($("#vibePct")?.value) || 0,
  };
}

const PCT_PAIRS = [
  ["prioritiesPct", "prioritiesPctRange"],
  ["essentialsPct", "essentialsPctRange"],
  ["groceriesSharePct", "groceriesSharePctRange"],
  ["vibePct", "vibePctRange"],
];

function syncFormFromState() {
  const s = state.settings;
  const fields = [
    ["weeklyPay", s.weeklyPay],
    ["monthlyRent", s.monthlyRent],
    ["monthlyPath", s.monthlyPath],
    ["subwayCap", s.subwayCap],
    ["prioritiesPct", s.prioritiesPct],
    ["essentialsPct", s.essentialsPct],
    ["groceriesSharePct", s.groceriesSharePct],
    ["groceriesSharePctRange", s.groceriesSharePct],
    ["vibePct", s.vibePct],
  ];
  for (const [id, val] of fields) {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val;
  }
  for (const [numId, rangeId] of PCT_PAIRS) {
    const range = document.getElementById(rangeId);
    const num = document.getElementById(numId);
    if (range && num && document.activeElement !== range && document.activeElement !== num) {
      range.value = num.value;
    }
  }
  const rentRadio = document.querySelector(
    `input[name="rentMode"][value="${s.rentMode}"]`
  );
  if (rentRadio) rentRadio.checked = true;
}

function syncPctFromSource(sourceEl) {
  const pair = PCT_PAIRS.find(([n, r]) => sourceEl.id === n || sourceEl.id === r);
  if (!pair) return;
  const [numId, rangeId] = pair;
  const num = document.getElementById(numId);
  const range = document.getElementById(rangeId);
  if (!num || !range) return;
  if (sourceEl.id === rangeId) {
    num.value = range.value;
  } else {
    range.value = num.value;
  }
}

function renderProgressBar(segments, weeklyPay) {
  const bar = $("#paycheckBar");
  if (!bar || weeklyPay <= 0) return;
  bar.innerHTML = "";
  for (const seg of segments) {
    if (seg.amount <= 0) continue;
    const pct = (seg.amount / weeklyPay) * 100;
    const div = document.createElement("div");
    div.className = "h-full transition-all duration-300";
    div.style.width = `${pct}%`;
    div.style.backgroundColor = seg.color;
    div.title = `${seg.label}: ${formatMoney(seg.amount)} (${pct.toFixed(1)}%)`;
    bar.appendChild(div);
  }
}

function getTheme() {
  return state.ui?.theme === "light" ? "light" : "dark";
}

function chartOptionsForTheme(theme) {
  const tt = chartTooltipTheme(theme);
  return {
    responsive: true,
    maintainAspectRatio: true,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: chartLegendColor(theme),
          padding: 14,
          font: { size: 12 },
        },
      },
      tooltip: {
        backgroundColor: tt.bg,
        borderColor: tt.border,
        borderWidth: 1,
        titleColor: tt.title,
        bodyColor: tt.body,
        callbacks: {
          label(ctx) {
            const v = ctx.parsed ?? 0;
            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((v / total) * 100).toFixed(1) : 0;
            return ` ${formatMoney(v)} (${pct}%)`;
          },
        },
      },
    },
  };
}

function renderChart(segments) {
  const canvas = document.getElementById("allocationChart");
  if (!canvas || typeof Chart === "undefined") return;

  const theme = getTheme();
  const labels = segments.map((s) => s.label);
  const data = segments.map((s) => Math.max(0, s.amount));
  const colors = segments.map((s) => s.color);
  const options = chartOptionsForTheme(theme);

  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    Object.assign(chartInstance.options, options);
    chartInstance.update();
    return;
  }

  chartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors,
          borderWidth: 0,
          hoverOffset: 6,
        },
      ],
    },
    options,
  });
}

function renderExpenseLog() {
  const list = $("#expenseLog");
  if (!list) return;
  const expenses = state.tracker.expenses;
  if (expenses.length === 0) {
    list.innerHTML =
      '<p class="text-zinc-500 text-sm py-4 text-center">No expenses logged yet this week.</p>';
    return;
  }
  list.innerHTML = expenses
    .map(
      (e) => `
    <li class="flex justify-between items-center py-2 px-3 rounded-lg bg-zinc-100 border border-zinc-200 dark:bg-zinc-800/60 dark:border-zinc-700/50">
      <span class="text-zinc-800 dark:text-zinc-200 truncate pr-2">${escapeHtml(e.label)}</span>
      <span class="font-mono text-violet-600 dark:text-violet-300 shrink-0">-${formatMoney(e.amount)}</span>
    </li>`
    )
    .join("");
}

function applyTheme() {
  applyThemeClass(getTheme());
  updateThemeToggleUI();
  if (chartInstance) {
    const opts = chartOptionsForTheme(getTheme());
    Object.assign(chartInstance.options, opts);
    chartInstance.update();
  }
}

function updateThemeToggleUI() {
  const dark = isDarkTheme(getTheme());
  const btn = $("#toggleTheme");
  const iconLight = $("#iconThemeLight");
  const iconDark = $("#iconThemeDark");
  if (btn) {
    btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    btn.setAttribute("title", dark ? "Light mode" : "Dark mode");
  }
  iconLight?.classList.toggle("hidden", dark);
  iconDark?.classList.toggle("hidden", !dark);
}

function toggleTheme() {
  if (!state.ui) state.ui = { paycheckVisible: false, theme: "dark" };
  state.ui.theme = isDarkTheme(getTheme()) ? "light" : "dark";
  applyTheme();
  saveState(state);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function isPaycheckVisible() {
  return Boolean(state.ui?.paycheckVisible);
}

function renderMetricPay(weeklyPay) {
  const el = $("#metricPay");
  if (!el) return;
  el.textContent = isPaycheckVisible() ? formatMoney(weeklyPay) : "****";
  el.classList.toggle("tracking-widest", !isPaycheckVisible());

  const btn = $("#togglePaycheckVisible");
  const iconShow = $("#iconPaycheckHidden");
  const iconHide = $("#iconPaycheckVisible");
  const visible = isPaycheckVisible();

  if (btn) {
    btn.setAttribute("aria-label", visible ? "Hide paycheck amount" : "Show paycheck amount");
    btn.setAttribute("aria-pressed", String(visible));
  }
  iconShow?.classList.toggle("hidden", visible);
  iconHide?.classList.toggle("hidden", !visible);
}

function togglePaycheckVisibility() {
  if (!state.ui) state.ui = { paycheckVisible: false };
  state.ui.paycheckVisible = !state.ui.paycheckVisible;
  renderMetricPay(state.settings.weeklyPay);
  saveState(state);
}

function render() {
  syncFormFromState();
  const computed = computeAll(state.settings);
  const vibeBaseline = computed.buckets.vibe.amount;

  state = syncVibeBaseline(state, vibeBaseline);
  const vibeRemaining = getVibeRemaining(state, vibeBaseline);

  const { settings } = state;
  const neg = computed.remainingCapital < 0;

  renderMetricPay(settings.weeklyPay);
  $("#metricFixed")?.replaceChildren(text(formatMoney(computed.fixedWeekly)));
  $("#metricRemaining")?.replaceChildren(
    text(formatMoney(computed.remainingCapital))
  );
  const remEl = $("#metricRemaining");
  if (remEl) {
    remEl.classList.remove(
      "text-red-500",
      "dark:text-red-400",
      "text-sky-600",
      "dark:text-sky-400"
    );
    if (neg) remEl.classList.add("text-red-500", "dark:text-red-400");
    else remEl.classList.add("text-sky-600", "dark:text-sky-400");
  }

  const fb = computed.fixedBreakdown;
  const fixedRentEl = $("#fixedRent");
  const fixedTravelEl = $("#fixedTravel");
  if (fixedRentEl) fixedRentEl.textContent = formatMoney(fb.rent);
  if (fixedTravelEl) fixedTravelEl.textContent = formatMoney(fb.travel);

  const b = computed.buckets;
  const ess = b.essentials;
  const groceriesEl = $("#essentialsGroceries");
  const utilitiesEl = $("#essentialsUtilities");
  const groceriesPreview = $("#previewGroceries");
  const utilitiesPreview = $("#previewUtilities");
  if (groceriesEl) groceriesEl.textContent = formatMoney(ess.groceries.amount);
  if (utilitiesEl) utilitiesEl.textContent = formatMoney(ess.utilities.amount);
  if (groceriesPreview) {
    groceriesPreview.textContent = `${formatMoney(ess.groceries.amount)} · ${ess.groceriesSharePct.toFixed(0)}% of essentials`;
  }
  if (utilitiesPreview) {
    const utilShare = 100 - ess.groceriesSharePct;
    utilitiesPreview.textContent = `${formatMoney(ess.utilities.amount)} · ${utilShare.toFixed(0)}% of essentials`;
  }

  setBucket("priorities", b.priorities, computed);
  setBucket("essentials", b.essentials, computed);
  setBucket("vibe", b.vibe, computed);

  $("#vibeBaseline") &&
    ($("#vibeBaseline").textContent = formatMoney(vibeBaseline));
  const vibeEl = $("#vibeRemaining");
  if (vibeEl) {
    vibeEl.textContent = formatMoney(vibeRemaining);
    vibeEl.classList.remove(
      "text-red-500",
      "dark:text-red-400",
      "text-violet-600",
      "dark:text-violet-300"
    );
    if (vibeRemaining <= 0) vibeEl.classList.add("text-red-500", "dark:text-red-400");
    else vibeEl.classList.add("text-violet-600", "dark:text-violet-300");
  }

  $("#weeklyRentDisplay") &&
    ($("#weeklyRentDisplay").textContent = formatMoney(computed.weeklyRent));
  $("#weeklyPathDisplay") &&
    ($("#weeklyPathDisplay").textContent = formatMoney(computed.weeklyPath));

  renderProgressBar(computed.chartSegments, settings.weeklyPay);
  renderChart(computed.chartSegments);
  renderExpenseLog();

  const previewPriorities = $("#previewPriorities");
  const previewEssentials = $("#previewEssentials");
  const previewVibe = $("#previewVibe");
  if (previewPriorities) {
    previewPriorities.textContent = `${formatMoney(b.priorities.amount)} from remaining · ≈ ${b.priorities.pctOfPaycheck.toFixed(1)}% of paycheck`;
  }
  if (previewEssentials) {
    previewEssentials.textContent = `${formatMoney(b.essentials.amount)} from remaining · ≈ ${b.essentials.pctOfPaycheck.toFixed(1)}% of paycheck`;
  }
  if (previewVibe) {
    previewVibe.textContent = `${formatMoney(b.vibe.amount)} from remaining · ≈ ${b.vibe.pctOfPaycheck.toFixed(1)}% of paycheck`;
  }

  const warningsEl = $("#warnings");
  if (warningsEl) {
    if (computed.warnings.length === 0) {
      warningsEl.classList.add("hidden");
      warningsEl.innerHTML = "";
    } else {
      warningsEl.classList.remove("hidden");
      warningsEl.innerHTML = computed.warnings
        .map((w) => `<p class="text-amber-800 dark:text-amber-400 text-sm">⚠ ${escapeHtml(w)}</p>`)
        .join("");
    }
  }

  saveState(state);
}

function text(str) {
  return document.createTextNode(str);
}

function setBucket(name, bucket, computed) {
  const amountEl = document.querySelector(`[data-bucket="${name}-amount"]`);
  const pctRemEl = document.querySelector(`[data-bucket="${name}-pct-remaining"]`);
  const pctPayEl = document.querySelector(`[data-bucket="${name}-pct-paycheck"]`);
  if (amountEl) amountEl.textContent = formatMoney(bucket.amount);
  if (pctRemEl) pctRemEl.textContent = `${bucket.pctOfRemaining.toFixed(2)}% of remaining`;
  if (pctPayEl) pctPayEl.textContent = `≈ ${bucket.pctOfPaycheck.toFixed(1)}% of paycheck`;
}

function onSettingsChange(e) {
  if (e?.target) syncPctFromSource(e.target);
  state = updateSettings(state, readSettingsFromForm());
  const computed = computeAll(state.settings);
  const newBaseline = computed.buckets.vibe.amount;
  if (state.tracker.expenses.length === 0) {
    state.tracker.vibeRemaining = newBaseline;
  }
  debounceRender();
}

function onExpenseSubmit(e) {
  e.preventDefault();
  const label = $("#expenseLabel")?.value ?? "";
  const amount = $("#expenseAmount")?.value ?? "";
  const errEl = $("#expenseError");
  const computed = computeAll(state.settings);
  const baseline = computed.buckets.vibe.amount;
  state = syncVibeBaseline(state, baseline);

  const result = subtractExpense(state, label, amount);

  if (!result.ok) {
    if (errEl) {
      errEl.textContent = result.error;
      errEl.classList.remove("hidden");
    }
    return;
  }
  if (errEl) errEl.classList.add("hidden");
  $("#expenseLabel").value = "";
  $("#expenseAmount").value = "";
  render();
}

function onResetWeek() {
  const computed = computeAll(state.settings);
  state = resetWeek(state, computed.buckets.vibe.amount);
  const errEl = $("#expenseError");
  if (errEl) errEl.classList.add("hidden");
  render();
}

function toggleSettings() {
  const panel = $("#settingsPanel");
  const btn = $("#toggleSettings");
  if (!panel || !btn) return;
  const hidden = panel.classList.toggle("hidden");
  btn.setAttribute("aria-expanded", String(!hidden));
}

export function init() {
  applyTheme();
  syncFormFromState();

  const panel = $("#settingsPanel");
  const toggleBtn = $("#toggleSettings");
  if (panel && toggleBtn && window.matchMedia("(max-width: 767px)").matches) {
    panel.classList.add("hidden");
    toggleBtn.setAttribute("aria-expanded", "false");
  }

  $$("#settingsPanel input").forEach((el) => {
    el.addEventListener("input", onSettingsChange);
    el.addEventListener("change", onSettingsChange);
  });

  document.getElementById("expenseForm")?.addEventListener("submit", onExpenseSubmit);
  document.getElementById("resetWeekBtn")?.addEventListener("click", onResetWeek);
  document.getElementById("toggleSettings")?.addEventListener("click", toggleSettings);
  document
    .getElementById("togglePaycheckVisible")
    ?.addEventListener("click", togglePaycheckVisibility);
  document.getElementById("toggleTheme")?.addEventListener("click", toggleTheme);

  render();
}

document.addEventListener("DOMContentLoaded", init);
