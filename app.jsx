import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from "react";
import "./styles/index.css";
import { t, setLang, dayShort } from "./i18n.js";
import { resolveApiOrigin } from "./api-origin.mjs";
import { adjustPortions, aggregateIngredients, browserSwapPreferences, displayMeasurement, invalidMeasurements, matchPantry, mealTotals, measurementLimits, scaledIngredientText, toMetricMeasurement } from "./planner-review.mjs";
import {
  filterAllergies,
  generateClientSingleDayPlan,
  generateClientWeeklyPlan,
  generateClientMealSwap,
  getAllCatalogMeals
} from "./nutritionEngineClient.js";

const API_BASE = resolveApiOrigin(import.meta.env.VITE_API_BASE_URL, import.meta.env.DEV);

function requestPlanApi(path, options) {
  if (!API_BASE) return Promise.resolve(null);
  return fetch(`${API_BASE}${path}`, {
    ...options,
    signal: AbortSignal.timeout(10000),
  });
}

function createBrowserPlanId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

function PlannerDialog({ className, label, onClose, dismissOnBackdrop = false, children }) {
  const dialogRef = useRef(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`planner-dialog ${className}`}
      aria-label={label}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (dismissOnBackdrop && event.target === event.currentTarget) onClose(); }}
    >
      {children}
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// Small inline icon set (keeps the interface free of emoji clutter)
// ---------------------------------------------------------------------------
const Icon = {
  leaf: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
  ),
  print: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  ),
  droplet: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M12 2.7 6.8 8.2a7.4 7.4 0 1 0 10.4 0Z" />
    </svg>
  ),
  refresh: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  ),
  notebook: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M4 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M8 7h8M8 11h8M8 15h5" />
    </svg>
  ),
  check: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  sun: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  ),
  moon: (props) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ),
};

// ---------------------------------------------------------------------------
// 1. Semi-Circular BMI Speedometer Gauge Visualizer
// ---------------------------------------------------------------------------
function BmiGaugeVisualizer({ bmi, category, catColor, tdee, waterLiters }) {
  const numericBmi = parseFloat(bmi) || 22.0;
  // Map BMI 15 -> -90 deg (left), 40 -> +90 deg (right)
  const clamped = Math.min(40, Math.max(15, numericBmi));
  const angle = ((clamped - 15) / (40 - 15)) * 180 - 90; // -90deg to +90deg

  return (
    <div className="bmi-gauge-card">
      <div className="bmi-gauge-header">
        <span className="bmi-gauge-title">{t("Live estimate")}</span>
        <span className="bmi-cat-sub">{t(category)}</span>
      </div>

      <div className="bmi-gauge-body">
        <div className="bmi-gauge-svg-wrap">
          <svg className="bmi-gauge-svg" viewBox="0 0 180 100" role="img" aria-label={`BMI ${numericBmi}, ${category}`}>
            <defs>
              <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#b8862e" />
                <stop offset="35%" stopColor="#2e8b4f" />
                <stop offset="70%" stopColor="#b8862e" />
                <stop offset="100%" stopColor="#b4443a" />
              </linearGradient>
            </defs>
            <path
              d="M 15 90 A 75 75 0 0 1 165 90"
              fill="none"
              stroke="var(--data-track)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 15 90 A 75 75 0 0 1 165 90"
              fill="none"
              stroke="url(#gaugeGradient)"
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.85"
            />
            <g className="bmi-needle" transform={`rotate(${angle}, 90, 90)`} style={{ transformOrigin: "90px 90px" }}>
              <line x1="90" y1="90" x2="90" y2="32" stroke="var(--text-main)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <circle cx="90" cy="90" r="5" fill="var(--text-main)" />
          </svg>

          <div className="bmi-readout-center">
            <span className="bmi-val-big">{numericBmi}</span>
            <span className="bmi-readout-unit">{t("BMI index")}</span>
          </div>
        </div>

        <div className="energy-flow-visualizer">
          <div className="energy-flow-step">
            <span className="step-lbl">{t("Est. maintenance")}</span>
            <span className="step-val">{tdee ? `${tdee} kcal` : "—"}</span>
          </div>
          <div className="energy-flow-step">
            <span className="step-lbl">{t("Daily hydration")}</span>
            <span className="step-val">{waterLiters ? `${waterLiters} L` : "—"}</span>
          </div>
        </div>
      </div>

      <div className="bmi-gauge-legend">
        <span><i className="bmi-dot" style={{ background: "#fbbf24" }} /> {t("<18.5 Under")}</span>
        <span><i className="bmi-dot" style={{ background: "#10b981" }} /> {t("18.5–22.9 Healthy (ICMR)")}</span>
        <span><i className="bmi-dot" style={{ background: "#f97316" }} /> {t("23–24.9 Over")}</span>
        <span><i className="bmi-dot" style={{ background: "#ef4444" }} /> {t("25+ Obese")}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Upgraded Interactive SVG Macro Donut & Per-Meal Budget Visualizer
// ---------------------------------------------------------------------------
function MacroDonutChart({ protein_g, carbs_g, fats_g, target_calories, meals = [] }) {
  const [hoveredMacro, setHoveredMacro] = useState(null); // 'p' | 'c' | 'f' | null

  const p = Number(protein_g) || 120;
  const c = Number(carbs_g) || 200;
  const f = Number(fats_g) || 50;

  const pCal = p * 4;
  const cCal = c * 4;
  const fCal = f * 9;
  const totalCal = pCal + cCal + fCal || target_calories || 2000;

  const pPct = Math.round((pCal / totalCal) * 100);
  const cPct = Math.round((cCal / totalCal) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  // SVG Circumference calculations (radius = 38, perimeter = 2 * PI * 38 ≈ 238.76)
  const perimeter = 238.76;
  const pOffset = 0;
  const pStroke = (pPct / 100) * perimeter;

  const cOffset = -pStroke;
  const cStroke = (cPct / 100) * perimeter;

  const fOffset = -(pStroke + cStroke);
  const fStroke = (fPct / 100) * perimeter;

  // Active Center readout based on hover
  let centerNumber = target_calories;
  let centerUnit = t("kcal / day");
  if (hoveredMacro === "p") {
    centerNumber = `${p}g`;
    centerUnit = `${t("Protein")} (${pCal} ${t("kcal")})`;
  } else if (hoveredMacro === "c") {
    centerNumber = `${c}g`;
    centerUnit = `${t("Carbs")} (${cCal} ${t("kcal")})`;
  } else if (hoveredMacro === "f") {
    centerNumber = `${f}g`;
    centerUnit = `${t("Fats")} (${fCal} ${t("kcal")})`;
  }

  // Calculate per-meal calorie shares
  const mealColors = ["#2e8b4f", "#b8862e", "#6b5ca5", "#2b6cb0"];
  const validMeals = meals && meals.length > 0 ? meals : [];
  const mealsTotal = validMeals.reduce((acc, m) => acc + (m.approx_calories || 0), 0) || 1;

  return (
    <div className="macro-chart-wrapper" style={{ flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24, width: "100%", flexWrap: "wrap" }}>
        <div className="donut-chart-box macro-donut-interactive">
          <svg className="donut-svg" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="38" className="donut-bg" />
            {/* Protein Segment */}
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-protein ${hoveredMacro === "p" ? "active-hover" : ""}`}
              strokeDasharray={`${pStroke} ${perimeter}`}
              strokeDashoffset={pOffset}
              onMouseEnter={() => setHoveredMacro("p")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
            {/* Carbs Segment */}
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-carbs ${hoveredMacro === "c" ? "active-hover" : ""}`}
              strokeDasharray={`${cStroke} ${perimeter}`}
              strokeDashoffset={cOffset}
              onMouseEnter={() => setHoveredMacro("c")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
            {/* Fats Segment */}
            <circle
              cx="50"
              cy="50"
              r="38"
              className={`donut-segment segment-fats ${hoveredMacro === "f" ? "active-hover" : ""}`}
              strokeDasharray={`${fStroke} ${perimeter}`}
              strokeDashoffset={fOffset}
              onMouseEnter={() => setHoveredMacro("f")}
              onMouseLeave={() => setHoveredMacro(null)}
            />
          </svg>
          <div className="donut-center-text">
            <span className="center-cal-number">{centerNumber}</span>
            <span className="center-cal-unit">{centerUnit}</span>
          </div>
        </div>

        <div className="macro-breakdown-details">
          <div
            className={`macro-detail-pill protein-pill ${hoveredMacro === "p" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("p")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Protein")} ({pPct}%)</span>
              <strong>{p}g</strong>
            </div>
          </div>
          <div
            className={`macro-detail-pill carbs-pill ${hoveredMacro === "c" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("c")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Carbohydrates")} ({cPct}%)</span>
              <strong>{c}g</strong>
            </div>
          </div>
          <div
            className={`macro-detail-pill fats-pill ${hoveredMacro === "f" ? "active" : ""}`}
            onMouseEnter={() => setHoveredMacro("f")}
            onMouseLeave={() => setHoveredMacro(null)}
          >
            <div className="pill-dot"></div>
            <div className="pill-info">
              <span className="pill-title">{t("Healthy Fats")} ({fPct}%)</span>
              <strong>{f}g</strong>
            </div>
          </div>
        </div>
      </div>

      {validMeals.length > 0 && (
        <div className="per-meal-budget-section">
          <div className="per-meal-budget-header">
            <span>{t("Calorie Budget by Meal")}</span>
            <span>{target_calories} {t("kcal target")}</span>
          </div>
          <div className="per-meal-budget-bar">
            {validMeals.map((m, i) => {
              const share = Math.max(5, Math.round(((m.approx_calories || 0) / mealsTotal) * 100));
              return (
                <div
                  key={i}
                  className="meal-budget-segment"
                  style={{
                    flexGrow: share,
                    background: mealColors[i % mealColors.length],
                  }}
                  title={`${m.name}: ${m.approx_calories} kcal (${share}%)`}
                />
              );
            })}
          </div>
          <div className="per-meal-budget-legend">
            {validMeals.map((m, i) => (
              <div key={i} className="meal-budget-item">
                <span
                  className="meal-budget-dot"
                  style={{ background: mealColors[i % mealColors.length] }}
                />
                <span>
                  {(m.name || "").replace(/^(breakfast|lunch|dinner|snack)[:\s-]*/i, "").slice(0, 16)} ({m.approx_calories} {t("kcal")})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. 7-Day Weekly Calorie & Macro Trend Bar Chart
// ---------------------------------------------------------------------------
function WeeklyTrendVisualizer({ days, selectedDay, onSelectDay }) {
  if (!days) return null;
  const dayNames = Object.keys(days);
  if (dayNames.length === 0) return null;

  const dayCalories = dayNames.map(
    (day) => days[day]?.actual_calories || days[day]?.target_calories || 2000
  );
  const maxCal = Math.max(...dayCalories, 1);

  return (
    <div className="weekly-trend-chart-card">
      <div className="weekly-trend-header">
        <span className="weekly-trend-title">{t("7-day calorie overview")}</span>
        <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
          {t("Select a day to view its meals")}
        </span>
      </div>

      <div className="weekly-trend-bars-container">
        {dayNames.map((day) => {
          const cal = days[day]?.actual_calories || days[day]?.target_calories || 2000;
          const heightPct = Math.max(30, Math.round((cal / maxCal) * 100));
          const isActive = selectedDay === day;

          return (
            <button
              key={day}
              type="button"
              className={`weekly-day-bar-column ${isActive ? "active" : ""}`}
              onClick={() => onSelectDay(day)}
              title={`${day}: ${cal} kcal`}
            >
              <span className="weekly-bar-cal-label">{cal}</span>
              <div
                className="weekly-bar-pill"
                style={{ height: `${heightPct}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="weekly-day-labels-row">
        {dayNames.map((day) => (
          <span
            key={day}
            className={`weekly-day-name-tag ${selectedDay === day ? "active" : ""}`}
          >
            {dayShort(day)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Chrono-Nutrition & Fasting Window Timeline
// ---------------------------------------------------------------------------
function MealTimelineVisualizer({ meals = [] }) {
  const defaultSlots = [
    { slot: "Breakfast", time: "08:30 AM", minutes: 510 },
    { slot: "Lunch", time: "01:15 PM", minutes: 795 },
    { slot: "Snack", time: "04:45 PM", minutes: 1005 },
    { slot: "Dinner", time: "07:45 PM", minutes: 1185 },
  ];

  const items = meals.length > 0
    ? meals
        .map((m, i) => {
          const lower = (m.name || "").toLowerCase();
          let entry = defaultSlots[i] || { slot: `Meal ${i + 1}`, time: "12:00 PM", minutes: 720 };

          if (lower.includes("breakfast")) entry = defaultSlots[0];
          else if (lower.includes("lunch")) entry = defaultSlots[1];
          else if (lower.includes("snack")) entry = defaultSlots[2];
          else if (lower.includes("dinner")) entry = defaultSlots[3];

          return { ...entry, name: m.name };
        })
        .sort((a, b) => a.minutes - b.minutes)
    : [];

  if (items.length === 0) return null;

  return (
    <div className="chrono-timeline-card">
      <div className="chrono-timeline-header">
        <span className="chrono-title">{t("Meal timing")}</span>
        <span className="fasting-badge">{t("About 13 hours overnight")}</span>
      </div>

      <div className="chrono-track-wrap">
        <div className="chrono-track-line" />
        {items.map((it, idx) => (
          <div key={idx} className="chrono-milestone">
            <span className="chrono-node" />
            <span className="chrono-time">{it.time}</span>
            <span className="chrono-slot-name">{t(it.slot)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Interactive Daily Water Tracker Component
function WaterTracker({ weight_kg }) {
  const weight = parseFloat(weight_kg) || 70;
  const targetLiters = (weight * 0.035).toFixed(1);
  const targetMl = Math.round(weight * 35);

  const todayKey = `smart_nutrition_water_${new Date().toISOString().split("T")[0]}`;

  const [drankMl, setDrankMl] = useState(() => {
    try {
      return parseInt(localStorage.getItem(todayKey) || "0", 10);
    } catch {
      return 0;
    }
  });

  const [toastMessage, setToastMessage] = useState("");

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2500);
  }, []);

  const updateWater = useCallback((delta) => {
    setDrankMl((prev) => {
      const updated = Math.max(0, prev + delta);
      try {
        localStorage.setItem(todayKey, updated.toString());
      } catch (e) {
        console.error(e);
      }
      if (updated >= targetMl && prev < targetMl) {
        showToast(t("Daily hydration goal reached."));
      } else if (delta > 0) {
        showToast(t("Logged {n} ml", { n: delta }));
      }
      return updated;
    });
  }, [todayKey, targetMl, showToast]);

  const resetWater = useCallback(() => {
    setDrankMl(0);
    try {
      localStorage.setItem(todayKey, "0");
    } catch (e) {
      console.error(e);
    }
    showToast(t("Tracker reset for today."));
  }, [todayKey, showToast]);

  const pct = Math.min(100, Math.round((drankMl / targetMl) * 100));
  const loggedL = (drankMl / 1000).toFixed(2);
  const remainingL = Math.max(0, (targetMl - drankMl) / 1000).toFixed(2);

  return (
    <div className="water-tracker-card" aria-label="Daily Hydration Tracker">
      {/* Header */}
      <div className="water-header">
        <div className="water-title-wrap">
          <div className="water-icon-circle"><Icon.droplet /></div>
          <div>
            <h3>{t("Daily hydration")}</h3>
            <p className="water-subtitle">{t("A simple fluid goal based on your body weight")}</p>
          </div>
        </div>
        <span className={`water-pct-badge ${pct >= 100 ? "complete" : ""}`}>
          {pct}{t("% of goal")}
        </span>
      </div>

      {/* Progress + quick log */}
      <div className="water-dashboard-layout">
        <div className="water-stats-col">
          <div className="water-metrics-tiles">
            <div className="water-metric-box">
              <span className="water-metric-lbl">{t("Target")}</span>
              <span className="water-metric-val">{targetLiters} L</span>
            </div>
            <div className="water-metric-box active-log">
              <span className="water-metric-lbl">{t("Logged")}</span>
              <span className="water-metric-val">{loggedL} L</span>
            </div>
            <div className="water-metric-box">
              <span className="water-metric-lbl">{t("Remaining")}</span>
              <span className="water-metric-val">{remainingL} L</span>
            </div>
          </div>

          <div className="water-bar-track">
            <div className="water-bar-fill" style={{ width: `${pct}%` }}></div>
          </div>

          {toastMessage && <span className="water-toast">{toastMessage}</span>}
        </div>

        <div className="water-actions-col">
          <div className="water-btn-grid">
            <button className="water-quick-btn" type="button" onClick={() => updateWater(250)}>
              +250 ml
            </button>
            <button className="water-quick-btn primary-add" type="button" onClick={() => updateWater(500)}>
              +500 ml
            </button>
            <button className="water-quick-btn" type="button" onClick={() => updateWater(750)}>
              +750 ml
            </button>
            <button className="water-quick-btn" type="button" onClick={() => updateWater(1000)}>
              +1 L
            </button>
          </div>

          <div className="water-reset-row">
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>{t("Quick add")}</span>
            <button className="water-reset-btn" type="button" onClick={resetWater}>
              {t("Reset")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fullscreen Distraction-Free Kitchen Cooking Mode with Timers
// ---------------------------------------------------------------------------
function KitchenCookingMode({ meal, onClose }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEnded, setTimerEnded] = useState(false);

  const instructions = meal.instructions && meal.instructions.length > 0
    ? meal.instructions
    : [
        t("Prepare and wash all fresh whole-food ingredients thoroughly."),
        t("Cook over gentle heat with minimal cold-pressed oil or ghee until tender and aromatic."),
        t("Plate fresh and garnish with garden herbs.")
      ];

  const totalSteps = instructions.length;

  // Web Audio chime for timer expiry
  const playTimerChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.9);
    } catch {}
  }, []);

  // Timer countdown effect
  useEffect(() => {
    if (!timerRunning) return;
    if (timerSeconds <= 0) {
      setTimerRunning(false);
      setTimerEnded(true);
      playTimerChime();
      return;
    }
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimerRunning(false);
          setTimerEnded(true);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timerSeconds, playTimerChime]);

  const startTimer = (secs) => {
    setTimerSeconds(secs);
    setTimerRunning(true);
    setTimerEnded(false);
  };

  const toggleTimer = () => {
    if (timerSeconds === 0) {
      startTimer(300);
    } else {
      setTimerRunning((r) => !r);
    }
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerSeconds(0);
    setTimerEnded(false);
  };

  const formatTimer = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const toggleIngredient = (idx) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const ingredientsList = meal.ingredients || [];
  const checkedCount = Object.values(checkedIngredients).filter(Boolean).length;
  const progressPct = Math.round(((currentStep + 1) / totalSteps) * 100);

  return (
    <PlannerDialog className="kitchen-overlay" label={t("Kitchen Cooking Mode")} onClose={onClose}>
      <header className="kitchen-header">
        <div className="kitchen-title-box">
          <span className="kitchen-badge">{t("🍳 Interactive Kitchen Mode")}</span>
          <h1 className="kitchen-recipe-title">{t(meal.name)}</h1>
          {meal.serving_multiplier && (
            <p>{t("Ingredient amounts reflect your planned portion.")}</p>
          )}
        </div>
        <div className="kitchen-header-actions">
          <button className="btn-exit-kitchen" type="button" onClick={onClose}>
            {t("✕ Exit Cooking Mode")}
          </button>
        </div>
      </header>

      <div className="kitchen-progress-track">
        <div className="kitchen-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <main className="kitchen-body" onKeyDown={(event) => {
        if (event.key === "ArrowRight") setCurrentStep((step) => Math.min(totalSteps - 1, step + 1));
        if (event.key === "ArrowLeft") setCurrentStep((step) => Math.max(0, step - 1));
      }}>
        {/* Left Column: Prep Checklist */}
        <aside className="kitchen-ingredients-panel">
          <div className="kitchen-panel-header">
            <h2 className="kitchen-panel-title">{t("Mise en place")}</h2>
            <span className="kitchen-ingr-count">{t("{a} of {b} ready", { a: checkedCount, b: ingredientsList.length })}</span>
          </div>
          <p style={{ fontSize: "0.76rem", color: "var(--text-light)", margin: "0" }}>
            {t("Tap ingredients as you prep or add them to the pan:")}
          </p>
          <ul className="kitchen-checklist">
            {ingredientsList.map((ing, i) => {
              const text = scaledIngredientText(ing, meal.serving_multiplier);
              const isChecked = !!checkedIngredients[i];
              return (
                <li key={i}>
                  <button
                    type="button"
                    className={`kitchen-check-item ${isChecked ? "checked" : ""}`}
                    onClick={() => toggleIngredient(i)}
                    aria-pressed={isChecked}
                  >
                    <span className="kitchen-check-box" aria-hidden="true">{isChecked && "✓"}</span>
                    <span className="kitchen-check-text">{t(text)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Right Column: Step and Timer */}
        <section className="kitchen-step-panel">
          <div className="kitchen-step-card">
            <div className="kitchen-step-meta">
              <span className="kitchen-step-number-tag">
                {t("Step {n} of {m}", { n: currentStep + 1, m: totalSteps })}
              </span>
              <div className="kitchen-step-dots">
                {instructions.map((_, idx) => (
                  <div
                    key={idx}
                    className={`kitchen-step-dot ${idx === currentStep ? "active" : idx < currentStep ? "completed" : ""}`}
                    onClick={() => setCurrentStep(idx)}
                    style={{ cursor: "pointer" }}
                    title={`Jump to step ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            <p className="kitchen-step-instruction">
              {t(instructions[currentStep])}
            </p>

            {/* Interactive Kitchen Timer Module */}
            <div className="kitchen-timer-module">
              <div className="kitchen-timer-left">
                <div className="kitchen-timer-icon-wrap">
                  <Icon.refresh style={{ width: 20, height: 20 }} />
                </div>
                <div>
                  <div className={`kitchen-timer-display ${timerRunning ? "running" : timerEnded ? "ended" : ""}`}>
                    {timerEnded ? t("00:00 — Ready!") : formatTimer(timerSeconds)}
                  </div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-light)", textTransform: "uppercase", letterSpacing: "0.06em", marginTop: "2px" }}>
                    {t("Kitchen Timer")}
                  </div>
                </div>
              </div>

              <div className="kitchen-timer-presets">
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(60)}>+1m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(300)}>+5m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(600)}>+10m</button>
                <button type="button" className="timer-preset-btn" onClick={() => startTimer(900)}>+15m</button>
              </div>

              <div className="kitchen-timer-controls">
                <button type="button" className="btn-timer-primary" onClick={toggleTimer}>
                  {timerRunning ? t("Pause") : timerSeconds > 0 ? t("Resume") : t("Start 5m")}
                </button>
                {timerSeconds > 0 && (
                  <button type="button" className="btn-timer-reset" onClick={resetTimer}>{t("Reset")}</button>
                )}
              </div>
            </div>
          </div>

          {/* Step Navigation Bar */}
          <footer className="kitchen-nav-bar">
            <button
              type="button"
              className="btn-kitchen-prev"
              onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
              disabled={currentStep === 0}
            >
              {t("← Previous step")}
            </button>

            {currentStep < totalSteps - 1 ? (
              <button
                type="button"
                className="btn-kitchen-next"
                onClick={() => setCurrentStep((s) => Math.min(totalSteps - 1, s + 1))}
              >
                {t("Next step →")}
              </button>
            ) : (
              <button
                type="button"
                className="btn-kitchen-done"
                onClick={onClose}
              >
                {t("🎉 Meal complete! Enjoy")}
              </button>
            )}
          </footer>
        </section>
      </main>
    </PlannerDialog>
  );
}

// ---------------------------------------------------------------------------
// Printable Fridge-Ready Weekly Plan & Grocery Sheet
// ---------------------------------------------------------------------------
function getGroceryCategories(plan) {
  const categories = {
    "Fresh produce": [],
    "Protein & dairy": [],
    "Grains & carbohydrates": [],
    "Pantry & oils": [],
  };
  const meals = plan.is_weekly && plan.days
    ? Object.values(plan.days).flatMap((day) => day.meals || [])
    : plan.meals || [];
  for (const item of aggregateIngredients(meals)) {
    const name = item.name.toLowerCase();
    let category = "Pantry & oils";
    if (/\b(eggs?|chicken|salmon|fish|tofu|paneer|turkey|yogurt|milk|curd|cheese|soya)\b/.test(name)) {
      category = "Protein & dairy";
    } else if (/\b(spinach|palak|berries|apples?|bananas?|tomato(?:es)?|cucumbers?|broccoli|avocados?|peppers?|onions?|oranges?|guavas?|pomegranates?)\b/.test(name)) {
      category = "Fresh produce";
    } else if (/\b(oats?|rice|quinoa|bread|toast|wraps?|roti|paratha|chickpeas?|rajma|dal|lentils?|poha|khichdi|beans)\b/.test(name)) {
      category = "Grains & carbohydrates";
    }
    categories[category].push(item);
  }
  return Object.fromEntries(Object.entries(categories).filter(([, items]) => items.length));
}

function PrintableFridgeSheet({ plan, profile, onClose }) {
  if (!plan) return null;

  const isWeekly = !!plan.is_weekly && !!plan.days;
  const daysList = isWeekly ? Object.keys(plan.days) : [];
  const grocery = getGroceryCategories(plan);

  const handlePrint = () => {
    window.print();
  };

  return (
    <PlannerDialog className="fridge-modal-backdrop" label={t("Fridge Sheet")} onClose={onClose} dismissOnBackdrop>
      <div className="fridge-sheet-container">
        {/* On-Screen Action Toolbar */}
        <div className="fridge-toolbar">
          <div className="fridge-toolbar-info">
            <Icon.notebook style={{ width: 18, height: 18, color: "var(--accent-green)" }} />
            <span>{t("Fridge-Ready Weekly Sheet (Formatted for Home Printing)")}</span>
          </div>
          <div className="fridge-toolbar-actions">
            <button className="btn-print-action" type="button" onClick={handlePrint}>
              <Icon.print style={{ width: 16, height: 16 }} /> {t("Print Sheet / Save PDF")}
            </button>
            <button className="btn-close-fridge" type="button" onClick={onClose}>
              {t("Close")}
            </button>
          </div>
        </div>

        {/* The Printable Paper Sheet */}
        <article className="fridge-sheet-paper">
          <header className="fridge-sheet-header">
            <div className="fridge-sheet-brand">
              <h2>Smart Nutrition Assistant</h2>
              <p>{t("Weekly Whole-Food Nourishment Protocol")}</p>
            </div>
            <div className="fridge-sheet-meta">
              <span className="fridge-meta-user">{t("Prepared for:")} {plan.user_id || profile?.name || "Client"}</span>
              <span className="fridge-meta-date">{t("Date:")} {plan.date || new Date().toISOString().split("T")[0]} · {t("Goal:")} {t(profile?.goal || "Health & Vitality")}</span>
            </div>
          </header>

          {/* Key Targets Banner */}
          <div className="fridge-summary-strip">
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_calories || 2100}</span>
              <span className="fridge-summary-lbl">{t("Daily kcal Target")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.protein_g || 140}g</span>
              <span className="fridge-summary-lbl">{t("Protein Goal")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.carbs_g || 210}g</span>
              <span className="fridge-summary-lbl">{t("Carbohydrates")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{plan.target_macros?.fats_g || 55}g</span>
              <span className="fridge-summary-lbl">{t("Healthy Fats")}</span>
            </div>
            <div className="fridge-summary-col">
              <span className="fridge-summary-val">{profile?.weight_kg ? `${(profile.weight_kg * 0.035).toFixed(1)} L` : "—"}</span>
              <span className="fridge-summary-lbl">{t("Water")}</span>
            </div>
          </div>

          {/* Weekly 7-Day Table */}
          <h3 className="fridge-section-title">
            <span>{t("7-Day Meal Schedule")}</span>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#666" }}>{t("Stick on fridge for quick daily reference")}</span>
          </h3>

          <div className="fridge-table-wrap">
            <table className="fridge-weekly-table">
              <thead>
                <tr>
                  <th style={{ width: "12%" }}>{t("Day")}</th>
                  <th style={{ width: "22%" }}>{t("Breakfast")}</th>
                  <th style={{ width: "22%" }}>{t("Lunch")}</th>
                  <th style={{ width: "22%" }}>{t("Dinner")}</th>
                  <th style={{ width: "22%" }}>{t("Snack & Fuel")}</th>
                </tr>
              </thead>
              <tbody>
                {isWeekly ? (
                  daysList.map((dayName) => {
                    const dayPlan = plan.days[dayName];
                    const meals = dayPlan?.meals || [];
                    const b = meals[0] || {};
                    const l = meals[1] || {};
                    const d = meals[2] || {};
                    const s = meals[3] || {};
                    return (
                      <tr key={dayName}>
                        <td className="fridge-day-name">{t(dayName)}</td>
                        <td className="fridge-meal-cell">
                          <strong>{b.name || "—"}</strong>
                          <span>{b.approx_calories ? `${b.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{l.name || "—"}</strong>
                          <span>{l.approx_calories ? `${l.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{d.name || "—"}</strong>
                          <span>{d.approx_calories ? `${d.approx_calories} kcal` : ""}</span>
                        </td>
                        <td className="fridge-meal-cell">
                          <strong>{s.name || "—"}</strong>
                          <span>{s.approx_calories ? `${s.approx_calories} kcal` : ""}</span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td className="fridge-day-name">{t(plan.day || "Today")}</td>
                    {(plan.meals || []).map((m, idx) => (
                      <td key={idx} className="fridge-meal-cell">
                        <strong>{m.name}</strong>
                        <span>{m.approx_calories} kcal</span>
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Categorized Grocery List with [ ] Tick Boxes */}
          <h3 className="fridge-section-title">
            <span>{t("Categorized Grocery Checklist")}</span>
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#666" }}>{t("Bring to market or check off in pantry")}</span>
          </h3>

          <div className="fridge-grocery-grid">
            {Object.keys(grocery).length > 0 ? (
              Object.entries(grocery).map(([catName, items]) => (
                <div key={catName} className="fridge-grocery-category">
                  <h4 className="fridge-grocery-cat-name">{catName} ({items.length})</h4>
                  <ul className="fridge-checklist">
                    {items.map((item) => (
                      <li key={item.key} className="fridge-check-row">
                        <span className="fridge-box" />
                        <span>{item.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p>{t("No ingredients are available for these meals.")}</p>
            )}
          </div>

          <footer className="fridge-sheet-footer">
            <span>{t("🌿 Whole-Food Nutrition · Verified against Mifflin-St Jeor metabolic formulas")}</span>
            <span>{t("Prep tip: Batch-cook grains and soak lentils on Sunday evening")}</span>
          </footer>
        </article>
      </div>
    </PlannerDialog>
  );
}

// Recipe Instructions Modal
function RecipeModal({ meal, onClose, onStartCooking }) {
  if (!meal) return null;

  return (
    <PlannerDialog className="modal-backdrop" label={t(meal.name)} onClose={onClose} dismissOnBackdrop>
      <div className="recipe-modal">
        <div className="recipe-modal-header">
          <div className="recipe-title-group">
            <span className="recipe-badge">{t(meal.difficulty || "Easy")}</span>
            <h2>{t(meal.name)}</h2>
          </div>
          <button className="close-btn" type="button" aria-label={t("Close recipe")} onClick={onClose}>✕</button>
        </div>

        <div className="recipe-meta-row">
          <div className="meta-item">
            <span className="meta-label">{t("Prep time")}</span>
            <strong>{meal.prep_time || "10 mins"}</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Cook time")}</span>
            <strong>{meal.cook_time || "15 mins"}</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Calories")}</span>
            <strong>{meal.approx_calories} kcal</strong>
          </div>
          <div className="meta-item">
            <span className="meta-label">{t("Goal alignment")}</span>
            <strong>
              {meal._goal
                ? meal._goal
                : meal.macros && meal.macros.protein_g > meal.macros.carbs_g
                ? t("High protein")
                : meal.macros && meal.macros.carbs_g > (meal.macros.protein_g + meal.macros.fats_g)
                ? t("High carbohydrate")
                : t("Balanced macros")}
            </strong>
          </div>
        </div>

        <div className="recipe-body">
          {meal.serving_multiplier && (
            <p>{t("Ingredient amounts reflect your planned portion.")}</p>
          )}
          <div className="recipe-section">
            <h3>{t("Ingredients")}</h3>
            <ul className="recipe-ingr-list">
              {meal.ingredients && meal.ingredients.map((ing, i) => (
                <li key={i}>
                  <span className="bullet">✓</span>
                  <span>{t(scaledIngredientText(ing, meal.serving_multiplier))}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="recipe-section">
            <h3>{t("Method")}</h3>
            <ol className="cooking-steps-list">
              {meal.instructions && meal.instructions.length > 0 ? (
                meal.instructions.map((step, idx) => (
                  <li key={idx} className="step-item">
                    <span className="step-num">{idx + 1}</span>
                    <p className="step-text">{t(step)}</p>
                  </li>
                ))
              ) : (
                <li className="step-item">
                  <span className="step-num">1</span>
                  <p className="step-text">{t("Prepare and wash all ingredients freshly. Cook with minimal healthy cold-pressed oil or ghee.")}</p>
                </li>
              )}
            </ol>
          </div>

          {meal.reason && (
            <div className="recipe-purpose-box">
              <strong>{t("Why this meal works:")}</strong> {typeof meal.reason === "object" ? JSON.stringify(meal.reason) : meal.reason}
            </div>
          )}
        </div>

        <div className="recipe-modal-footer">
          <button
            className="btn-kitchen-mode-trigger"
            type="button"
            onClick={() => onStartCooking?.(meal)}
          >
            {t("🍳 Start Kitchen Cooking Mode")}
          </button>
          <button className="secondary-btn" type="button" onClick={onClose}>{t("Close recipe")}</button>
        </div>
      </div>
    </PlannerDialog>
  );
}


// Main Meal Plan Display Component
function MealPlanDisplay({ plan, onSwapMeal, onAdjustPortions, profile, onStartCooking, onOpenFridgeSheet, selectedDay: externalDay, onSelectDay }) {
  const [activeTab, setActiveTab] = useState("plan"); // "plan" | "grocery"
  const [internalDay, setInternalDay] = useState("Monday");
  const selectedDay = externalDay !== undefined ? externalDay : internalDay;
  const setSelectedDay = onSelectDay || setInternalDay;
  const [checkedItems, setCheckedItems] = useState({});
  const [swappingIdx, setSwappingIdx] = useState(null);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState("");

  if (!plan || plan.error) {
    return plan && plan.error ? (
      <div className="result-card error">
        <h2>{t("We could not generate this plan")}</h2>
        <pre>{plan.error}</pre>
        {plan.raw && <pre>{plan.raw.slice(0, 500)}</pre>}
      </div>
    ) : null;
  }

  const isWeekly = plan.is_weekly && plan.days;
  const daysList = isWeekly ? Object.keys(plan.days) : [];
  const currentDayData = isWeekly ? (plan.days[selectedDay] || Object.values(plan.days)[0]) : plan;
  const currentMeals = currentDayData.meals || [];

  const groceryCategories = getGroceryCategories(plan);

  const toggleCheck = (itemKey) => {
    setCheckedItems((prev) => ({ ...prev, [itemKey]: !prev[itemKey] }));
  };

  const handleSwapClick = async (idx, mealName) => {
    setSwappingIdx(idx);
    try {
      await onSwapMeal(idx, mealName, selectedDay);
    } finally {
      setSwappingIdx(null);
    }
  };

  const copyGroceryList = async () => {
    let output = `${t("Grocery list")}\n\n`;
    Object.entries(groceryCategories).forEach(([category, items]) => {
      if (items.length > 0) {
        output += `${t(category)}:\n`;
        items.forEach((item) => {
          output += `  [${checkedItems[item.key] ? "x" : " "}] ${item.text}\n`;
        });
        output += `\n`;
      }
    });

    try {
      await navigator.clipboard.writeText(output);
      setCopyFeedback(t("Grocery list copied to your clipboard."));
    } catch {
      setCopyFeedback(t("Could not copy the list. Select the items to copy them manually."));
    }
    setTimeout(() => setCopyFeedback(""), 4000);
  };

  const { actual_calories: actualCalories, total_macros: totalMacros } = mealTotals(currentMeals);
  const targetCal = currentDayData.target_calories ?? plan.target_calories ?? 0;
  const difference = targetCal - actualCalories;
  const canAdjust = targetCal > 0 && difference !== 0 && Boolean(adjustPortions(currentMeals, targetCal));

  return (
    <div id="results-dashboard" tabIndex={-1} className="result-card scroll-mt-24 !p-4 sm:!p-6 lg:!p-8">
      <div className="result-header rounded-2xl bg-[var(--bg-secondary)] px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="title-row">
          <div>
            <h2>{plan.title || (isWeekly ? t("Your 7-day nutrition plan") : t("Your daily nutrition plan"))}</h2>
            <p className="plan-subtitle">{t("Prepared for")} <b>{plan.user_id}</b> · {plan.date}</p>
          </div>
        </div>

        {/* Weekly Day Selector Pills */}
        {isWeekly && (
          <div className="day-selector-row">
            <span className="day-selector-label">{t("Day")}</span>
            <div className="day-pills">
              {daysList.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`day-pill ${selectedDay === day ? "active" : ""}`}
                  aria-pressed={selectedDay === day}
                  onClick={() => setSelectedDay(day)}
                >
                  <span className="day-name">{dayShort(day)}</span>
                  <span className="day-cal">{mealTotals(plan.days[day].meals || []).actual_calories} {t("kcal")}</span>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>

      <div className="result-actions-bar">
        {isWeekly && <span className="result-active-day">{t("Day")}: {t(selectedDay)}</span>}
        <div className="view-tabs" role="group" aria-label={t("Meal plan views")}>
          <button
            type="button"
            className={`tab-btn ${activeTab === "plan" ? "active" : ""}`}
            aria-pressed={activeTab === "plan"}
            onClick={() => setActiveTab("plan")}
          >
            {t("Meals")}
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "grocery" ? "active" : ""}`}
            aria-pressed={activeTab === "grocery"}
            onClick={() => setActiveTab("grocery")}
          >
            {t("Grocery list")}
          </button>
          <button
            className="tab-btn"
            type="button"
            onClick={onOpenFridgeSheet}
            aria-haspopup="dialog"
          >
            {t("Print")}
          </button>
        </div>
      </div>

      {activeTab === "plan" ? (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-secondary)] p-3 text-center sm:gap-4 sm:p-4">
            {[
              [t("Target"), targetCal],
              [t("Planned"), actualCalories],
              [difference < 0 ? t("Over target") : t("Remaining"), Math.abs(difference)],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="text-xs text-[var(--text-muted)]">{label}</div>
                <strong className="text-sm sm:text-lg">{value} {t("kcal")}</strong>
              </div>
            ))}
          </div>
          {difference !== 0 && !currentMeals.some((meal) => meal.unavailable) && (
            <div className="my-4 flex flex-wrap items-center gap-3 text-sm">
              {canAdjust ? (
                <>
                  <button type="button" className="copy-grocery-btn" onClick={() => onAdjustPortions(selectedDay)}>
                    {t("Adjust portions to target")}
                  </button>
                  <span>{t("Scales the listed meals and grocery quantities for this day.")}</span>
                </>
              ) : (
                <p>{t("The listed portions are too far from your target to adjust together. Try swapping a meal.")}</p>
              )}
            </div>
          )}

          {/* Meals List */}
          <div className="meals-list !gap-4">
            {currentMeals.map((meal, idx) => {
              const lower = (meal.name || "").toLowerCase();
              let slot = t("Meal {n}", { n: idx + 1 });
              let cleanTitle = meal.name;

              if (lower.startsWith("breakfast")) {
                slot = t("Breakfast");
                cleanTitle = meal.name.replace(/^breakfast[:\s-]*/i, "");
              } else if (lower.startsWith("lunch")) {
                slot = t("Lunch");
                cleanTitle = meal.name.replace(/^lunch[:\s-]*/i, "");
              } else if (lower.startsWith("dinner")) {
                slot = t("Dinner");
                cleanTitle = meal.name.replace(/^dinner[:\s-]*/i, "");
              } else if (lower.startsWith("snack")) {
                slot = t("Snack");
                cleanTitle = meal.name.replace(/^snack[:\s-]*/i, "");
              } else {
                const defaultSlots = [t("Breakfast"), t("Lunch"), t("Dinner"), t("Snack")];
                slot = defaultSlots[idx] || t("Meal {n}", { n: idx + 1 });
              }

              // Compute macro ratio for this meal
              const mP = Number(meal.macros?.protein_g) || 20;
              const mC = Number(meal.macros?.carbs_g) || 40;
              const mF = Number(meal.macros?.fats_g) || 10;
              const mTotalCal = (mP * 4) + (mC * 4) + (mF * 9) || 1;
              const pW = Math.round(((mP * 4) / mTotalCal) * 100);
              const cW = Math.round(((mC * 4) / mTotalCal) * 100);
              const fW = Math.max(0, 100 - pW - cW);

              return (
                <article className={`meal-item !p-4 sm:!p-6 ${meal.unavailable ? "meal-blocked" : ""}`} key={idx}>
                  <div className="meal-header">
                    <div className="meal-title-group !min-w-0">
                      <div className="meal-heading-wrapper">
                        <span className="meal-slot-tag">{slot}</span>
                        <h3 className="meal-title">{t(cleanTitle)}</h3>
                        <div className="meal-meta-tags">
                          {meal.serving_multiplier && (
                            <span className="meal-tag">{t("{n}× base portion", { n: Number(meal.serving_multiplier.toFixed(2)) })}</span>
                          )}
                          <span className="meal-tag">{meal.prep_time || "10 mins"} {t("prep")}</span>
                          <span className="meal-tag">{meal.cook_time || "15 mins"} {t("cook")}</span>
                          <span className="meal-tag difficulty">{t(meal.difficulty || "Easy")}</span>
                          {mP >= 28 && (
                            <span className="meal-highlight-badge badge-high-protein">
                              {t("High protein")}
                            </span>
                          )}
                          {mC >= 45 && (
                            <span className="meal-highlight-badge badge-high-fiber">
                              {t("Sustained energy")}
                            </span>
                          )}
                          {(meal.prep_time || "").includes("5") && (
                            <span className="meal-highlight-badge badge-quick">
                              {t("Quick prep")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="meal-header-actions flex-wrap">
                      <span className="cal-badge">{meal.approx_calories} {t("kcal")}</span>
                      {!meal.unavailable && (
                        <>
                          <button
                            className="recipe-btn"
                            type="button"
                            onClick={() => setSelectedRecipe(meal)}
                          >
                            {t("Recipe")}
                          </button>
                          <button
                            className="cook-now-btn"
                            type="button"
                            onClick={() => onStartCooking && onStartCooking(meal)}
                            title="Start step-by-step kitchen cooking mode"
                          >
                            {t("🍳 Cook")}
                          </button>
                        </>
                      )}
                      <button
                        className="swap-meal-btn"
                        type="button"
                        onClick={() => handleSwapClick(idx, meal.name)}
                        disabled={!onSwapMeal || swappingIdx !== null || meal.unavailable}
                        title={!onSwapMeal ? t("Generate a fresh plan to swap meals.") : undefined}
                      >
                        {swappingIdx === idx ? t("Swapping…") : t("Swap")}
                      </button>
                    </div>
                  </div>

                  {/* Micro Macro Ratio Strip */}
                  <div
                    className="meal-macro-ratio-bar"
                    title={`Macros: ${mP}g Protein (${pW}%), ${mC}g Carbs (${cW}%), ${mF}g Fats (${fW}%)`}
                  >
                    <div className="ratio-seg ratio-p" style={{ width: `${pW}%` }} />
                    <div className="ratio-seg ratio-c" style={{ width: `${cW}%` }} />
                    <div className="ratio-seg ratio-f" style={{ width: `${fW}%` }} />
                  </div>

                  <div className="meal-body">
                    {meal.ingredients && meal.ingredients.length > 0 && (
                      <div className="ingr-block">
                        <span className="sub-heading">{t("Key ingredients")}</span>
                        <div className="ingr-chips-wrap">
                          {meal.ingredients.map((ing, i) => (
                            <span className="ingr-chip" key={i}>
                              {t(scaledIngredientText(ing, meal.serving_multiplier))}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="details-block">
                      {meal.reason && (
                        <div className="reason-box">
                          <span className="label">{t("Why this meal works")}</span>
                          <p className="reason-text">
                            {typeof meal.reason === "object" ? JSON.stringify(meal.reason) : meal.reason}
                          </p>
                        </div>
                      )}

                      {meal.macros && (
                        <div className="meal-mini-macros">
                          <span className="macro-mini-pill p">{t("Protein")} <b>{meal.macros.protein_g}g</b></span>
                          <span className="macro-mini-pill c">{t("Carbs")} <b>{meal.macros.carbs_g}g</b></span>
                          <span className="macro-mini-pill f">{t("Fats")} <b>{meal.macros.fats_g}g</b></span>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <details className="mt-6 rounded-xl border border-[var(--card-border)] p-4">
            <summary className="cursor-pointer font-semibold">{t("Nutrition details")}</summary>
            <div className="mt-4">
              {/* 7-Day Weekly Calorie Trend Bar Chart for Weekly Plans */}
              {isWeekly && (
                <WeeklyTrendVisualizer
                  days={plan.days}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                />
              )}

              {/* Visual Donut Macro Chart & Metric Highlights */}
              <div className="macro-dashboard-grid">
                <div className="macro-chart-box-container">
                  <span className="dashboard-subheading">{t("Calorie & macro distribution")}</span>
                  <MacroDonutChart
                    protein_g={totalMacros.protein_g}
                    carbs_g={totalMacros.carbs_g}
                    fats_g={totalMacros.fats_g}
                    target_calories={targetCal}
                    meals={currentMeals}
                  />
                </div>

                <div className="energy-stats-box">
                  <span className="dashboard-subheading">{t("Energy & metabolic targets")}</span>
                  <div className="stat-tiles">
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Basal Metabolic Rate (BMR)")}</span>
                      <span className="stat-tile-val">{plan.bmr ?? "—"} kcal</span>
                      <span className="stat-tile-desc">{t("Calories burned at complete rest")}</span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Maintenance Energy (TDEE)")}</span>
                      <span className="stat-tile-val">{plan.tdee ?? "—"} kcal</span>
                      <span className="stat-tile-desc">{t("Total daily energy expenditure")}</span>
                    </div>
                    <div className="stat-tile highlight">
                      <span className="stat-tile-label">{t("Target Intake")}</span>
                      <span className="stat-tile-val">{targetCal} kcal</span>
                      <span className="stat-tile-desc">{t("Optimized for your fitness goal")}</span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-tile-label">{t("Plate Calories (from recipes)")}</span>
                      <span className="stat-tile-val">{actualCalories} kcal</span>
                    <span className="stat-tile-desc">{t("Estimated calories from the listed portions")}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Meal Timing & Fasting Window Visual Strip */}
              <MealTimelineVisualizer meals={currentMeals} />
            </div>
          </details>
        </>
      ) : (
        <div className="grocery-section">
          <div className="grocery-toolbar">
            <div>
              <h3>{isWeekly ? t("Weekly grocery list") : t("Grocery list")}</h3>
              <p className="grocery-subtitle">{t("Everything you need for the meals in this plan")}</p>
            </div>
            <button className="copy-grocery-btn w-full sm:w-auto" type="button" onClick={copyGroceryList}>
              {t("Copy list")}
            </button>
          </div>

          {copyFeedback && <div className="grocery-feedback" role="status">{copyFeedback}</div>}
          {Object.keys(groceryCategories).length === 0 && <p>{t("No ingredients are available for these meals.")}</p>}

          <div className="grocery-grid">
            {Object.entries(groceryCategories).map(([category, items]) =>
              items.length > 0 && (
                <div key={category} className="grocery-card">
                  <h4>{t(category)}</h4>
                  <ul className="checklist">
                    {items.map((item) => {
                      const isChecked = !!checkedItems[item.key];
                      return (
                        <li key={item.key} className={isChecked ? "checked" : ""}>
                          <label className="flex gap-2">
                            <input type="checkbox" checked={isChecked} onChange={() => toggleCheck(item.key)} />
                            <span>{item.text}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Recipe Modal */}
      {selectedRecipe && (
        <RecipeModal
          meal={selectedRecipe}
          onClose={() => setSelectedRecipe(null)}
          onStartCooking={onStartCooking}
        />
      )}
    </div>
  );
}

// Zone 2: DietDoctor-style Hero — left checklist + right food photo
function HeroSection({ onStartAssessment, onExploreDemo }) {
  return (
    <section id="hero">
      <div className="hero-section">
        {/* Left Content */}
        <div className="hero-left-content">
          <div className="hero-eyebrow-pill">
            <Icon.leaf className="eyebrow-leaf" />
            {t("Whole-Food Clinical Nutrition")}
          </div>

          <h1 className="hero-main-heading">
            {t("Nourishing real food,")} <span>{t("scientifically tailored")}</span> {t("to your body.")}
          </h1>

          <p className="hero-subdescription">
            {t("Build a daily or weekly meal plan with recipes, estimated nutrition, and a grocery list.")}
          </p>

          <div className="hero-actions-group">
            <button
              type="button"
              className="btn-hero-primary"
              onClick={onStartAssessment}
              id="hero-cta-assessment"
            >
              {t("Create my plan")}
            </button>

            <button
              type="button"
              className="btn-hero-secondary"
              onClick={onExploreDemo}
              id="hero-cta-demo"
            >
              {t("Explore sample plan")}
            </button>
          </div>
          <p className="hero-no-commitment">{t("100% free & open. No credit card or account needed.")}</p>

        </div>

        {/* Right Side — Real Food Photo */}
        <div className="hero-visual-wrapper">
          <div className="hero-photo-container">
            <img
              src="./assets/hero_food.jpg"
              alt="Vibrant whole-foods Mediterranean nourishment bowl with quinoa, avocado, edamame, fresh vegetables, and infused water"
              loading="eager"
            />
            <div className="hero-photo-tag-top">
              <span className="hero-organic-badge">
                <Icon.leaf className="hero-badge-leaf" />
                {t("100% Whole Foods • High Vitality")}
              </span>
            </div>
            <div className="hero-floating-stats">
              <div className="hero-floating-header">
                <span className="hero-floating-pill-label">{t("Daily Nourishment Protocol")}</span>
                <span className="hero-floating-micro-badge">{t("Metabolic Balance")}</span>
              </div>
              <div className="hero-floating-metrics-grid">
                <div className="hero-stat-bubble">
                  <span className="hero-stat-bubble-val green">2,100</span>
                  <span className="hero-stat-bubble-lbl">{t("Energy (kcal)")}</span>
                </div>
                <div className="hero-stat-divider" />
                <div className="hero-stat-bubble">
                  <span className="hero-stat-bubble-val">140g</span>
                  <span className="hero-stat-bubble-lbl">{t("Protein")}</span>
                </div>
                <div className="hero-stat-divider" />
                <div className="hero-stat-bubble">
                  <span className="hero-stat-bubble-val amber">38g</span>
                  <span className="hero-stat-bubble-lbl">{t("Prebiotic Fiber")}</span>
                </div>
                <div className="hero-stat-divider" />
                <div className="hero-stat-bubble">
                  <span className="hero-stat-bubble-val blue">3.0 L</span>
                  <span className="hero-stat-bubble-lbl">{t("Hydration")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Zone 3: Dietary approach cards (DietDoctor-style Guides)
const ARCHETYPES_LIST = [
  {
    id: "balanced",
    name: "Balanced nutrition",
    macroSplit: "30P • 45C • 25F",
    dietVal: "balanced",
    goalVal: "maintain",
    image: "./assets/recipe_salad.jpg",
    desc: "A nutrient-dense split for sustained everyday vitality, steady energy, and wellbeing.",
  },
  {
    id: "vegetarian",
    name: "Vegetarian diet",
    macroSplit: "25P • 50C • 25F",
    dietVal: "indian vegetarian",
    goalVal: "maintain",
    image: "./assets/recipe_oatmeal.jpg",
    desc: "Wholesome plant-rich staples, lentils, whole grains, dairy, and seasonal garden produce.",
  },
  {
    id: "vegan",
    name: "Plant-based diet",
    macroSplit: "20P • 60C • 20F",
    dietVal: "indian vegan",
    goalVal: "maintain",
    image: "./assets/recipe_parfait.jpg",
    desc: "Purely plant-derived meals rich in fiber, micronutrients, and clean anti-inflammatory fuel.",
  },
  {
    id: "low-carb",
    name: "Low-carb diet",
    macroSplit: "30P • 20C • 50F",
    dietVal: "balanced",
    goalVal: "weight_loss",
    image: "./assets/recipe_salmon.jpg",
    desc: "Healthy fats and reduced carbohydrates to stabilize blood sugar and accelerate fat loss.",
  },
  {
    id: "high-protein",
    name: "High-protein diet",
    macroSplit: "35P • 45C • 20F",
    dietVal: "balanced",
    goalVal: "muscle_gain",
    image: "./assets/hero_food.jpg",
    desc: "Higher protein targets for lean muscle preservation, satiety, and active metabolic support.",
  },
];

// Zone 3: DietDoctor-style Guide Cards (like "Keto for beginners", "Low-carb diet", "High-protein diet")
function DietaryArchetypeStrip({ selectedArchetype, onSelectArchetype }) {
  return (
    <section className="archetypes-section" aria-label={t("Choose your dietary approach")}>
      <div className="archetypes-inner">
        <div className="archetypes-header">
          <h2 className="archetypes-title">{t("Choose your dietary approach")}</h2>
        </div>

        <div className="archetypes-circle-grid">
          {ARCHETYPES_LIST.map((arch) => {
            const isActive = selectedArchetype === arch.id;
            return (
              <button
                key={arch.id}
                type="button"
                className={`archetype-circle-btn ${isActive ? "active" : ""}`}
                onClick={() => onSelectArchetype(arch)}
                aria-pressed={isActive}
              >
                <div className="archetype-circle-icon">
                  <img src={arch.image} alt="" loading="lazy" />
                </div>
                <div className="archetype-card-body">
                  <span className="archetype-guide-badge">{t("Guide")}</span>
                  <span className="archetype-circle-name">{t(arch.name)}</span>
                  <span className="archetype-circle-split">{arch.macroSplit}</span>
                  <p className="archetype-card-desc">{t(arch.desc)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// Zone 4: DietDoctor-style About Section with real photo cards
function EvidenceSection() {
  return (
    <>
      <section className="evidence-split-section" id="methodology" aria-label="About The Engine">
        {/* Left Column: Photo cards */}
        <div className="evidence-visual-col">
          <div className="evidence-img-card tall">
            <img src="./assets/meal_prep.jpg" alt="Woman preparing healthy Indian meal" loading="lazy" />
            <div className="card-overlay" />
            <div className="card-label">
              <div className="evidence-card-title">{t("Fresh Meal Prep")}</div>
              <div className="evidence-card-desc">{t("Step-by-step easy home cooking")}</div>
            </div>
          </div>
          <div className="evidence-img-card card-alt">
            <img src="./assets/hero_food.jpg" alt="Nutrient-dense meal spread" loading="lazy" />
            <div className="card-overlay" />
            <div className="card-label">
              <div className="evidence-card-title">{t("Nutrient-Dense")}</div>
              <div className="evidence-card-desc">{t("Whole foods rich in vitamins & minerals")}</div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="evidence-content-col">
          <div className="evidence-tag">{t("About The Platform")}</div>
          <h2 className="evidence-title">{t("Precision Nutrition & Delicious Recipes Delivered")}</h2>
          <p className="evidence-lead">
            {t("We ease your everyday routine and make healthy eating delicious, affordable, and effortless. At Smart Nutrition, you can generate:")}
          </p>

          <ul className="evidence-checklist">
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("Personalized Caloric Targets")}</span>
            </li>
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("Balanced Macronutrients")}</span>
            </li>
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("7-Day Weekly Meal Plans")}</span>
            </li>
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("Categorized Grocery Lists")}</span>
            </li>
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("Dynamic Hydration Goal")}</span>
            </li>
            <li className="evidence-check-item">
              <span className="evidence-check-icon">✓</span>
              <span>{t("100% Free Public Utility")}</span>
            </li>
          </ul>

          <p className="evidence-footnote">
            {t("Our algorithm balances energy expenditure equations (Mifflin-St Jeor) with macronutrient density to ensure sustainable, long-term health and peak vitality.")}
          </p>
        </div>
      </section>

      {/* Membership-style promo banner */}
      <div className="evidence-promo-banner">
        <div className="evidence-promo-card">
          <div className="evidence-promo-content">
            <div className="promo-kicker">{t("Weekly Planner")}</div>
            <h3>{t("Wish someone else would plan dinner?")}</h3>
            <p>
              {t("We’ve got you. Unlock personalized meal plans, complete recipe library with step-by-step cooking instructions, and categorized grocery lists that make healthy eating simple, enjoyable, and delicious.")}
            </p>
            <button
              type="button"
              className="btn-promo-cta"
              onClick={() => { const el = document.getElementById("protocol-engine"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}
            >
              {t("Generate my free plan")}
            </button>
          </div>
          <div className="evidence-promo-photos">
            <div className="photo-thumb">
              <img src="./assets/recipe_oatmeal.jpg" alt="Banana peanut oats bowl" loading="lazy" />
            </div>
            <div className="photo-thumb">
              <img src="./assets/recipe_salad.jpg" alt="Orange and peanut crunch salad" loading="lazy" />
            </div>
            <div className="photo-thumb">
              <img src="./assets/recipe_salmon.jpg" alt="Lime herb grilled fish with vegetables" loading="lazy" />
            </div>
            <div className="photo-thumb">
              <img src="./assets/recipe_parfait.jpg" alt="Banana pomegranate curd parfait" loading="lazy" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// Zone 5: 3-Step Process & 2 Split Promo Cards
function StepsSection({ onStep1Click }) {
  return (
    <section className="steps-workflow-section" id="how-it-works" aria-label="How it works">
      <div className="steps-header">
        <span className="section-eyebrow">{t("How it works")}</span>
        <h2 className="section-title">{t("A personalized plan in three steps")}</h2>
        <p className="steps-intro-text">
          {t("We calculate your metabolic requirements with precision, then translate them into meals you will actually look forward to.")}
        </p>
      </div>

      {/* 3 Step Cards */}
      <div className="steps-cards-row">
        <div
          className="step-flow-card"
          onClick={onStep1Click}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onStep1Click(); }}
        >
          <span className="step-numeral">01</span>
          <h3 className="step-title-num">{t("Enter your details")}</h3>
          <p className="step-description-text">
            {t("Add your age, height, weight, activity level, and dietary preferences to the form below.")}
          </p>
        </div>

        <div
          className="step-flow-card"
          onClick={onStep1Click}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onStep1Click(); }}
        >
          <span className="step-numeral">02</span>
          <h3 className="step-title-num">{t("We build your targets")}</h3>
          <p className="step-description-text">
            {t("Your plan balances calories, protein, carbohydrates, and healthy fats around your goal.")}
          </p>
        </div>

        <div
          className="step-flow-card"
          onClick={onStep1Click}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onStep1Click(); }}
        >
          <span className="step-numeral">03</span>
          <h3 className="step-title-num">{t("Cook, eat, and track")}</h3>
          <p className="step-description-text">
            {t("Follow your daily meals, open step-by-step recipes, and log hydration as you go.")}
          </p>
        </div>
      </div>

      {/* Single Weekly Meal Planner Card */}
      <div
        className="single-promo-banner"
        onClick={onStep1Click}
        style={{ cursor: "pointer" }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onStep1Click(); }}
      >
        <div className="single-promo-content">
          <span className="promo-badge-tag">{t("7-Day Variety")}</span>
          <h3 className="promo-banner-title">{t("Weekly Meal Planner")}</h3>
          <p className="promo-banner-desc">{t("7 days of varied, nutritionally balanced meal plans tailored to your unique body metrics.")}</p>
        </div>
        <button
          type="button"
          className="btn-promo-cta"
          onClick={(e) => {
            e.stopPropagation();
            onStep1Click();
          }}
        >
          {t("Build 7-Day Plan →")}
        </button>
      </div>
    </section>
  );
}

// Zone 6: DietDoctor-style Recipe Cards with real photos
const SHOWCASE_PRODUCTS = [
  {
    id: "prod-1",
    category: ["all", "breakfast"],
    title: "Banana Peanut Oats Bowl",
    img: "./assets/recipe_oatmeal.jpg",
    label: "Breakfast",
    calories: "380 kcal",
    time: "10 min",
    difficulty: "Easy",
    recipe: {
      name: "Banana & Peanut Butter Oats",
      approx_calories: 380,
      prep_time: "5 mins",
      cook_time: "5 mins",
      difficulty: "Easy",
      ingredients: ["1/2 cup Rolled Oats", "1 cup Milk (or water)", "1 Ripe Banana (sliced)", "1 tbsp Peanut Butter", "1/4 tsp Cinnamon"],
      instructions: [
        "Simmer rolled oats in milk or water over medium heat for 4-5 minutes.",
        "Stir in the peanut butter until it melts into the oats.",
        "Top with sliced banana, sprinkle cinnamon, and serve warm."
      ]
    }
  },
  {
    id: "prod-2",
    category: ["all", "mains"],
    title: "Lime & Herb Grilled Fish",
    img: "./assets/recipe_salmon.jpg",
    label: "Lunch",
    calories: "520 kcal",
    time: "15 min",
    difficulty: "Medium",
    recipe: {
      name: "Lime & Herb Grilled Fish Bowl",
      approx_calories: 520,
      prep_time: "5 mins",
      cook_time: "10 mins",
      difficulty: "Medium",
      ingredients: ["180g Fish Fillets (Rohu/Tilapia/Basa)", "1 Fresh Lime", "1 cup Steamed Vegetables", "1/2 cup Cooked Rice", "1 tbsp Cooking Oil"],
      instructions: [
        "Rub the fish with lime juice, salt, pepper, and herbs; rest for 5 minutes.",
        "Pan-sear in oil for 3-4 minutes per side until golden and flaky.",
        "Serve alongside warm rice and steamed vegetables."
      ]
    }
  },
  {
    id: "prod-3",
    category: ["all", "snacks"],
    title: "Banana Pomegranate Curd Parfait",
    img: "./assets/recipe_parfait.jpg",
    label: "Snack",
    calories: "320 kcal",
    time: "5 min",
    difficulty: "Easy",
    recipe: {
      name: "Banana & Pomegranate Curd Parfait",
      approx_calories: 320,
      prep_time: "5 mins",
      cook_time: "0 mins",
      difficulty: "Easy",
      ingredients: ["1 cup Thick Curd (or hung curd)", "1 Ripe Banana (sliced)", "1/4 cup Pomegranate Seeds", "2 tbsp Roasted Peanuts (crushed)", "1 tsp Honey"],
      instructions: [
        "Layer thick curd in a glass or bowl.",
        "Add banana slices and pomegranate seeds.",
        "Top with crushed roasted peanuts and drizzle honey."
      ]
    }
  },
  {
    id: "prod-4",
    category: ["all", "salads"],
    title: "Orange & Peanut Crunch Salad",
    img: "./assets/recipe_salad.jpg",
    label: "Dinner",
    calories: "310 kcal",
    time: "8 min",
    difficulty: "Easy",
    recipe: {
      name: "Orange, Carrot & Peanut Salad",
      approx_calories: 310,
      prep_time: "8 mins",
      cook_time: "0 mins",
      difficulty: "Easy",
      ingredients: ["1 Sweet Orange (segments)", "1 Grated Carrot", "1 Cucumber (chopped)", "2 tbsp Roasted Peanuts", "1/2 tsp Chaat Masala + Lemon Juice"],
      instructions: [
        "Peel and segment the orange, reserving any juice.",
        "Toss grated carrot and chopped cucumber with the reserved juice and chaat masala.",
        "Top with orange segments and roasted peanuts, finish with a squeeze of lemon."
      ]
    }
  }
];

function ProtocolMatrixShowcase({ onSelectRecipe }) {
  const [activeCategory, setActiveCategory] = React.useState("all");

  const filtered = SHOWCASE_PRODUCTS.filter((item) =>
    activeCategory === "all" ? true : item.category.includes(activeCategory)
  );

  return (
    <section className="showcase-matrix-section" id="macro-matrix" aria-label="Popular Recipes">
      <div className="showcase-header">
        <div className="showcase-subtitle-tag">{t("From the recipe library")}</div>
        <h2 className="showcase-main-title">{t("Recipes worth cooking tonight")}</h2>
        <p className="showcase-desc">
          {t("Balanced, everyday meals from the same library used to build your plan — with full ingredients and methods.")}
        </p>
      </div>

      {/* Tabs — underline style */}
      <div className="showcase-tabs-row" role="tablist" aria-label="Recipe categories">
        {[
          { id: "all", label: t("All recipes") },
          { id: "breakfast", label: t("Breakfast") },
          { id: "mains", label: t("Mains") },
          { id: "snacks", label: t("Snacks") },
          { id: "salads", label: t("Salads") },
        ].map(t => (
          <button
            key={t.id}
            type="button"
            className={`showcase-tab-btn ${activeCategory === t.id ? "active" : ""}`}
            onClick={() => setActiveCategory(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Recipe Cards with real photos */}
      <div className="showcase-cards-grid">
        {filtered.map((item) => (
          <div className="showcase-item-card" key={item.id} onClick={() => onSelectRecipe(item.recipe)}>
            <div className="showcase-item-visual">
              <img src={item.img} alt={item.title} loading="lazy" />
              <span className="recipe-cal-badge">{item.calories}</span>
            </div>
            <div className="showcase-card-body">
              <div className="recipe-rating-row">
                <span className="recipe-rating-num">{t(item.label)}</span>
              </div>
              <h3 className="showcase-item-name">{t(item.title)}</h3>
              <div className="showcase-item-meta">
                <span>{t(item.time)}</span>
                <span className="meta-dot" />
                <span>{t(item.difficulty)}</span>
              </div>
              <button
                type="button"
                className="showcase-item-btn"
                onClick={(e) => { e.stopPropagation(); onSelectRecipe(item.recipe); }}
              >
                {t("View recipe")}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="check-all-recipes-wrap">
        <button
          type="button"
          className="btn-check-all-recipes"
          onClick={() => { const el = document.getElementById("protocol-engine"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}
        >
          {t("Build a plan with these recipes")}
        </button>
      </div>
    </section>
  );
}

// Institutional footer with columns (DietDoctor-style)
function InstitutionalFooter({ onNavigateSection, onSelectDiet, onShowLegalModal }) {
  return (
    <footer className="institutional-footer" id="footer-trust" aria-label="Footer">
      <div className="footer-inner">
        <div className="footer-top-grid">
          <div className="footer-brand-col">
            <div className="footer-brand-title">
              <Icon.leaf className="footer-brand-mark" />
              <span className="footer-brand-name">Smart<span>Nutrition</span></span>
            </div>
            <p>{t("Your free personal nutrition engine. Evidence-based meal plans, macro targets, and grocery lists — all in one place.")}</p>
          </div>

          <div>
            <div className="footer-col-title">{t("Platform")}</div>
            <div className="footer-col-links">
              <button type="button" onClick={() => onNavigateSection("hero")}>{t("Home")}</button>
              <button type="button" onClick={() => onNavigateSection("methodology")}>{t("About Us")}</button>
              <button type="button" onClick={() => onNavigateSection("macro-matrix")}>{t("Recipes")}</button>
              <button type="button" onClick={() => onNavigateSection("how-it-works")}>{t("How It Works")}</button>
            </div>
          </div>

          <div>
            <div className="footer-col-title">{t("Nutrition Plans")}</div>
            <div className="footer-col-links">
              <button type="button" onClick={() => onNavigateSection("protocol-engine")}>{t("1-Day Plan")}</button>
              <button type="button" onClick={() => onNavigateSection("protocol-engine")}>{t("7-Day Weekly Plan")}</button>
              <button type="button" onClick={() => onNavigateSection("protocol-engine")}>{t("Grocery Lists")}</button>
              <button type="button" onClick={() => onNavigateSection("protocol-engine")}>{t("Hydration Tracker")}</button>
            </div>
          </div>

          <div>
            <div className="footer-col-title">{t("Diet Types")}</div>
            <div className="footer-col-links">
              <button type="button" onClick={() => onSelectDiet ? onSelectDiet("indian vegetarian") : onNavigateSection("protocol-engine")}>{t("Indian Vegetarian")}</button>
              <button type="button" onClick={() => onSelectDiet ? onSelectDiet("indian vegan") : onNavigateSection("protocol-engine")}>{t("Vegan")}</button>
              <button type="button" onClick={() => onSelectDiet ? onSelectDiet("indian non-vegetarian") : onNavigateSection("protocol-engine")}>{t("Non-Vegetarian")}</button>
              <button type="button" onClick={() => onSelectDiet ? onSelectDiet("balanced") : onNavigateSection("protocol-engine")}>{t("Balanced")}</button>
            </div>
          </div>
        </div>

        <div className="footer-bottom-row">
          <div className="footer-copyright">
            {t("© 2026 Smart Nutrition. All rights reserved.")}
          </div>
          <div className="footer-links-row">
            <button type="button" onClick={() => onShowLegalModal && onShowLegalModal("privacy")}>{t("Privacy Policy")}</button>
            <button type="button" onClick={() => onShowLegalModal && onShowLegalModal("terms")}>{t("Terms of Service")}</button>
            <button type="button" onClick={() => onShowLegalModal && onShowLegalModal("contact")}>{t("Contact")}</button>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Calorie Progress Tracker
// ---------------------------------------------------------------------------
function CalorieTracker({ plan, eatenMeals, onToggleMeal, currentDay = "Monday" }) {
  const meals = plan.is_weekly && plan.days
    ? (plan.days[currentDay]?.meals || Object.values(plan.days)[0]?.meals || [])
    : (plan.meals || []);

  const target = plan.target_calories || 2000;
  const eaten = meals.reduce((sum, m) => eatenMeals[m.name] ? sum + (m.approx_calories || 0) : sum, 0);
  const pct = Math.min(100, Math.round((eaten / target) * 100));
  const remaining = Math.max(0, target - eaten);

  // Compute macro targets & eaten macros
  const targetP = plan.target_macros?.protein_g || 120;
  const targetC = plan.target_macros?.carbs_g || 200;
  const targetF = plan.target_macros?.fats_g || 50;

  let eatenP = 0;
  let eatenC = 0;
  let eatenF = 0;

  meals.forEach((m) => {
    if (eatenMeals[m.name] && m.macros) {
      eatenP += Number(m.macros.protein_g) || 0;
      eatenC += Number(m.macros.carbs_g) || 0;
      eatenF += Number(m.macros.fats_g) || 0;
    }
  });

  const pPct = Math.min(100, Math.round((eatenP / targetP) * 100));
  const cPct = Math.min(100, Math.round((eatenC / targetC) * 100));
  const fPct = Math.min(100, Math.round((eatenF / targetF) * 100));

  const slotLabels = [t("Breakfast"), t("Lunch"), t("Dinner"), t("Snack")];

  return (
    <div className="calorie-tracker-card">
      <div className="calorie-tracker-header">
        <div className="calorie-tracker-heading">
          <h3>{t("Today's progress")}</h3>
          <p>{t("Select a meal to mark it eaten and update your totals.")}</p>
        </div>
        <span className={`calorie-pct-badge ${pct >= 100 ? "complete" : ""}`}>{pct}{t("% eaten")}</span>
      </div>

      <div className="calorie-progress-bar-track">
        <div className="calorie-progress-bar-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="calorie-stats-row">
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Target")}</span>
          <span className="calorie-stat-val">{target} {t("kcal")}</span>
        </div>
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Eaten")}</span>
          <span className="calorie-stat-val positive">{eaten} {t("kcal")}</span>
        </div>
        <div className="calorie-stat-box">
          <span className="calorie-stat-label">{t("Remaining")}</span>
          <span className="calorie-stat-val">{remaining} {t("kcal")}</span>
        </div>
      </div>

      {/* Target vs eaten macro progress */}
      <div className="macro-progress-tracker-grid">
        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Protein")}</span>
            <span className="macro-prog-nums">{eatenP} / {targetP}g ({pPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-protein" style={{ width: `${pPct}%` }} />
          </div>
        </div>

        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Carbs")}</span>
            <span className="macro-prog-nums">{eatenC} / {targetC}g ({cPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-carbs" style={{ width: `${cPct}%` }} />
          </div>
        </div>

        <div className="macro-prog-box">
          <div className="macro-prog-top">
            <span className="macro-prog-label">{t("Fats")}</span>
            <span className="macro-prog-nums">{eatenF} / {targetF}g ({fPct}%)</span>
          </div>
          <div className="macro-prog-track">
            <div className="macro-prog-fill fill-fats" style={{ width: `${fPct}%` }} />
          </div>
        </div>
      </div>

      <div className="calorie-meals-grid">
        {meals.map((meal, idx) => {
          const isEaten = !!eatenMeals[meal.name];
          return (
            <button
              key={meal.name}
              type="button"
              className={`calorie-meal-btn ${isEaten ? "eaten" : ""}`}
              onClick={() => onToggleMeal(meal.name)}
              aria-pressed={isEaten}
            >
              <span className="calorie-meal-slot">{slotLabels[idx] || `Meal ${idx + 1}`}</span>
              <span className="calorie-meal-name">{t((meal.name || "").replace(/^(breakfast|lunch|dinner|snack)[:\s-]*/i, ""))}</span>
              <span className="calorie-meal-cal">{meal.approx_calories} {t("kcal")}</span>
              {isEaten && <span className="calorie-meal-check" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// "What's in My Fridge?" Smart Pantry Matcher
// ---------------------------------------------------------------------------
const STAPLE_CHIPS = [
  "Spinach", "Paneer", "Eggs", "Oats", "Curd", "Rice",
  "Chickpeas", "Chicken", "Tomatoes", "Tofu", "Lentils", "Cucumber"
];

function PantryMatcher({ diet, allergies, onOpenRecipe, onStartCooking }) {
  const [selectedPantry, setSelectedPantry] = useState(["Spinach", "Paneer", "Tomatoes"]);
  const [customInput, setCustomInput] = useState("");

  const handleToggleStaple = (chip) => {
    setSelectedPantry((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    const val = customInput.trim();
    if (!val) return;
    if (!selectedPantry.map((s) => s.toLowerCase()).includes(val.toLowerCase())) {
      setSelectedPantry((prev) => [...prev, val]);
    }
    setCustomInput("");
  };

  const handleRemove = (item) => {
    setSelectedPantry((prev) => prev.filter((c) => c !== item));
  };

  // Rank meals by how many selected pantry items they contain
  const matchedMeals = React.useMemo(() => {
    if (selectedPantry.length === 0) return [];
    const exclusions = Array.isArray(allergies) ? allergies : (allergies || "").split(",").map((term) => term.trim()).filter(Boolean);
    return filterAllergies(getAllCatalogMeals(diet), exclusions)
      .map((meal) => ({ meal, ...matchPantry(meal.ingredients || [], selectedPantry) }))
      .filter(({ found }) => found.length > 0)
      .sort((a, b) => a.missing.length - b.missing.length || b.found.length - a.found.length)
      .slice(0, 6);
  }, [selectedPantry, diet, allergies]);

  return (
    <section id="pantry-matcher" className="pantry-matcher-section" aria-labelledby="pantry-title">
      <div className="pantry-matcher-card">
        <header className="pantry-header">
          <div className="pantry-tag">
            <Icon.leaf style={{ width: 14, height: 14 }} />
            {t("Pantry matcher")}
          </div>
          <h2 id="pantry-title" className="pantry-title">{t("What's in your fridge right now?")}</h2>
          <p className="pantry-description">
            {t("Add what you have to see matching recipes and what you still need.")}
            {" "}{t("Diet: {diet}. Your listed exclusions are applied.", { diet: t(diet || "balanced") })}
          </p>
        </header>

        <div className="pantry-workspace">
          <aside className="pantry-controls-wrap" aria-labelledby="pantry-ingredients-title">
            <h3 id="pantry-ingredients-title">{t("Your ingredients")}</h3>
            <form className="pantry-input-row" onSubmit={handleAddCustom}>
              <input
                type="text"
                className="pantry-text-input"
                aria-label={t("Ingredient name")}
                placeholder={t("e.g. sweet potato")}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
              />
              <button className="btn-add-ingredient" type="submit" disabled={!customInput.trim()} aria-label={t("Add ingredient")}>
                {t("Add")}
              </button>
            </form>

            <div>
              <div className="pantry-staples-label">{t("Popular staple pantry items:")}</div>
              <div className="pantry-staple-chips">
                {STAPLE_CHIPS.map((chip) => {
                  const isSelected = selectedPantry.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      className={`staple-chip ${isSelected ? "selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => handleToggleStaple(chip)}
                    >
                      <span aria-hidden="true">{isSelected ? "✓" : "+"}</span> {t(chip)}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPantry.length > 0 && (
              <div className="pantry-active-tags">
                <span className="pantry-active-label">{t("In your kitchen ({n}):", { n: selectedPantry.length })}</span>
                {selectedPantry.map((item) => (
                  <span key={item} className="active-ingr-pill">
                    {t(item)}
                    <button
                      type="button"
                      className="btn-remove-ingr"
                      onClick={() => handleRemove(item)}
                      aria-label={t("Remove {ingredient}", { ingredient: t(item) })}
                    >
                      ×
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  className="btn-clear-pantry"
                  onClick={() => setSelectedPantry([])}
                >
                  {t("Clear all")}
                </button>
              </div>
            )}
          </aside>

          {/* Results */}
          <div className="pantry-results">
            <div className="pantry-results-header">
              <h3>{t("Recipe matches")}</h3>
              <span className="pantry-results-count" role="status">
                {matchedMeals.length > 0
                  ? t("{n} recipes", { n: matchedMeals.length })
                  : selectedPantry.length === 0
                  ? t("Select ingredients above to find matching meals.")
                  : t("No matching recipes found with these exact ingredients.")}
              </span>
            </div>

            {matchedMeals.length > 0 ? (
              <div className="pantry-results-grid">
                {matchedMeals.map(({ meal, found, missing }) => {
                  const slot = meal.name.match(/^(Breakfast|Lunch|Dinner|Snack):\s*/i);
                  const title = t(meal.name);
                  const total = found.length + missing.length;
                  return (
                    <article key={meal.name} className={`pantry-meal-card ${missing.length ? "" : "pantry-meal-ready"}`}>
                      <div className="pantry-meal-card-top">
                        {slot && <span className="pantry-meal-slot">{t(slot[1])}</span>}
                        <h4 className="pantry-meal-name">{slot ? title.replace(/^[^:]+:\s*/, "") : title}</h4>
                        <div className="pantry-meal-macros">
                          <span><strong>{meal.approx_calories}</strong> {t("kcal")}</span>
                          <span><strong>{meal.macros?.protein_g || 0}g</strong> {t("Protein")}</span>
                          {meal.cook_time && <span>{meal.cook_time}</span>}
                        </div>
                        <div className="pantry-readiness">
                          <div className="pantry-match-badge">
                            {t("You have {have} of {total} ingredients", { have: found.length, total })}
                          </div>
                          <progress className="pantry-match-meter" aria-label={t("Ingredients matched")} value={found.length} max={total} />
                          {missing.length ? (
                            <div className="pantry-missing">
                              <span>{t("Still needed:")}</span>
                              <ul>{missing.map((item, index) => <li key={index}>{t(item)}</li>)}</ul>
                            </div>
                          ) : <p className="pantry-ready-message">{t("All listed ingredients matched.")}</p>}
                        </div>
                      </div>

                      <div className="pantry-meal-actions">
                        <button
                          type="button"
                          className={missing.length ? "btn-pantry-primary" : "btn-pantry-secondary"}
                          aria-haspopup="dialog"
                          onClick={() => onOpenRecipe(meal)}
                        >
                          {t("Recipe Details")}
                        </button>
                        <button
                          type="button"
                          className={missing.length ? "btn-pantry-secondary" : "btn-pantry-primary"}
                          aria-haspopup="dialog"
                          onClick={() => onStartCooking(meal)}
                        >
                          {t("Cook")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : selectedPantry.length > 0 ? (
              <div className="pantry-empty-prompt">
                {t("Try clicking popular staples like")} <strong>{t("Spinach")}</strong>, <strong>{t("Paneer")}</strong>, {t("or")} <strong>{t("Oats")}</strong>.
              </div>
            ) : (
              <div className="pantry-empty-prompt">{t("Add a few ingredients to get started.")}</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// Main Root Application
function loadBrowserHistory() {
  try {
    const history = JSON.parse(localStorage.getItem("smart_nutrition_history") || "[]");
    return Array.isArray(history) ? history.filter((plan) => plan && typeof plan === "object").slice(0, 10)
      .map((plan) => ({ ...plan, browserId: plan.browserId || createBrowserPlanId() })) : [];
  } catch {
    return [];
  }
}

function updatePlanMeals(plan, dayName, update) {
  const day = plan.is_weekly ? plan.days?.[dayName] : plan;
  if (!day?.meals) return plan;
  const meals = update(day.meals, day.target_calories ?? plan.target_calories);
  if (!meals || meals === day.meals) return plan;
  const updatedDay = { ...day, meals, ...mealTotals(meals) };
  return plan.is_weekly ? { ...plan, days: { ...plan.days, [dayName]: updatedDay } } : updatedDay;
}

function App() {
  const emptyForm = {
    name: "",
    age: "",
    sex: "male",
    height_cm: "",
    weight_kg: "",
    activity: "medium",
    goal: "maintain",
    diet: "indian vegetarian",
    allergies: "",
    conditions: [],
    cuisine: "any",
    budget: "medium",
  };

  const [form, setForm] = useState(emptyForm);

  const [mealPlan, setMealPlan] = useState(null);
  const [planProfile, setPlanProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generatingType, setGeneratingType] = useState("1day");
  const [history, setHistory] = useState(loadBrowserHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [historyAction, setHistoryAction] = useState(null);
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem("smart_nutrition_lang");
      if (saved === "mr" || saved === "en") return saved;
    } catch {}
    return "en";
  });
  setLang(lang); // set before child components render

  const [statusMessage, setStatusMessage] = useState(t("Add your profile details to create a personalized, goal-based nutrition plan."));
  const [selectedArchetype, setSelectedArchetype] = useState("balanced");
  const [previewRecipe, setPreviewRecipe] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const mobileNavButton = useRef(null);
  const [unitSystem, setUnitSystem] = useState("metric"); // "metric" | "imperial"
  const [eatenMeals, setEatenMeals] = useState({}); // { "mealName": true }
  const [cookingMeal, setCookingMeal] = useState(null);
  const [showFridgeSheet, setShowFridgeSheet] = useState(false);
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [legalModal, setLegalModal] = useState(null);

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("smart_nutrition_theme");
      if (saved === "dark" || saved === "light") return saved;
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "dark";
      }
    } catch {}
    return "light";
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute("data-theme", theme);
      document.body.className = `theme-${theme}`;
      localStorage.setItem("smart_nutrition_theme", theme);
    } catch (e) {
      console.error(e);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  useEffect(() => {
    try {
      localStorage.setItem("smart_nutrition_lang", lang);
    } catch (e) {
      console.error(e);
    }
    document.documentElement.setAttribute("lang", lang === "mr" ? "mr" : "en");
    document.documentElement.setAttribute("data-lang", lang === "mr" ? "mr" : "en");
  }, [lang]);

  const toggleLang = () => setLangState((p) => (p === "en" ? "mr" : "en"));

  const handleSelectArchetype = (arch) => {
    setSelectedArchetype(arch.id);
    setForm((prev) => ({
      ...prev,
      diet: arch.dietVal,
      goal: arch.goalVal,
    }));
    setStatusMessage(t("Calibrated to {name} ({split}). Ready to generate plan.", { name: t(arch.name), split: arch.macroSplit }));
    const el = document.getElementById("protocol-engine");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleFooterSelectDiet = (dietValue) => {
    setForm((prev) => ({ ...prev, diet: dietValue }));
    setStatusMessage(t("Diet preference set to {diet}. Ready to calculate plan.", { diet: t(dietValue) }));
    const el = document.getElementById("protocol-engine");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleShowLegalModal = (type) => {
    if (type === "privacy") {
      setLegalModal({
        title: t("Privacy Policy"),
        body: [
          t("The app saves recent plans, hydration logs, and display preferences in this browser. Clear this site's browser data to remove them. The built-in planner calculates meals on this device. If a server is configured, your profile is sent to that server for planning and may be processed by its configured AI provider."),
          t("Saved plans include the diet and exclusions used for meal swaps."),
        ].join(" ")
      });
    } else if (type === "terms") {
      setLegalModal({
        title: t("Terms of Service"),
        body: t("Smart Nutrition provides general meal-planning estimates. Check recipe ingredients and product labels before cooking. Nutrition estimates and preferences do not replace advice from a qualified healthcare professional.")
      });
    } else if (type === "contact") {
      setLegalModal({
        title: t("Contact & Clinical Feedback"),
        body: t("Report a problem or share feedback on GitHub. Leave personal and health information out of public issues."),
        url: "https://github.com/abhishek7ab/Smart-Nutrition-Assistant/issues"
      });
    }
  };

  const handleNavigateSection = (sectionId) => {
    const el = document.getElementById(sectionId) || (sectionId === "hero" ? document.querySelector(".hero-section") : null);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const closeMobileNav = () => {
    setNavOpen(false);
    mobileNavButton.current?.focus();
  };

  const selectMobileSection = (sectionId) => {
    setNavOpen(false);
    const section = document.getElementById(sectionId);
    const target = section?.querySelector("h2") || section;
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: "smooth" });
    }
  };

  const toggleUnitSystem = () => setUnitSystem((prev) => prev === "metric" ? "imperial" : "metric");

  const resetForm = () => {
    setForm({ ...emptyForm });
    setMealPlan(null);
    setPlanProfile(null);
    setStatusMessage(t("Form cleared. Start again with your latest profile details."));
  };

  const loadDemoProfile = (autoGenerate = false) => {
    setUnitSystem("metric");
    const demo = {
      name: "Aarav Sharma",
      age: "28",
      sex: "male",
      height_cm: "178",
      weight_kg: "74",
      activity: "medium",
      goal: "maintain",
      diet: "indian vegetarian",
      allergies: "nuts",
      conditions: [],
      cuisine: "indian",
      budget: "medium",
    };
    setForm(demo);
    if (autoGenerate) {
      handleGeneratePlan("1day", demo);
    } else {
      setStatusMessage(t("Demo profile loaded. Choose a 1-day or 7-day plan below."));
    }
  };

  useEffect(() => {
    if (!mealPlan?.browserId) return;
    setHistory((plans) => [mealPlan, ...plans.filter((plan) => plan.browserId !== mealPlan.browserId)].slice(0, 10));
  }, [mealPlan]);

  useEffect(() => {
    try {
      localStorage.setItem("smart_nutrition_history", JSON.stringify(history));
    } catch {
      // Keep history available for the current session if browser storage is unavailable.
    }
  }, [history]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const metricValue = name === "height_cm" || name === "weight_kg" ? toMetricMeasurement(value, name, unitSystem) : value;
    setForm((previous) => ({ ...previous, [name]: metricValue }));
    if (statusMessage) {
      setStatusMessage(t("Add your profile details to create a personalized, goal-based nutrition plan."));
    }
  };

  const handleConditionToggle = (conditionId) => {
    const current = Array.isArray(form.conditions) ? form.conditions : [];
    const updated = current.includes(conditionId)
      ? current.filter((c) => c !== conditionId)
      : [...current, conditionId];
    setForm({ ...form, conditions: updated });
  };

  const calculateLiveMetrics = () => {
    if (invalidMeasurements(form).length) return null;
    const h = Number(form.height_cm);
    const w = Number(form.weight_kg);
    const age = Number(form.age);

    const bmi = (w / ((h / 100) * (h / 100))).toFixed(1);
    let category = "Healthy Weight (ICMR)";
    let catColor = "#10b981"; // emerald

    // ICMR-NIN Asian-Indian BMI Classification (Thin-fat Indian phenotype)
    if (bmi < 18.5) {
      category = "Underweight";
      catColor = "#fbbf24";
    } else if (bmi >= 18.5 && bmi <= 22.9) {
      category = "Healthy (ICMR Asian-Indian)";
      catColor = "#10b981";
    } else if (bmi >= 23.0 && bmi <= 24.9) {
      category = "Overweight (Increased Risk)";
      catColor = "#f97316";
    } else if (bmi >= 25.0) {
      category = "Obese (High Risk)";
      catColor = "#ef4444";
    }

    const waterLiters = (w * 0.035).toFixed(1);

    let bmr = 10 * w + 6.25 * h - 5 * (age || 25);
    bmr += form.sex === "male" ? 5 : -161;
    const actMult = form.activity === "low" ? 1.2 : form.activity === "high" ? 1.725 : 1.45;
    const tdee = Math.round(bmr * actMult);

    return { bmi, category, catColor, waterLiters, tdee };
  };

  const liveMetrics = calculateLiveMetrics();

  const makeProfilePayload = (activeForm) => {
    const invalid = invalidMeasurements(activeForm);
    if (invalid.length) {
      const inputs = { age: ["Age", "age"], height_cm: ["Height", "height"], weight_kg: ["Weight", "weight"] };
      const fields = invalid.map((field) => {
        const [label] = inputs[field];
        const [min, max] = measurementLimits[field];
        const bounds = field === "age" ? [min, max] : [min, max].map((value) => displayMeasurement(value, field, unitSystem));
        return `${t(label)} (${bounds.join("–")})`;
      });
      setStatusMessage(t("Check these values: {fields}. Use a whole number for age.", { fields: fields.join(", ") }));
      const input = document.getElementById(`profile-${inputs[invalid[0]][1]}`);
      input?.focus();
      return null;
    }
    return {
      name: (activeForm.name || "").trim() || "You",
      age: Number(activeForm.age),
      sex: activeForm.sex || "male",
      height_cm: Number(activeForm.height_cm),
      weight_kg: Number(activeForm.weight_kg),
      activity: activeForm.activity || "medium",
      goal: activeForm.goal || "maintain",
      diet: activeForm.diet || "indian vegetarian",
      allergies: activeForm.allergies
        ? (Array.isArray(activeForm.allergies) ? activeForm.allergies : activeForm.allergies.split(",").map((a) => a.trim()).filter(Boolean))
        : [],
      conditions: Array.isArray(activeForm.conditions) ? activeForm.conditions : [],
      cuisine: activeForm.cuisine || "any",
      budget: activeForm.budget || "medium",
    };
  };

  const handleGeneratePlan = async (type = "1day", customProfile = null) => {
    const payload = makeProfilePayload(customProfile || form);
    if (!payload) return;
    setLoading(true);
    setGeneratingType(type);
    setStatusMessage(type === "7day" ? t("Generating full 7-day varied weekly nutrition plan...") : t("Building your personalized daily nutrition plan..."));

    let result = null;

    // 1. Try fetching from FastAPI backend server
    try {
      const endpoint = type === "7day" ? "/generate_weekly_plan" : "/generate_plan";
      const res = await requestPlanApi(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res?.ok) {
        result = await res.json();
      }
    } catch (e) {
      console.log("Backend offline or inaccessible, using built-in client engine:", e);
    }

    // 2. Seamless Client-Side Fallback Engine if backend unavailable
    if (!result || result.error) {
      result = type === "7day"
        ? generateClientWeeklyPlan(payload)
        : generateClientSingleDayPlan(payload);
    }

    if (result && !result.error) {
      setMealPlan({ ...result, browserId: createBrowserPlanId(), swapPreferences: browserSwapPreferences(payload) });
      setPlanProfile(payload);
      setEatenMeals({}); // Reset tracker for new plan
      setSelectedDay(Object.keys(result.days || {})[0] || "Monday");
      setStatusMessage(type === "7day" ? t("Your 7-day nutrition plan is ready.") : t("Your personalized daily nutrition plan is ready."));
      setTimeout(() => {
        const resEl = document.getElementById("results-dashboard");
        if (resEl) {
          resEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    } else {
      setStatusMessage(t("Could not generate plan. Please verify your age, height, and weight inputs."));
    }

    setLoading(false);
  };

  const handleSwapMeal = async (idx, mealName, dayName) => {
    const preferences = mealPlan?.swapPreferences;
    if (!preferences) return;
    const planId = mealPlan?.browserId;

    let newMeal = null;

    // Try backend swap
    if (planProfile) {
      try {
        const res = await requestPlanApi("/swap_meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: planProfile, meal_index: idx, meal_name: mealName }),
        });
        if (res?.ok) newMeal = await res.json();
      } catch {
        // Use the same browser matcher available when resuming a plan.
      }
    }

    // Client fallback swap
    if (!newMeal || newMeal.error) {
      newMeal = generateClientMealSwap(preferences, idx, mealName);
    }

    if (newMeal && !newMeal.error) {
      setMealPlan((previous) => previous?.browserId !== planId || !previous ? previous :
        updatePlanMeals(previous, dayName, (meals) => meals.map((meal, index) => index === idx ? newMeal : meal)));
      setStatusMessage(t("Meal swapped: {name}", { name: newMeal.name }));
    } else {
      setStatusMessage(t("No matching replacement meal was found."));
    }
  };

  const handleAdjustPortions = (dayName) => {
    setMealPlan((previous) => previous ? updatePlanMeals(previous, dayName, adjustPortions) : previous);
  };

  const completeHistoryAction = (event) => {
    event.preventDefault();
    const { kind, planId, title } = historyAction;
    if (kind === "rename") {
      const name = title.trim();
      if (!name) return;
      setHistory((plans) => plans.map((plan) => plan.browserId === planId ? { ...plan, title: name } : plan));
      setMealPlan((plan) => plan?.browserId === planId ? { ...plan, title: name } : plan);
      setStatusMessage(t("Saved plan renamed."));
    } else {
      setHistory((plans) => plans.filter((plan) => plan.browserId !== planId));
      if (mealPlan?.browserId === planId) {
        setMealPlan(null);
        setPlanProfile(null);
        setEatenMeals({});
      }
      setStatusMessage(t("Saved plan deleted."));
      requestAnimationFrame(() => document.getElementById("history-drawer-toggle")?.focus());
    }
    setHistoryAction(null);
  };

  return (
    <div className={`app theme-${theme}`}>
      <div className="app-container">
        {/* Global Header */}
        <header className="global-header" onKeyDown={(event) => {
          if (event.key === "Escape" && navOpen) closeMobileNav();
        }}>
          <div className="header-inner">
            <button
              className="brand-logo-group"
              type="button"
              aria-label="Smart Nutrition home"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <Icon.leaf className="brand-mark" />
              <span className="brand-title">
                Smart<span>Nutrition</span>
              </span>
            </button>

            <ul className="nav-links-list">
              <li><button type="button" className="nav-link" onClick={() => { const el = document.getElementById("methodology"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("About")}</button></li>
              <li><button type="button" className="nav-link" onClick={() => { const el = document.getElementById("protocol-engine"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("Meal plans")}</button></li>
              <li><button type="button" className="nav-link" onClick={() => { const el = document.getElementById("macro-matrix"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("Recipes")}</button></li>
              <li><button type="button" className="nav-link" onClick={() => { const el = document.getElementById("pantry-matcher"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("Pantry matcher")}</button></li>
              <li><button type="button" className="nav-link" onClick={() => { const el = document.getElementById("how-it-works"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("How it works")}</button></li>
            </ul>

            <div className="nav-action-matrix">
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={toggleTheme}
                title={theme === "dark" ? "Switch to daylight mode" : "Switch to natural evening mode"}
                aria-label="Toggle theme"
              >
                {theme === "dark" ? <Icon.sun className="theme-icon" /> : <Icon.moon className="theme-icon" />}
                <span className="theme-toggle-text">{theme === "dark" ? t("Light") : t("Dark")}</span>
              </button>

              {/* Language Switcher Pill */}
              <div className="lang-switcher-pill" role="group" aria-label="Language selection">
                <button
                  type="button"
                  className={`lang-btn ${lang === "en" ? "active" : ""}`}
                  onClick={() => setLangState("en")}
                  title="Switch to English"
                >
                  EN
                </button>
                <button
                  type="button"
                  className={`lang-btn ${lang === "mr" ? "active" : ""}`}
                  onClick={() => setLangState("mr")}
                  title="मराठी भाषेत वापरा"
                >
                  मराठी
                </button>
              </div>

              <button type="button" className="btn-primary-blueprint" onClick={() => { const el = document.getElementById("protocol-engine"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>{t("Create my plan")}</button>

              {/* Hamburger for mobile */}
              <button
                className={`nav-hamburger ${navOpen ? "open" : ""}`}
                type="button"
                ref={mobileNavButton}
                aria-label={t("Toggle navigation")}
                aria-expanded={navOpen}
                aria-controls="mobile-navigation"
                onClick={() => setNavOpen((o) => !o)}
              >
                <span /><span /><span />
              </button>
            </div>
          </div>

          {/* Mobile dropdown */}
          <nav id="mobile-navigation" className={`mobile-nav-dropdown ${navOpen ? "open" : ""}`} aria-label={t("Mobile navigation")}>
            {[
              { label: t("About"), id: "methodology" },
              { label: t("Meal plans"), id: "protocol-engine" },
              { label: t("Recipes"), id: "macro-matrix" },
              { label: t("Pantry matcher"), id: "pantry-matcher" },
              { label: t("How it works"), id: "how-it-works" },
              { label: t("Create my plan"), id: "protocol-engine" },
            ].map(({ label, id }) => (
              <button key={label} type="button" onClick={() => selectMobileSection(id)}>{label}</button>
            ))}
            <button
              type="button"
              onClick={() => {
                toggleTheme();
                closeMobileNav();
              }}
            >
              {theme === "dark" ? t("☀️ Daylight mode") : t("🌙 Natural dark mode")}
            </button>
            <button
              type="button"
              onClick={() => {
                toggleLang();
                closeMobileNav();
              }}
            >
              {lang === "en" ? "🌐 मराठी" : "🌐 English"}
            </button>
          </nav>
        </header>

        {/* Hero */}
        <HeroSection
          onStartAssessment={() => {
            const el = document.getElementById("protocol-engine");
            if (el) {
              el.scrollIntoView({ behavior: "smooth" });
              const nameInput = el.querySelector('input[name="name"]');
              if (nameInput) nameInput.focus();
            }
          }}
          onExploreDemo={() => {
            loadDemoProfile(true);
            const el = document.getElementById("protocol-engine");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }}
        />

        {/* ZONE 3: Horizontal Round Category Icons matching Screenshot 2 */}
        <DietaryArchetypeStrip
          selectedArchetype={selectedArchetype}
          onSelectArchetype={handleSelectArchetype}
        />

        {/* ZONE 4: Split About Section matching Screenshot 2 */}
        <EvidenceSection />

        {/* ZONE 5: 3-Step Process & Split Promo Cards matching Screenshot 3 */}
        <StepsSection
          onStep1Click={() => {
            const el = document.getElementById("protocol-engine");
            if (el) {
              el.scrollIntoView({ behavior: "smooth" });
              const nameInput = el.querySelector('input[name="name"]');
              if (nameInput) nameInput.focus();
            }
          }}
        />

        {/* ZONE 6: Tabbed Showcase Grid matching Screenshot 4 */}
        <ProtocolMatrixShowcase
          onSelectRecipe={(recipe) => setPreviewRecipe(recipe)}
        />

        {/* "What's in My Fridge?" Smart Pantry Matcher */}
        <PantryMatcher
          diet={form.diet}
          allergies={form.allergies}
          onOpenRecipe={(recipe) => setPreviewRecipe(recipe)}
          onStartCooking={(meal) => setCookingMeal(meal)}
        />

        {/* ZONE 7: Generator Form Section */}
        <section id="protocol-engine" className="generator-section">
          <div className="generator-section-inner">
          {/* Header Bar with Title and Quick Actions */}
          <div className="generator-header-bar">
            <div className="generator-title-group">
              <span className="generator-eyebrow">{t("Your plan")}</span>
              <h2 className="generator-main-title">{t("Calculate your nutrition plan")}</h2>
              <p className="generator-subtitle">
                {t("Add a few details and we will calculate your energy needs, macronutrient targets, and a day of meals built around them.")}
              </p>
            </div>

            <div className="generator-actions">
              <button className="btn-demo-quick" type="button" onClick={() => loadDemoProfile(true)}>
                {t("Demo profile")}
              </button>
              <button className="btn-reset-quick" type="button" onClick={resetForm}>
                {t("Reset")}
              </button>
              <button
                id="history-drawer-toggle"
                className="btn-demo-quick"
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                title={t("View saved nutrition plans")}
              >
                {t("Saved plans")}{history.length > 0 ? ` (${history.length})` : ""}
              </button>
            </div>
          </div>

          {/* Live Status Banner */}
          {statusMessage && (
            <div className="status-banner" aria-live="polite">
              {statusMessage}
            </div>
          )}

          {/* History Slide-out Drawer */}
          {showHistory && (
            <div className="history-drawer">
              <div className="history-header">
                <h3>{t("Saved plans")}</h3>
                <button className="close-btn" type="button" onClick={() => setShowHistory(false)} aria-label="Close saved plans">×</button>
              </div>
              {history.length === 0 ? (
                <p className="no-history">{t("No saved plans yet. Generate your first plan to see it here.")}</p>
              ) : (
                <div className="history-list">
                  {history.map((h) => {
                    const title = h.title || h.user_id;
                    return (
                      <div key={h.browserId} className="grid gap-2">
                        <button type="button" className="history-item text-left" onClick={() => {
                          setMealPlan(h);
                          setPlanProfile(null);
                          setEatenMeals({});
                          setSelectedDay(Object.keys(h.days || {})[0] || "Monday");
                          setShowHistory(false);
                          setStatusMessage(t("Restored saved plan for {user} ({date})", { user: title, date: h.date }));
                          requestAnimationFrame(() => {
                            const results = document.getElementById("results-dashboard");
                            results?.focus({ preventScroll: true });
                            results?.scrollIntoView({ behavior: "smooth", block: "start" });
                          });
                        }}>
                          <span>
                            <strong>{title}</strong>
                            <span className="history-date">{h.is_weekly ? t("7-day plan") : t("1-day plan")} · {h.date}</span>
                          </span>
                          <span className="history-cal">{h.target_calories} {t("kcal")}</span>
                        </button>
                        <div className="flex gap-2">
                          <button type="button" className="copy-grocery-btn" onClick={() => setHistoryAction({ kind: "rename", planId: h.browserId, title })}>{t("Rename")}</button>
                          <button type="button" className="copy-grocery-btn" onClick={() => setHistoryAction({ kind: "delete", planId: h.browserId, title })}>{t("Delete")}</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Profile Input Form */}
          <form
            className="floating-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleGeneratePlan("1day");
            }}
          >
            <div className="field">
              <label htmlFor="profile-name">{t("Full name (optional)")}</label>
              <input
                id="profile-name"
                name="name"
                maxLength={100}
                placeholder={t("e.g. Aarav Sharma (or leave blank for 'You')")}
                value={form.name}
                onChange={handleChange}
                autoComplete="name"
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="profile-age">{t("Age")}</label>
                <input
                  id="profile-age"
                  name="age"
                  type="number"
                  min={measurementLimits.age[0]}
                  max={measurementLimits.age[1]}
                  placeholder={t("Years")}
                  value={form.age}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="profile-sex">{t("Sex")}</label>
                <select id="profile-sex" name="sex" value={form.sex} onChange={handleChange}>
                  <option value="male">{t("Male")}</option>
                  <option value="female">{t("Female")}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-activity">{t("Activity level")}</label>
                <select id="profile-activity" name="activity" value={form.activity} onChange={handleChange}>
                  <option value="low">{t("Low — mostly seated")}</option>
                  <option value="medium">{t("Moderate — 3–4 workouts")}</option>
                  <option value="high">{t("High — daily training")}</option>
                </select>
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <div className="field-label-row">
                  <label htmlFor="profile-height">{unitSystem === "metric" ? t("Height (cm)") : t("Height (inches)")}</label>
                  <button type="button" className="unit-toggle" onClick={toggleUnitSystem}>
                    {unitSystem === "metric" ? t("Use imperial") : t("Use metric")}
                  </button>
                </div>
                <input
                  id="profile-height"
                  name="height_cm"
                  type="number"
                  min={displayMeasurement(measurementLimits.height_cm[0], "height_cm", unitSystem)}
                  max={displayMeasurement(measurementLimits.height_cm[1], "height_cm", unitSystem)}
                  step="any"
                  placeholder={unitSystem === "metric" ? t("Height in cm") : t("Total inches")}
                  value={displayMeasurement(form.height_cm, "height_cm", unitSystem)}
                  onChange={handleChange}
                  required
                />
                <span className="field-hint">
                  {unitSystem === "metric" ? t("Centimetres") : t("Total inches, e.g. 70")}
                </span>
              </div>
              <div className="field">
                <label htmlFor="profile-weight">{unitSystem === "metric" ? t("Weight (kg)") : t("Weight (lbs)")}</label>
                <input
                  id="profile-weight"
                  name="weight_kg"
                  type="number"
                  min={displayMeasurement(measurementLimits.weight_kg[0], "weight_kg", unitSystem)}
                  max={displayMeasurement(measurementLimits.weight_kg[1], "weight_kg", unitSystem)}
                  step="any"
                  placeholder={unitSystem === "metric" ? t("Weight in kg") : t("Weight in pounds")}
                  value={displayMeasurement(form.weight_kg, "weight_kg", unitSystem)}
                  onChange={handleChange}
                  required
                />
                <span className="field-hint">
                  {unitSystem === "metric" ? t("Kilograms") : t("Pounds")}
                </span>
              </div>
              <div className="field">
                <label htmlFor="profile-goal">{t("Fitness goal")}</label>
                <select id="profile-goal" name="goal" value={form.goal} onChange={handleChange}>
                  <option value="weight_loss">{t("Weight loss — calorie deficit")}</option>
                  <option value="muscle_gain">{t("Muscle gain — lean surplus")}</option>
                  <option value="maintain">{t("Maintain weight")}</option>
                </select>
              </div>
            </div>

            {/* Live biometric estimate */}
            {liveMetrics && (
              <BmiGaugeVisualizer
                bmi={liveMetrics.bmi}
                category={liveMetrics.category}
                catColor={liveMetrics.catColor}
                tdee={liveMetrics.tdee}
                waterLiters={liveMetrics.waterLiters}
              />
            )}

            <div className="field-row fields-2">
              <div className="field">
                <label htmlFor="profile-diet">{t("Diet preference")}</label>
                <select id="profile-diet" name="diet" value={form.diet} onChange={handleChange}>
                  <option value="indian vegetarian">{t("Indian vegetarian")}</option>
                  <option value="jain vegetarian">{t("Jain vegetarian (no onion, garlic, roots)")}</option>
                  <option value="vrat fasting">{t("Vrat / Fasting friendly (Navratri/Ekadashi)")}</option>
                  <option value="indian vegan">{t("Indian vegan (dairy-free)")}</option>
                  <option value="indian eggetarian">{t("Eggetarian")}</option>
                  <option value="indian non-vegetarian">{t("Indian non-vegetarian")}</option>
                  <option value="balanced">{t("Balanced (vegetarian and non-vegetarian)")}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-allergies">{t("Allergies and exclusions")}</label>
                <input
                  id="profile-allergies"
                  name="allergies"
                  placeholder={t("e.g. milk, peanuts, shellfish")}
                  value={form.allergies}
                  onChange={handleChange}
                />
                <span className="field-hint">{t("Separate multiple items with commas.")}</span>
              </div>
            </div>

            <div className="field-row fields-2">
              <div className="field">
                <label htmlFor="profile-cuisine">{t("Regional Indian Cuisine")}</label>
                <select id="profile-cuisine" name="cuisine" value={form.cuisine || "any"} onChange={handleChange}>
                  <option value="any">{t("All Regional & Pan-Indian Cuisines")}</option>
                  <option value="north_indian">{t("North Indian (Roti, Dal, Paneer, Rajma)")}</option>
                  <option value="south_indian">{t("South Indian (Idli, Dosa, Sambar, Ragi)")}</option>
                  <option value="west_indian">{t("West Indian (Bhakri, Thepla, Dhokla, Usal)")}</option>
                  <option value="east_indian">{t("East Indian (Rice, Rohu Fish, Posto, Dalma)")}</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-budget">{t("Budget / Ingredient Style")}</label>
                <select id="profile-budget" name="budget" value={form.budget || "medium"} onChange={handleChange}>
                  <option value="low">{t("Desi Staples / Pocket-friendly (Sattu, Chana, Millets)")}</option>
                  <option value="medium">{t("Moderate (Fresh Daily Produce & Paneer)")}</option>
                  <option value="high">{t("Premium (Seeds, Nuts, Organic Produce)")}</option>
                </select>
              </div>
            </div>

            <div className="field-row fields-full" style={{ gridColumn: "1 / -1", marginTop: "6px" }}>
              <div className="field" style={{ width: "100%" }}>
                <label>{t("Health Focus & Conditions (ICMR Targeted)")}</label>
                <div className="condition-chips-wrap">
                  {[
                    { id: "diabetes", label: t("Diabetes / Pre-diabetes (Low GI)") },
                    { id: "pcos", label: t("PCOS / Hormonal Balance") },
                    { id: "hypertension", label: t("Hypertension (Low Sodium)") },
                    { id: "thyroid", label: t("Thyroid Support") },
                    { id: "fatty_liver", label: t("Fatty Liver Care") },
                  ].map((cond) => {
                    const active = (form.conditions || []).includes(cond.id);
                    return (
                      <button
                        key={cond.id}
                        type="button"
                        onClick={() => handleConditionToggle(cond.id)}
                        className={`condition-chip-btn ${active ? "active" : ""}`}
                      >
                        <span className="condition-chip-icon">{active ? "✓" : "+"}</span>
                        <span>{cond.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="form-inline-status">
                <Icon.leaf style={{ width: 16, height: 16, flexShrink: 0 }} />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Dual Action Buttons */}
            <div className="btn-actions-row">
              <button
                className="generate-btn"
                type="submit"
                disabled={loading}
              >
                {loading && generatingType === "1day" ? (
                  <>
                    <span className="spinner"></span>
                    <span>{t("Generating daily plan…")}</span>
                  </>
                ) : (
                  t("Generate 1-day plan")
                )}
              </button>

              <button
                className="generate-btn weekly-btn"
                type="button"
                disabled={loading}
                onClick={() => handleGeneratePlan("7day")}
              >
                {loading && generatingType === "7day" ? (
                  <>
                    <span className="spinner"></span>
                    <span>{t("Building weekly plan…")}</span>
                  </>
                ) : (
                  t("Generate 7-day plan")
                )}
              </button>
            </div>
          </form>

          {/* Results Card */}
          {mealPlan ? (
            <MealPlanDisplay
              key={mealPlan.browserId}
              plan={mealPlan}
              onSwapMeal={mealPlan.swapPreferences ? handleSwapMeal : undefined}
              onAdjustPortions={handleAdjustPortions}
              profile={form}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onStartCooking={(meal) => setCookingMeal(meal)}
              onOpenFridgeSheet={() => setShowFridgeSheet(true)}
            />
          ) : (
            <div className="empty-state">
              <span className="section-eyebrow">{t("Your plan")}</span>
              <h2>{t("Nutrition tailored to your everyday life")}</h2>
              <p>
                {t("Add your details above to generate a daily or 7-day plan with practical recipes, clear macro targets, and a categorized grocery list.")}
              </p>
              {history.length > 0 && (
                <div className="empty-history-action">
                  <button
                    id="empty-state-history-btn"
                    className="btn btn-outline"
                    type="button"
                    onClick={() => {
                      setShowHistory(true);
                      const el = document.getElementById("protocol-engine");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    <Icon.notebook className="icon" />
                    {t("View saved plans")} ({history.length})
                  </button>
                </div>
              )}
              <div className="empty-features">
                <div className="feature-card">
                  <h3>{t("7-day weekly planner")}</h3>
                  <p>{t("Varied recipes from Monday to Sunday, built around your daily calorie target.")}</p>
                </div>
                <div className="feature-card">
                  <h3>{t("Macro breakdowns")}</h3>
                  <p>{t("A clear view of protein, carbohydrates, and fats for every plan.")}</p>
                </div>
                <div className="feature-card">
                  <h3>{t("Step-by-step recipes")}</h3>
                  <p>{t("Prep time, cook time, ingredients, and concise methods for each meal.")}</p>
                </div>
                <div className="feature-card">
                  <h3>{t("Hydration tracking")}</h3>
                  <p>{t("A personalized daily water goal with simple one-tap logging.")}</p>
                </div>
              </div>
            </div>
          )}
          <WaterTracker weight_kg={form.weight_kg || 70} />
          {mealPlan && (
            <CalorieTracker
              plan={mealPlan}
              eatenMeals={eatenMeals[selectedDay] || {}}
              currentDay={selectedDay}
              onToggleMeal={(name) => setEatenMeals((previous) => {
                const day = previous[selectedDay] || {};
                return { ...previous, [selectedDay]: { ...day, [name]: !day[name] } };
              })}
            />
          )}
          </div>
        </section>

        {/* ZONE 8: Institutional Footer */}
        <InstitutionalFooter
          onNavigateSection={handleNavigateSection}
          onSelectDiet={handleFooterSelectDiet}
          onShowLegalModal={handleShowLegalModal}
        />

        {/* Showcase Recipe Modal Preview */}
        {previewRecipe && (
          <RecipeModal
            meal={previewRecipe}
            onClose={() => setPreviewRecipe(null)}
            onStartCooking={(meal) => setCookingMeal(meal)}
          />
        )}

        {/* Fullscreen Interactive Kitchen Cooking Mode */}
        {cookingMeal && (
          <KitchenCookingMode
            meal={cookingMeal}
            onClose={() => setCookingMeal(null)}
          />
        )}

        {/* Printable Fridge-Ready Weekly Sheet */}
        {showFridgeSheet && (
          <PrintableFridgeSheet
            plan={mealPlan}
            profile={planProfile}
            onClose={() => setShowFridgeSheet(false)}
          />
        )}

        {historyAction && (
          <PlannerDialog className="modal-backdrop" label={t(historyAction.kind === "rename" ? "Rename saved plan" : "Delete saved plan")} onClose={() => setHistoryAction(null)}>
            <form className="recipe-modal" onSubmit={completeHistoryAction}>
              <h2>{t(historyAction.kind === "rename" ? "Rename saved plan" : "Delete saved plan")}</h2>
              {historyAction.kind === "rename" ? (
                <label className="field mt-4">
                  {t("Plan name")}
                  <input value={historyAction.title} maxLength={60} required
                    onChange={(event) => setHistoryAction({ ...historyAction, title: event.target.value })} />
                </label>
              ) : (
                <p className="mt-4">{t("Remove {name} from this browser?", { name: historyAction.title })}</p>
              )}
              <div className="recipe-modal-footer">
                <button type="button" className="secondary-btn" onClick={() => setHistoryAction(null)}>{t("Cancel")}</button>
                <button type="submit" className="btn-kitchen-mode-trigger">{t(historyAction.kind === "rename" ? "Save name" : "Delete")}</button>
              </div>
            </form>
          </PlannerDialog>
        )}

        {/* Institutional Informational Modal (Privacy / Terms / Contact) */}
        {legalModal && (
          <PlannerDialog className="modal-backdrop" label={legalModal.title} onClose={() => setLegalModal(null)} dismissOnBackdrop>
            <div className="recipe-modal" style={{ maxWidth: 540 }}>
              <div className="recipe-modal-header">
                <h2>{legalModal.title}</h2>
                <button className="close-btn" type="button" aria-label={t("Close")} onClick={() => setLegalModal(null)}>✕</button>
              </div>
              <div style={{ padding: "18px 0", fontSize: "0.95rem", lineHeight: 1.7, color: "var(--text-body)" }}>
                {legalModal.body}
                {legalModal.url && (
                  <p className="mt-3">
                    <a className="underline" href={legalModal.url}>{t("Open GitHub issues")}</a>
                  </p>
                )}
              </div>
              <div className="recipe-modal-footer">
                <button className="secondary-btn" type="button" onClick={() => setLegalModal(null)}>
                  {t("Close")}
                </button>
              </div>
            </div>
          </PlannerDialog>
        )}
      </div>
    </div>
  );
}

export default App;
