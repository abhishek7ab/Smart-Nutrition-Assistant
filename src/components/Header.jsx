import React from "react";
import { t } from "../../i18n.js";
import { Icon } from "./Icon.jsx";

export function Header({
  theme,
  toggleTheme,
  lang,
  setLangState,
  toggleLang,
  navOpen,
  setNavOpen,
  mobileNavButton,
  closeMobileNav,
  selectMobileSection,
  onNavigateSection,
}) {
  return (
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
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("methodology")}>{t("About")}</button></li>
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("protocol-engine")}>{t("Meal plans")}</button></li>
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("macro-matrix")}>{t("Recipes")}</button></li>
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("pantry-matcher")}>{t("Pantry matcher")}</button></li>
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("thali-builder")}>{t("Thali builder")}</button></li>
          <li><button type="button" className="nav-link" onClick={() => onNavigateSection("how-it-works")}>{t("How it works")}</button></li>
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

          <button type="button" className="btn-primary-blueprint" onClick={() => onNavigateSection("protocol-engine")}>{t("Create my plan")}</button>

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
  );
}
