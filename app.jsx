import React, { useState, useEffect, useRef } from "react";
import "./styles/index.css";
import { t, setLang } from "./i18n.js";
import { resolveApiOrigin } from "./api-origin.mjs";
import {
  adjustPortions,
  browserSwapPreferences,
  displayMeasurement,
  invalidMeasurements,
  mealTotals,
  measurementLimits,
  toMetricMeasurement,
} from "./planner-review.mjs";
import {
  generateClientSingleDayPlan,
  generateClientWeeklyPlan,
  generateClientMealSwap,
} from "./nutritionEngineClient.js";
import { Icon } from "./src/components/Icon.jsx";
import { PlannerDialog } from "./src/components/PlannerDialog.jsx";
import { BmiGaugeVisualizer } from "./src/components/Visualizers.jsx";
import { WaterTracker } from "./src/components/WaterTracker.jsx";
import { KitchenCookingMode } from "./src/components/KitchenCookingMode.jsx";
import { PrintableFridgeSheet } from "./src/components/PrintableFridgeSheet.jsx";
import { RecipeModal } from "./src/components/RecipeModal.jsx";
import { MealPlanDisplay } from "./src/components/MealPlanDisplay.jsx";
import {
  HeroSection,
  DietaryArchetypeStrip,
  EvidenceSection,
  StepsSection,
  ProtocolMatrixShowcase,
  InstitutionalFooter,
} from "./src/components/LandingSections.jsx";
import { CalorieTracker } from "./src/components/CalorieTracker.jsx";
import { PantryMatcher } from "./src/components/PantryMatcher.jsx";
import { ThaliBuilder } from "./src/components/ThaliBuilder.jsx";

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

  const [status, setStatus] = useState(null);
  const setStatusMessage = (key, vars, invalidFields = []) => setStatus({ key, vars, invalidFields });
  const statusMessage = status ? t(status.key, typeof status.vars === "function" ? status.vars() : status.vars) : "";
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
    setStatusMessage("Calibrated to {name} ({split}). Ready to generate plan.", () => ({ name: t(arch.name), split: arch.macroSplit }));
    const el = document.getElementById("protocol-engine");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleFooterSelectDiet = (dietValue) => {
    setForm((prev) => ({ ...prev, diet: dietValue }));
    setStatusMessage("Diet preference set to {diet}. Ready to calculate plan.", () => ({ diet: t(dietValue) }));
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

  const handleNavigateSection = (sectionId, focusHeading = false) => {
    const el = document.getElementById(sectionId) || (sectionId === "hero" ? document.querySelector(".hero-section") : null);
    if (!el) return;
    if (focusHeading) {
      const target = el.querySelector("h2") || el;
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    el.scrollIntoView({ behavior });
  };

  const closeMobileNav = () => {
    setNavOpen(false);
    mobileNavButton.current?.focus();
  };

  const selectMobileSection = (sectionId) => {
    setNavOpen(false);
    handleNavigateSection(sectionId, true);
  };

  const toggleUnitSystem = () => {
    setUnitSystem((prev) => prev === "metric" ? "imperial" : "metric");
    if (status?.invalidFields.length) setStatus(null);
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setMealPlan(null);
    setPlanProfile(null);
    setStatusMessage("Form cleared. Start again with your latest profile details.");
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
      setStatusMessage("Demo profile loaded. Choose a 1-day or 7-day plan below.");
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
    if (!loading) setStatus(null);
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
      const describeField = (field) => {
        const [label] = inputs[field];
        const [min, max] = measurementLimits[field];
        const bounds = field === "age" ? [min, max] : [min, max].map((value) => displayMeasurement(value, field, unitSystem));
        return `${t(label)} (${bounds.join("–")})`;
      };
      setStatusMessage("Check these values: {fields}. Use a whole number for age.", () => ({
        fields: invalid.map(describeField).join(", "),
      }), invalid);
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
    setStatusMessage(type === "7day" ? "Generating full 7-day varied weekly nutrition plan..." : "Building your personalized daily nutrition plan...");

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
      try {
        result = type === "7day" ? generateClientWeeklyPlan(payload) : generateClientSingleDayPlan(payload);
      } catch {
        result = null;
      }
    }

    if (result && !result.error) {
      setMealPlan({ ...result, browserId: createBrowserPlanId(), swapPreferences: browserSwapPreferences(payload) });
      setPlanProfile(payload);
      setEatenMeals({}); // Reset tracker for new plan
      setSelectedDay(Object.keys(result.days || {})[0] || "Monday");
      setStatusMessage(type === "7day" ? "Your 7-day nutrition plan is ready." : "Your personalized daily nutrition plan is ready.");
      setTimeout(() => {
        handleNavigateSection("results-dashboard", true);
      }, 100);
    } else {
      setStatusMessage("We couldn’t build a meal plan. Please try again.");
    }

    setLoading(false);
  };

  const handleSwapMeal = async (idx, mealName, dayName) => {
    const preferences = mealPlan?.swapPreferences;
    if (!preferences) return false;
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
      return true;
    }
    return false;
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
      setStatusMessage("Saved plan renamed.");
    } else {
      setHistory((plans) => plans.filter((plan) => plan.browserId !== planId));
      if (mealPlan?.browserId === planId) {
        setMealPlan(null);
        setPlanProfile(null);
        setEatenMeals({});
      }
      setStatusMessage("Saved plan deleted.");
      requestAnimationFrame(() => document.getElementById("history-drawer-toggle")?.focus());
    }
    setHistoryAction(null);
  };

  return (
    <div className={`app theme-${theme}`}>
      <div className="app-container">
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
              <li><button type="button" className="nav-link" onClick={() => handleNavigateSection("thali-builder")}>{t("Thali builder")}</button></li>
              <li><button type="button" className="nav-link" onClick={() => handleNavigateSection("how-it-works")}>{t("How it works")}</button></li>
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

          <nav id="mobile-navigation" className={`mobile-nav-dropdown ${navOpen ? "open" : ""}`} aria-label={t("Mobile navigation")}>
            {[
              { label: t("About"), id: "methodology" },
              { label: t("Meal plans"), id: "protocol-engine" },
              { label: t("Recipes"), id: "macro-matrix" },
              { label: t("Pantry matcher"), id: "pantry-matcher" },
              { label: t("Thali builder"), id: "thali-builder" },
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

        <HeroSection
          onFindMeal={() => handleNavigateSection("pantry-matcher", true)}
          onPlanWeek={() => handleNavigateSection("protocol-engine", true)}
          onViewSaved={history.length > 0 ? () => {
            setShowHistory(true);
            handleNavigateSection("protocol-engine", true);
          } : undefined}
        />

        <DietaryArchetypeStrip
          selectedArchetype={selectedArchetype}
          onSelectArchetype={handleSelectArchetype}
        />

        <EvidenceSection />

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

        <ProtocolMatrixShowcase
          onSelectRecipe={(recipe) => setPreviewRecipe(recipe)}
        />

        <section id="protocol-engine" className="generator-section">
          <div className="generator-section-inner">
          <div className="generator-header-bar">
            <div className="generator-title-group">
              <span className="generator-eyebrow">{t("Your plan")}</span>
              <h2 className="generator-main-title">{t("Calculate your nutrition plan")}</h2>
              <p className="generator-subtitle">
                {t("Add a few details and we will calculate your energy needs, macronutrient targets, and a day of meals built around them.")}
              </p>
            </div>

            <div className="generator-actions">
              <button className="btn-demo-quick" type="button" disabled={loading} onClick={() => loadDemoProfile(true)}>
                {t("Explore sample plan")}
              </button>
              <button className="btn-reset-quick" type="button" disabled={loading} onClick={resetForm}>
                {t("Reset")}
              </button>
              <button
                id="history-drawer-toggle"
                className="btn-demo-quick"
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                title={t("View saved nutrition plans")}
                aria-expanded={showHistory}
                aria-controls="saved-plans-drawer"
              >
                {t("Saved plans")}{history.length > 0 ? ` (${history.length})` : ""}
              </button>
            </div>
          </div>

          <div id="planner-status" className="status-banner" role="status">{statusMessage}</div>

          {showHistory && (
            <div className="history-drawer" id="saved-plans-drawer">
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
                          setStatusMessage("Restored saved plan for {user} ({date})", { user: title, date: h.date });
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
                  aria-invalid={status?.invalidFields.includes("age") || undefined}
                  aria-describedby={status?.invalidFields.includes("age") ? "planner-status" : undefined}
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
                  aria-invalid={status?.invalidFields.includes("height_cm") || undefined}
                  aria-describedby={status?.invalidFields.includes("height_cm") ? "planner-status" : undefined}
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
                  aria-invalid={status?.invalidFields.includes("weight_kg") || undefined}
                  aria-describedby={status?.invalidFields.includes("weight_kg") ? "planner-status" : undefined}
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

        <ThaliBuilder diet={form.diet} allergies={form.allergies} />

        <PantryMatcher
          diet={form.diet}
          allergies={form.allergies}
          onOpenRecipe={(recipe) => setPreviewRecipe(recipe)}
          onStartCooking={(meal) => setCookingMeal(meal)}
        />

        <InstitutionalFooter
          onNavigateSection={handleNavigateSection}
          onSelectDiet={handleFooterSelectDiet}
          onShowLegalModal={handleShowLegalModal}
        />

        {previewRecipe && (
          <RecipeModal
            meal={previewRecipe}
            onClose={() => setPreviewRecipe(null)}
            onStartCooking={(meal) => setCookingMeal(meal)}
          />
        )}

        {cookingMeal && (
          <KitchenCookingMode
            meal={cookingMeal}
            onClose={() => setCookingMeal(null)}
          />
        )}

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
