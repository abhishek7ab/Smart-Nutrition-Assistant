import React, { useState } from "react";
import { t } from "../../i18n.js";
import { Icon } from "./Icon.jsx";

export function HeroSection({ onStartAssessment, onExploreDemo }) {
  return (
    <section id="hero">
      <div className="hero-section">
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

export function DietaryArchetypeStrip({ selectedArchetype, onSelectArchetype }) {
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

export function EvidenceSection() {
  return (
    <>
      <section className="evidence-split-section" id="methodology" aria-label="About The Engine">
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

export function StepsSection({ onStep1Click }) {
  return (
    <section className="steps-workflow-section" id="how-it-works" aria-label="How it works">
      <div className="steps-header">
        <span className="section-eyebrow">{t("How it works")}</span>
        <h2 className="section-title">{t("A personalized plan in three steps")}</h2>
        <p className="steps-intro-text">
          {t("We calculate your metabolic requirements with precision, then translate them into meals you will actually look forward to.")}
        </p>
      </div>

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

export function ProtocolMatrixShowcase({ onSelectRecipe }) {
  const [activeCategory, setActiveCategory] = useState("all");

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

      <div className="showcase-tabs-row" role="tablist" aria-label="Recipe categories">
        {[
          { id: "all", label: t("All recipes") },
          { id: "breakfast", label: t("Breakfast") },
          { id: "mains", label: t("Mains") },
          { id: "snacks", label: t("Snacks") },
          { id: "salads", label: t("Salads") },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`showcase-tab-btn ${activeCategory === cat.id ? "active" : ""}`}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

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

export function InstitutionalFooter({ onNavigateSection, onSelectDiet, onShowLegalModal }) {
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
