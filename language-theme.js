
/* =====================================================
   SAMURDHI KAMBURUPITIYA
   Language / Dark Mode / Admin Tab
   ===================================================== */

(() => {
  "use strict";

  const nav = document.getElementById("primary-navigation");
  if (!nav || document.getElementById("site-extra-controls")) return;

  /* ---------- TRANSLATIONS ---------- */

  const translations = {
    si: {
      "මුල් පිටුව": "මුල් පිටුව",
      "අප ගැන": "අප ගැන",
      "සංවිධාන ව්‍යුහය": "සංවිධාන ව්‍යුහය",
      "පුවත්": "පුවත්",
      "කාර්ය මණ්ඩලය": "කාර්ය මණ්ඩලය",
      "බාගත කිරීම්": "බාගත කිරීම්",
      "ගැලරිය": "ගැලරිය",
      "සම්බන්ධතා": "සම්බන්ධතා",
      "අප ගැන දැනගන්න": "අප ගැන දැනගන්න",
      "නවතම පුවත්": "නවතම පුවත්",
      "සමෘද්ධි අංශය": "සමෘද්ධි අංශය",
      "ප්‍රජා සවිබල ගැන්වීම": "ප්‍රජා සවිබල ගැන්වීම",
      "පරිපාලක": "පරිපාලක",
      "භාෂාව": "භාෂාව",
      "අඳුරු මාදිලිය": "අඳුරු මාදිලිය",
      "ආලෝක මාදිලිය": "ආලෝක මාදිලිය"
    },

    en: {
      "මුල් පිටුව": "Home",
      "අප ගැන": "About Us",
      "සංවිධාන ව්‍යුහය": "Organization Structure",
      "පුවත්": "News",
      "කාර්ය මණ්ඩලය": "Staff",
      "බාගත කිරීම්": "Downloads",
      "ගැලරිය": "Gallery",
      "සම්බන්ධතා": "Contact",
      "අප ගැන දැනගන්න": "Learn About Us",
      "නවතම පුවත්": "Latest News",
      "සමෘද්ධි අංශය": "Samurdhi Division",
      "ප්‍රජා සවිබල ගැන්වීම": "Community Empowerment",
      "පරිපාලක": "Admin",
      "භාෂාව": "Language",
      "අඳුරු මාදිලිය": "Dark Mode",
      "ආලෝක මාදිලිය": "Light Mode"
    },

    ta: {
      "මුල් පිටුව": "முகப்பு",
      "අප ගැන": "எங்களைப் பற்றி",
      "සංවිධාන ව්‍යුහය": "நிறுவன அமைப்பு",
      "පුවත්": "செய்திகள்",
      "කාර්ය මණ්ඩලය": "பணியாளர்கள்",
      "බාගත කිරීම්": "பதிவிறக்கங்கள்",
      "ගැලරිය": "புகைப்படத் தொகுப்பு",
      "සම්බන්ධතා": "தொடர்புகள்",
      "අප ගැන දැනගන්න": "எங்களைப் பற்றி அறிய",
      "නවතම පුවත්": "சமீபத்திய செய்திகள்",
      "සමෘද්ධි අංශය": "சமுர்த்தி பிரிவு",
      "ප්‍රජා සවිබල ගැන්වීම": "சமூக வலுவூட்டல்",
      "පරිපාලක": "நிர்வாகம்",
      "භාෂාව": "மொழி",
      "අඳුරු මාදිලිය": "இருண்ட பயன்முறை",
      "ආලෝක මාදිලිය": "ஒளி பயன்முறை"
    }
  };

  /* ---------- SAVE ORIGINAL TEXT ---------- */

  const textNodes = [];

  function collectTextNodes() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT
    );

    let node;

    while ((node = walker.nextNode())) {
      const value = node.nodeValue.trim();

      if (
        value &&
        !node.parentElement.closest(
          "script,style,textarea,input,select,option,code"
        )
      ) {
        textNodes.push({
          node,
          original: node.nodeValue
        });
      }
    }
  }

  collectTextNodes();

  /* ---------- LANGUAGE CHANGE ---------- */

  function changeLanguage(language) {
    const dictionary = translations[language] || translations.si;

    document.documentElement.lang =
      language === "si" ? "si" :
      language === "ta" ? "ta" : "en";

    textNodes.forEach(item => {
      if (!item.node.isConnected) return;

      const original = item.original;
      const trimmed = original.trim();

      if (Object.prototype.hasOwnProperty.call(dictionary, trimmed)) {
        const start = original.indexOf(trimmed);
        item.node.nodeValue =
          original.slice(0, start) +
          dictionary[trimmed] +
          original.slice(start + trimmed.length);
      } else {
        item.node.nodeValue = original;
      }
    });

    localStorage.setItem("samurdhi-language", language);
  }

  /* ---------- THEME ---------- */

  const savedTheme =
    localStorage.getItem("samurdhi-theme") || "light";

  function applyTheme(theme) {
    document.body.classList.toggle(
      "samurdhi-dark-mode",
      theme === "dark"
    );

    const button = document.getElementById("theme-toggle");

    if (button) {
      button.textContent =
        theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";
    }

    localStorage.setItem("samurdhi-theme", theme);
  }

  /* ---------- CONTROL STYLES ---------- */

  const style = document.createElement("style");

  style.textContent = `
    #site-extra-controls {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 4px;
      margin-top: 5px;
      border-top: 1px solid rgba(128,128,128,.2);
    }

    #site-extra-controls select,
    #site-extra-controls button,
    #site-extra-controls a {
      min-height: 36px;
      border: 1px solid #16804a;
      border-radius: 7px;
      padding: 7px 11px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      background: #fff;
      color: #145c35;
    }

    #site-extra-controls a {
      background: #147a3d;
      color: #fff;
    }

    #site-extra-controls select {
      max-width: 130px;
    }

    #site-extra-controls button:hover,
    #site-extra-controls a:hover {
      opacity: .82;
    }

    /* DARK MODE */
    body.samurdhi-dark-mode {
      background: #111a17 !important;
      color: #e8eee9 !important;
    }

    body.samurdhi-dark-mode .top-bar,
    body.samurdhi-dark-mode .main-header,
    body.samurdhi-dark-mode .nav-menu {
      background: #17251e !important;
      color: #f2f7f3 !important;
    }

    body.samurdhi-dark-mode section,
    body.samurdhi-dark-mode .container,
    body.samurdhi-dark-mode .about-card,
    body.samurdhi-dark-mode .org-card,
    body.samurdhi-dark-mode .staff-card,
    body.samurdhi-dark-mode .news-card,
    body.samurdhi-dark-mode .download-card,
    body.samurdhi-dark-mode .gallery-card,
    body.samurdhi-dark-mode .contact-info-card,
    body.samurdhi-dark-mode .vision-mission-section .card {
      color: #e8eee9;
    }

    body.samurdhi-dark-mode section:not(.hero) {
      background-color: #111a17;
    }

    body.samurdhi-dark-mode .about-card,
    body.samurdhi-dark-mode .org-card,
    body.samurdhi-dark-mode .staff-card,
    body.samurdhi-dark-mode .news-card,
    body.samurdhi-dark-mode .download-card,
    body.samurdhi-dark-mode .gallery-card,
    body.samurdhi-dark-mode .contact-info-card,
    body.samurdhi-dark-mode .vision-mission-section .card,
    body.samurdhi-dark-mode .modal-content {
      background: #1c2b23 !important;
      color: #e8eee9 !important;
      border-color: #344b3d !important;
    }

    body.samurdhi-dark-mode h1,
    body.samurdhi-dark-mode h2,
    body.samurdhi-dark-mode h3,
    body.samurdhi-dark-mode h4,
    body.samurdhi-dark-mode p,
    body.samurdhi-dark-mode li,
    body.samurdhi-dark-mode label,
    body.samurdhi-dark-mode span {
      color: inherit;
    }

    body.samurdhi-dark-mode a:not(.btn) {
      color: #9de0b4;
    }

    body.samurdhi-dark-mode input,
    body.samurdhi-dark-mode textarea,
    body.samurdhi-dark-mode select {
      background: #24372c;
      color: #fff;
      border-color: #55745e;
    }

    body.samurdhi-dark-mode footer {
      background: #0b1510 !important;
      color: #e8eee9 !important;
    }

    body.samurdhi-dark-mode #site-extra-controls {
      border-color: #405747;
    }

    body.samurdhi-dark-mode #site-extra-controls select,
    body.samurdhi-dark-mode #site-extra-controls button {
      background: #24372c;
      color: #fff;
      border-color: #6b9a77;
    }

    @media (min-width: 900px) {
      #site-extra-controls {
        margin-left: 10px;
        border-top: 0;
      }
    }

    @media (max-width: 899px) {
      #site-extra-controls {
        width: 100%;
      }

      #site-extra-controls select,
      #site-extra-controls button,
      #site-extra-controls a {
        flex: 1;
      }
    }
  `;

  document.head.appendChild(style);

  /* ---------- ADMIN TAB ---------- */

  if (!nav.querySelector('a[href="admin.html"]')) {
    const adminLink = document.createElement("a");

    adminLink.href = "admin.html";
    adminLink.textContent = "පරිපාලක";
    adminLink.className = "admin-nav-link";

    nav.appendChild(adminLink);
  }

  /* ---------- LANGUAGE AND THEME CONTROLS ---------- */

  const controls = document.createElement("div");
  controls.id = "site-extra-controls";

  controls.innerHTML = `
    <select id="language-select" aria-label="Select language">
      <option value="si">සිංහල</option>
      <option value="ta">தமிழ்</option>
      <option value="en">English</option>
    </select>

    <button type="button" id="theme-toggle">
      🌙 Dark Mode
    </button>
  `;

  nav.appendChild(controls);

  const languageSelect =
    document.getElementById("language-select");

  const savedLanguage =
    localStorage.getItem("samurdhi-language") || "si";

  languageSelect.value = savedLanguage;

  languageSelect.addEventListener("change", event => {
    changeLanguage(event.target.value);
  });

  document.getElementById("theme-toggle")
    .addEventListener("click", () => {
      const current =
        document.body.classList.contains("samurdhi-dark-mode")
          ? "dark"
          : "light";

      applyTheme(current === "dark" ? "light" : "dark");
    });

  /* ---------- INITIAL SETTINGS ---------- */

  applyTheme(savedTheme);
  changeLanguage(savedLanguage);

})();
