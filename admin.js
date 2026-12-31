import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// ======================================
// 1. ADMIN SECURITY
// ======================================

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

let currentRole = null;
let currentUser = null;

const savedData = {
  news: [],
  staff: [],
  downloads: [],
  gallery: []
};

// ======================================
// 2. COLLECTION SETTINGS
// ======================================

const collections = {
  news: {
    title: "පුවත් කළමනාකරණය",
    description: "වෙබ් අඩවියේ පළ කරන පුවත් එකතු කිරීම සහ සංස්කරණය.",
    icon: "📰",
    list: "admin-news-list",
    fields: [
      { name: "title", label: "පුවත් මාතෘකාව", required: true },
      { name: "category", label: "වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "excerpt", label: "කෙටි විස්තරය" },
      { name: "content", label: "සම්පූර්ණ විස්තරය", type: "textarea" }
    ]
  },

  staff: {
    title: "නිලධාරීන් කළමනාකරණය",
    description: "කාර්යාලයේ නිලධාරීන්ගේ තොරතුරු යාවත්කාලීන කිරීම.",
    icon: "👥",
    list: "admin-staff-list",
    fields: [
      { name: "name", label: "නිලධාරියාගේ නම", required: true },
      { name: "designation", label: "තනතුර" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "email", label: "Email ලිපිනය" },
      { name: "photo", label: "ඡායාරූප URL", type: "url" }
    ]
  },

  downloads: {
    title: "ලේඛන කළමනාකරණය",
    description: "මහජනතාවට බාගත කිරීමට ලබාදෙන ලේඛන එකතු කිරීම.",
    icon: "📁",
    list: "admin-downloads-list",
    fields: [
      { name: "name", label: "ලේඛනයේ නම", required: true },
      { name: "type", label: "ලේඛන වර්ගය" },
      { name: "size", label: "ගොනුවේ ප්‍රමාණය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "url", label: "බාගත කිරීමේ URL", type: "url", required: true }
    ]
  },

  gallery: {
    title: "ඡායාරූප ගැලරිය",
    description: "වෙබ් අඩවියේ ඡායාරූප එකතු කිරීම සහ සංස්කරණය.",
    icon: "🖼️",
    list: "admin-gallery-list",
    fields: [
      { name: "caption", label: "ඡායාරූප විස්තරය", required: true },
      { name: "image", label: "ඡායාරූප URL", type: "url", required: true }
    ]
  }
};

// ======================================
// 3. DESIGN
// ======================================

const style = document.createElement("style");

style.textContent = `
  :root {
    --green: #126b3a;
    --green-dark: #084b2a;
    --green-light: #e9f6ed;
    --page: #f4f8f5;
    --text: #24352b;
    --muted: #718078;
    --border: #e5ece7;
    --white: #ffffff;
  }

  body {
    margin: 0;
    background: var(--page);
    color: var(--text);
    font-family: Arial, "Noto Sans Sinhala", sans-serif;
  }

  .admin-header {
    background: linear-gradient(120deg, #084b2a, #16834b);
    color: white;
    padding: 24px 30px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    box-shadow: 0 4px 16px #0b4d2b20;
  }

  .admin-header h1 {
    margin: 0 0 8px;
    font-size: 25px;
  }

  .admin-header p {
    margin: 4px 0;
    opacity: .9;
  }

  #logout-button {
    background: white;
    color: var(--green-dark);
    border: 0;
    border-radius: 9px;
    padding: 11px 20px;
    font-weight: bold;
    cursor: pointer;
  }

  .admin-main {
    max-width: 1500px;
    margin: auto;
    padding: 25px;
  }

  .dashboard-layout {
    display: grid;
    grid-template-columns: 235px minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }

  .dashboard-sidebar {
    background: white;
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px 12px;
    position: sticky;
    top: 15px;
    box-shadow: 0 5px 20px #173c2510;
  }

  .sidebar-heading {
    color: var(--green);
    font-size: 13px;
    font-weight: bold;
    padding: 5px 12px 15px;
  }

  .sidebar-link {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    box-sizing: border-box;
    text-decoration: none;
    color: #526258;
    padding: 13px 12px;
    margin: 4px 0;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 600;
    transition: .2s;
  }

  .sidebar-link:hover,
  .sidebar-link.active {
    background: var(--green-light);
    color: var(--green-dark);
  }

  .dashboard-content {
    min-width: 0;
  }

  .admin-welcome,
  .account-card,
  .overview-card,
  .admin-section {
    background: white;
    border: 1px solid var(--border);
    border-radius: 15px;
    padding: 22px;
    margin-bottom: 20px;
    box-shadow: 0 5px 20px #173c2509;
  }

  .admin-welcome h2 {
    margin-top: 0;
    color: var(--green-dark);
  }

  .admin-welcome p {
    color: var(--muted);
    margin-bottom: 0;
  }

  .account-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    flex-wrap: wrap;
    background: #f0f8f2;
  }

  .account-card strong {
    display: block;
    margin-bottom: 7px;
    color: var(--green-dark);
  }

  .account-card small {
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  .role-label {
    background: #d8efdf;
    color: #07572c;
    border-radius: 20px;
    padding: 8px 13px;
    font-size: 12px;
    font-weight: bold;
  }

  #admin-message {
    background: white;
    border: 1px solid var(--border);
    border-left: 4px solid var(--green);
    border-radius: 9px;
    padding: 13px 16px;
    margin-bottom: 20px;
    color: var(--green);
    font-size: 14px;
  }

  .overview-title {
    margin: 8px 0 15px;
    color: var(--green-dark);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 20px;
  }

  .stat-card {
    background: white;
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 19px;
    box-shadow: 0 5px 20px #173c2509;
  }

  .stat-icon {
    font-size: 25px;
    margin-bottom: 12px;
  }

  .stat-number {
    font-size: 29px;
    font-weight: bold;
    color: var(--green-dark);
    margin: 5px 0;
  }

  .stat-label {
    color: var(--muted);
    font-size: 13px;
  }

  .overview-grid {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 18px;
    margin-bottom: 22px;
  }

  .overview-card h3 {
    margin: 0 0 18px;
    color: var(--green-dark);
    font-size: 17px;
  }

  .chart-row {
    display: grid;
    grid-template-columns: 75px 1fr 30px;
    align-items: center;
    gap: 10px;
    margin: 14px 0;
    font-size: 12px;
    color: var(--muted);
  }

  .chart-track {
    background: #edf3ee;
    height: 10px;
    border-radius: 20px;
    overflow: hidden;
  }

  .chart-fill {
    background: linear-gradient(90deg, #16834b, #77c98d);
    height: 100%;
    border-radius: 20px;
  }

  .recent-item {
    padding: 11px 0;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
  }

  .recent-item:last-child {
    border-bottom: 0;
  }

  .recent-item strong {
    display: block;
    margin-bottom: 5px;
  }

  .recent-item small {
    color: var(--muted);
  }

  .admin-section {
    scroll-margin-top: 15px;
  }

  .section-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 15px;
  }

  .section-top h2 {
    margin: 0 0 7px;
    color: var(--green-dark);
    font-size: 19px;
  }

  .section-top p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }

  .primary-button,
  .save-button {
    background: var(--green);
    color: white;
    border: 0;
    border-radius: 9px;
    padding: 12px 17px;
    cursor: pointer;
    font-weight: bold;
  }

  .primary-button:hover,
  .save-button:hover {
    background: var(--green-dark);
  }

  .secondary-button {
    background: #edf3ef;
    color: #405449;
    border: 0;
    border-radius: 9px;
    padding: 11px 16px;
    cursor: pointer;
  }

  .admin-form {
    display: none;
    background: #f7fbf8;
    border: 1px solid #dcebe0;
    border-radius: 12px;
    padding: 18px;
    margin: 18px 0;
  }

  .admin-form.open {
    display: block;
  }

  .admin-form label {
    display: block;
    margin: 13px 0 7px;
    font-size: 13px;
    font-weight: bold;
    color: #365443;
  }

  .admin-form input,
  .admin-form textarea {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #d5e2d9;
    background: white;
    border-radius: 8px;
    padding: 12px;
    font: inherit;
    font-size: 14px;
  }

  .admin-form textarea {
    min-height: 110px;
    resize: vertical;
  }

  .form-actions {
    display: flex;
    gap: 10px;
    margin-top: 17px;
    flex-wrap: wrap;
  }

  .admin-items {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 18px;
  }

  .admin-item {
    border: 1px solid var(--border);
    background: #fff;
    border-radius: 11px;
    padding: 16px;
    min-width: 0;
  }

  .admin-item h3 {
    margin: 0 0 8px;
    color: var(--green-dark);
    font-size: 15px;
    overflow-wrap: anywhere;
  }

  .admin-item p {
    color: var(--muted);
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .item-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 13px;
  }

  .edit-button,
  .delete-button {
    border: 0;
    border-radius: 7px;
    padding: 9px 13px;
    cursor: pointer;
  }

  .edit-button {
    background: #e7f3eb;
    color: #126b3a;
  }

  .delete-button {
    background: #fff0ef;
    color: #b42318;
  }

  .empty-message {
    color: var(--muted);
    background: #f7faf8;
    padding: 17px;
    border-radius: 9px;
    font-size: 13px;
  }

  .public-link {
    display: inline-block;
    color: var(--green);
    margin: 12px 0 25px;
    font-weight: bold;
  }

  footer {
    text-align: center;
    padding: 22px;
    color: var(--muted);
  }

  @media (max-width: 950px) {
    .stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .overview-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 700px) {
    .admin-main {
      padding: 13px;
    }

    .dashboard-layout {
      grid-template-columns: 1fr;
    }

    .dashboard-sidebar {
      position: static;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 10px;
    }

    .sidebar-heading {
      width: 100%;
      padding-bottom: 5px;
    }

    .sidebar-link {
      width: auto;
      font-size: 12px;
      padding: 10px;
    }

    .admin-header {
      padding: 19px;
    }

    .admin-header h1 {
      font-size: 21px;
    }

    .admin-items {
      grid-template-columns: 1fr;
    }

    .stat-card {
      padding: 14px;
    }

    .stat-number {
      font-size: 24px;
    }

    .admin-welcome,
    .account-card,
    .overview-card,
    .admin-section {
      padding: 16px;
    }
  }
`;

document.head.appendChild(style);

// ======================================
// 4. SMALL HELPERS
// ======================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(text, error = false) {
  const message = document.getElementById("admin-message");
  if (!message) return;

  message.textContent = text;
  message.style.color = error ? "#b42318" : "#087a43";
  message.style.borderLeftColor = error ? "#b42318" : "#16834b";
}

function getDisplayValue(key, item) {
  if (key === "news") return item.title || "මාතෘකාවක් නැත";
  if (key === "staff") return item.name || "නමක් නැත";
  if (key === "downloads") return item.name || item.title || "ලේඛනයක්";
  if (key === "gallery") return item.caption || item.title || "ඡායාරූපයක්";
  return "";
}

function getDate(item) {
  const value = item.createdAt || item.updatedAt;

  if (value?.toDate) return value.toDate();

  return null;
}

// ======================================
// 5. BUILD DASHBOARD LAYOUT
// ======================================

function buildDashboard() {
  const main = document.querySelector(".admin-main");
  if (!main) return;

  const welcome = main.querySelector(".admin-welcome");
  const message = main.querySelector("#admin-message");
  const data = main.querySelector("#data");

  if (!data) return;

  const publicLink = main.querySelector('a[href="index.html"]')?.parentElement;

  main.innerHTML = "";

  const layout = document.createElement("div");
  layout.className = "dashboard-layout";

  const sidebar = document.createElement("aside");
  sidebar.className = "dashboard-sidebar";

  sidebar.innerHTML = `
    <div class="sidebar-heading">පරිපාලන මෙනුව</div>

    <a class="sidebar-link active" href="#overview">📊 Dashboard</a>
    <a class="sidebar-link" href="#news-section">📰 පුවත්</a>
    <a class="sidebar-link" href="#staff-section">👥 නිලධාරීන්</a>
    <a class="sidebar-link" href="#downloads-section">📁 ලේඛන</a>
    <a class="sidebar-link" href="#gallery-section">🖼️ ඡායාරූප</a>
    <a class="sidebar-link" href="#account-details">👤 ගිණුම් තොරතුරු</a>
  `;

  const content = document.createElement("div");
  content.className = "dashboard-content";

  if (welcome) content.appendChild(welcome);
  if (message) content.appendChild(message);

  const account = document.createElement("div");
  account.className = "account-card";
  account.id = "account-details";

  account.innerHTML = `
    <div>
      <strong id="account-name">පරිශීලක ගිණුම</strong>
      <small id="account-email"></small>
    </div>
    <span class="role-label" id="account-role">පරීක්ෂා කරමින්...</span>
  `;

  content.appendChild(account);

  const overview = document.createElement("section");
  overview.id = "overview";
  overview.innerHTML = `
    <h2 class="overview-title">Dashboard සාරාංශය</h2>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon">📰</div>
        <div class="stat-number" id="count-news">0</div>
        <div class="stat-label">මුළු පුවත් ගණන</div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">👥</div>
        <div class="stat-number" id="count-staff">0</div>
        <div class="stat-label">මුළු නිලධාරීන් ගණන</div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">📁</div>
        <div class="stat-number" id="count-downloads">0</div>
        <div class="stat-label">මුළු ලේඛන ගණන</div>
      </div>

      <div class="stat-card">
        <div class="stat-icon">🖼️</div>
        <div class="stat-number" id="count-gallery">0</div>
        <div class="stat-label">මුළු ඡායාරූප ගණන</div>
      </div>
    </div>

    <div class="overview-grid">
      <div class="overview-card">
        <h3>දත්ත සාරාංශය</h3>
        <div id="analytics-chart"></div>
      </div>

      <div class="overview-card">
        <h3>අලුතින් එකතු කළ දත්ත</h3>
        <div id="recent-activity"></div>
      </div>
    </div>
  `;

  content.appendChild(overview);
  content.appendChild(data);

  if (publicLink) content.appendChild(publicLink);

  layout.appendChild(sidebar);
  layout.appendChild(content);
  main.appendChild(layout);

  sidebar.querySelectorAll(".sidebar-link").forEach(link => {
    link.addEventListener("click", () => {
      sidebar.querySelectorAll(".sidebar-link").forEach(item => {
        item.classList.remove("active");
      });
      link.classList.add("active");
    });
  });

  createForms();
}

// ======================================
// 6. CREATE SIMPLE FORMS
// ======================================

function createForms() {
  Object.entries(collections).forEach(([key, config]) => {
    const section = document.getElementById(
      key === "news" ? "news-section" :
      key === "staff" ? "staff-section" :
      key === "downloads" ? "downloads-section" :
      "gallery-section"
    );

    if (!section) return;

    const fieldsHTML = config.fields.map(field => {
      const required = field.required ? "required" : "";
      const type = field.type || "text";

      if (type === "textarea") {
        return `
          <label>${escapeHTML(field.label)}</label>
          <textarea name="${field.name}" ${required}></textarea>
        `;
      }

      return `
        <label>${escapeHTML(field.label)}</label>
        <input
          type="${type}"
          name="${field.name}"
          ${required}
        >
      `;
    }).join("");

    section.innerHTML = `
      <div class="section-top">
        <div>
          <h2>${config.icon} ${config.title}</h2>
          <p>${config.description}</p>
        </div>

        <button
          type="button"
          class="primary-button"
          data-action="add"
          data-collection="${key}"
        >
          ＋ අලුතින් එකතු කරන්න
        </button>
      </div>

      <form class="admin-form" data-collection="${key}">
        <input type="hidden" name="editId">

        <h3 class="form-heading">නව තොරතුරු ඇතුළත් කරන්න</h3>

        ${fieldsHTML}

        <div class="form-actions">
          <button type="submit" class="save-button">
            💾 තොරතුරු සුරකින්න
          </button>

          <button
            type="button"
            class="secondary-button"
            data-action="cancel"
            data-collection="${key}"
          >
            අවලංගු කරන්න
          </button>
        </div>
      </form>

      <div class="admin-items" id="${key}-items">
        <div class="empty-message">දත්ත ලබාගනිමින් පවතී...</div>
      </div>
    `;
  });
}

// ======================================
// 7. RENDER DATA CARDS
// ======================================

function renderItems(key) {
  const container = document.getElementById(key + "-items");
  if (!container) return;

  if (!savedData[key].length) {
    container.innerHTML = `
      <div class="empty-message">
        දැනට මෙම අංශයට තොරතුරු ඇතුළත් කර නැත.
      </div>
    `;
    return;
  }

  container.innerHTML = savedData[key].map(item => {
    let description =
      item.excerpt ||
      item.designation ||
      item.position ||
      item.type ||
      item.phone ||
      item.url ||
      item.image ||
      "";

    const deleteButton = currentRole === "superadmin"
      ? `
        <button
          type="button"
          class="delete-button"
          data-action="delete"
          data-collection="${key}"
          data-id="${escapeHTML(item.id)}"
        >
          🗑️ මකන්න
        </button>
      `
      : "";

    return `
      <article class="admin-item">
        <h3>${escapeHTML(getDisplayValue(key, item))}</h3>
        <p>${escapeHTML(description)}</p>

        <div class="item-actions">
          <button
            type="button"
            class="edit-button"
            data-action="edit"
            data-collection="${key}"
            data-id="${escapeHTML(item.id)}"
          >
            ✏️ සංස්කරණය
          </button>

          ${deleteButton}
        </div>
      </article>
    `;
  }).join("");
}

// ======================================
// 8. LOAD FIREBASE DATA
// ======================================

async function loadData() {
  try {
    for (const key of Object.keys(collections)) {
      const snapshot = await getDocs(collection(db, key));

      savedData[key] = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderItems(key);
    }

    renderAnalytics();
    showMessage("සියලුම දත්ත සාර්ථකව ලබාගත්තා.");

  } catch (error) {
    console.error("Data loading error:", error);

    showMessage(
      "දත්ත ලබාගැනීමට නොහැකි වුණා. Firebase Rules සහ Internet සම්බන්ධතාව පරීක්ෂා කරන්න.",
      true
    );
  }
}

// ======================================
// 9. LIVE ANALYTICS DISPLAY
// ======================================

function renderAnalytics() {
  const counts = {
    news: savedData.news.length,
    staff: savedData.staff.length,
    downloads: savedData.downloads.length,
    gallery: savedData.gallery.length
  };

  document.getElementById("count-news").textContent = counts.news;
  document.getElementById("count-staff").textContent = counts.staff;
  document.getElementById("count-downloads").textContent = counts.downloads;
  document.getElementById("count-gallery").textContent = counts.gallery;

  const max = Math.max(...Object.values(counts), 1);

  const chart = document.getElementById("analytics-chart");

  chart.innerHTML = Object.entries(counts).map(([key, count]) => {
    const label = collections[key].title.replace(" කළමනාකරණය", "");

    return `
      <div class="chart-row">
        <span>${escapeHTML(label)}</span>
        <div class="chart-track">
          <div class="chart-fill" style="width:${(count / max) * 100}%"></div>
        </div>
        <strong>${count}</strong>
      </div>
    `;
  }).join("");

  const recent = Object.entries(savedData).flatMap(([key, items]) =>
    items.map(item => ({
      title: getDisplayValue(key, item),
      section: collections[key].title,
      date: getDate(item)
    }))
  ).sort((a, b) => {
    return (b.date?.getTime() || 0) - (a.date?.getTime() || 0);
  }).slice(0, 6);

  const recentContainer = document.getElementById("recent-activity");

  if (!recent.length) {
    recentContainer.innerHTML = `
      <div class="empty-message">තවම දත්ත ඇතුළත් කර නැත.</div>
    `;
    return;
  }

  recentContainer.innerHTML = recent.map(item => `
    <div class="recent-item">
      <strong>${escapeHTML(item.title)}</strong>
      <small>${escapeHTML(item.section)}</small>
    </div>
  `).join("");
}

// ======================================
// 10. OPEN / CLOSE FORMS
// ======================================

function openForm(key, item = null) {
  const form = document.querySelector(
    `.admin-form[data-collection="${key}"]`
  );

  if (!form) return;

  form.reset();
  form.elements.editId.value = "";

  if (item) {
    form.elements.editId.value = item.id;

    collections[key].fields.forEach(field => {
      let value = item[field.name] ?? "";

      if (key === "staff" && field.name === "designation") {
        value = item.designation || item.position || "";
      }

      if (key === "downloads" && field.name === "name") {
        value = item.name || item.title || "";
      }

      if (key === "gallery" && field.name === "caption") {
        value = item.caption || item.title || "";
      }

      if (key === "gallery" && field.name === "image") {
        value = item.image || item.imageUrl || "";
      }

      form.elements[field.name].value = value;
    });

    form.querySelector(".form-heading").textContent =
      "තොරතුරු සංස්කරණය කරන්න";
  } else {
    form.querySelector(".form-heading").textContent =
      "නව තොරතුරු ඇතුළත් කරන්න";
  }

  form.classList.add("open");

  form.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function closeForm(key) {
  const form = document.querySelector(
    `.admin-form[data-collection="${key}"]`
  );

  if (!form) return;

  form.reset();
  form.elements.editId.value = "";
  form.classList.remove("open");
}

// ======================================
// 11. SAVE DATA
// ======================================

document.addEventListener("submit", async event => {
  const form = event.target.closest(".admin-form");
  if (!form) return;

  event.preventDefault();

  if (!currentRole) {
    showMessage("ඔබට මෙම ක්‍රියාව සිදු කිරීමට අවසර නැත.", true);
    return;
  }

  const key = form.dataset.collection;
  const config = collections[key];

  if (!config) return;

  const editId = form.elements.editId.value;
  const data = {};

  config.fields.forEach(field => {
    data[field.name] = form.elements[field.name].value.trim();
  });

  if (key === "staff") {
    data.position = data.designation;
  }

  if (key === "downloads") {
    data.title = data.name;
  }

  if (key === "gallery") {
    data.title = data.caption;
    data.imageUrl = data.image;
  }

  const saveButton = form.querySelector(".save-button");
  saveButton.disabled = true;
  saveButton.textContent = "සුරකිමින් පවතී...";

  try {
    if (editId) {
      await updateDoc(doc(db, key, editId), {
        ...data,
        updatedAt: serverTimestamp()
      });

      showMessage("තොරතුරු සාර්ථකව යාවත්කාලීන කළා.");
    } else {
      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp()
      });

      showMessage("නව තොරතුරු සාර්ථකව එකතු කළා.");
    }

    closeForm(key);
    await loadData();

  } catch (error) {
    console.error("Save error:", error);

    showMessage(
      "තොරතුරු සුරැකීමට නොහැකි වුණා. නැවත උත්සාහ කරන්න.",
      true
    );

  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "💾 තොරතුරු සුරකින්න";
  }
});

// ======================================
// 12. BUTTON ACTIONS
// ======================================

document.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const key = button.dataset.collection;

  if (!collections[key]) return;

  if (action === "add") {
    openForm(key);
    return;
  }

  if (action === "cancel") {
    closeForm(key);
    return;
  }

  const id = button.dataset.id;
  const item = savedData[key].find(entry => entry.id === id);

  if (!item) return;

  if (action === "edit") {
    openForm(key, item);
    return;
  }

  if (action === "delete") {
    if (currentRole !== "superadmin") {
      showMessage("දත්ත මකා දැමීමට Super Admin අවසර අවශ්‍යයි.", true);
      return;
    }

    const confirmed = window.confirm(
      "මෙම තොරතුර ස්ථිරවම මකා දැමීමට ඔබට විශ්වාසද?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, key, id));

      showMessage("තොරතුර සාර්ථකව මකා දැමුවා.");
      await loadData();

    } catch (error) {
      console.error("Delete error:", error);
      showMessage("මකා දැමීමට නොහැකි වුණා. නැවත උත්සාහ කරන්න.", true);
    }
  }
});

// ======================================
// 13. LOGOUT
// ======================================

const logoutButton = document.getElementById("logout-button");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.replace("login.html");
    } catch (error) {
      console.error("Logout error:", error);
      showMessage("Logout කිරීමට නොහැකි වුණා.", true);
    }
  });
}

// ======================================
// 14. AUTHENTICATION CHECK
// ======================================

onAuthStateChanged(auth, async user => {
  if (!user) {
    currentRole = null;
    window.location.replace("login.html");
    return;
  }

  const isSuperAdmin =
    user.uid === ADMIN_UID &&
    user.email?.toLowerCase() === ADMIN_EMAIL;

  const isOfficer =
    user.uid === OFFICER_UID &&
    user.email?.toLowerCase() === OFFICER_EMAIL;

  if (!isSuperAdmin && !isOfficer) {
    currentRole = null;

    alert("මෙම ගිණුමට Admin අවසර නැත.");

    try {
      await signOut(auth);
    } catch (error) {
      console.error("Unauthorized logout error:", error);
    }

    window.location.replace("login.html");
    return;
  }

  currentUser = user;
  currentRole = isSuperAdmin ? "superadmin" : "officer";

  buildDashboard();

  document.getElementById("account-name").textContent =
    isSuperAdmin ? "Super Admin" : "නිලධාරී ගිණුම";

  document.getElementById("account-email").textContent =
    user.email || "";

  document.getElementById("account-role").textContent =
    isSuperAdmin ? "සම්පූර්ණ පරිපාලන අවසර" : "දත්ත එකතු කිරීම සහ සංස්කරණය";

  if (isSuperAdmin) {
    showMessage("Super Admin ලෙස පිවිස ඇත. සියලුම අවසර ලබාදී ඇත.");
  } else {
    showMessage("නිලධාරී ගිණුමෙන් පිවිස ඇත. Add සහ Edit අවසර ලබාදී ඇත.");
  }

  await loadData();
});
