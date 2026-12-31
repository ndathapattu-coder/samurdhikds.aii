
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
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// ======================================
// 1. USER PERMISSIONS
// ======================================

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

let currentRole = null;

const savedData = {};

// ======================================
// 2. COLLECTION CONFIGURATION
// ======================================

const collections = {
  projects: {
    title: "ව්‍යාපෘති",
    icon: "📊",
    description: "ව්‍යාපෘති තොරතුරු කළමනාකරණය",
    fields: [
      { name: "title", label: "ව්‍යාපෘතියේ නම", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "status", label: "තත්ත්වය" }
    ]
  },

  institutions: {
    title: "ආයතන",
    icon: "🏢",
    description: "ආයතන සම්බන්ධ තොරතුරු",
    fields: [
      { name: "title", label: "ආයතනයේ නම", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "officer", label: "භාර නිලධාරියා" },
      { name: "phone", label: "දුරකථන අංකය" }
    ]
  },

  accounts: {
    title: "ගිණුම්",
    icon: "📒",
    description: "ගිණුම් අංශයේ තොරතුරු",
    fields: [
      { name: "title", label: "මාතෘකාව", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "reference", label: "යොමු අංකය" }
    ]
  },

  prajamula: {
    title: "ප්‍රජාමූල",
    icon: "🤝",
    description: "ප්‍රජාමූල අංශයේ තොරතුරු",
    fields: [
      { name: "title", label: "මාතෘකාව", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "location", label: "ස්ථානය" }
    ]
  },

  sales: {
    title: "අලෙවි",
    icon: "🛒",
    description: "අලෙවි අංශයේ තොරතුරු",
    fields: [
      { name: "title", label: "මාතෘකාව", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "amount", label: "මුදල" }
    ]
  },

  socialDevelopment: {
    title: "සමාජ සංවර්ධන",
    icon: "🌱",
    description: "සමාජ සංවර්ධන අංශයේ තොරතුරු",
    fields: [
      { name: "title", label: "වැඩසටහනේ නම", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "location", label: "ස්ථානය" }
    ]
  },

  banks: {
    title: "බැංකු",
    icon: "🏦",
    description: "ප්‍රජාමූල බැංකු තොරතුරු",
    fields: [
      { name: "title", label: "බැංකුවේ නම", required: true },
      { name: "description", label: "විස්තරය", type: "textarea" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "address", label: "ලිපිනය" }
    ]
  },

  news: {
    title: "පුවත්",
    icon: "📰",
    description: "වෙබ් අඩවියේ පුවත් කළමනාකරණය",
    fields: [
      { name: "title", label: "පුවත් මාතෘකාව", required: true },
      { name: "category", label: "වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "excerpt", label: "කෙටි විස්තරය" },
      { name: "content", label: "සම්පූර්ණ විස්තරය", type: "textarea" }
    ]
  },

  staff: {
    title: "නිලධාරීන්",
    icon: "👥",
    description: "නිලධාරී තොරතුරු කළමනාකරණය",
    fields: [
      { name: "name", label: "නම", required: true },
      { name: "designation", label: "තනතුර" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "email", label: "Email" },
      { name: "photo", label: "ඡායාරූප URL" }
    ]
  },

  downloads: {
    title: "ලේඛන",
    icon: "📁",
    description: "බාගත කිරීමට ලබාදෙන ලේඛන",
    fields: [
      { name: "name", label: "ලේඛනයේ නම", required: true },
      { name: "type", label: "ලේඛන වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "url", label: "බාගත කිරීමේ URL", type: "url", required: true }
    ]
  },

  gallery: {
    title: "ඡායාරූප",
    icon: "🖼️",
    description: "ඡායාරූප ගැලරිය කළමනාකරණය",
    fields: [
      { name: "caption", label: "ඡායාරූප විස්තරය", required: true },
      { name: "image", label: "ඡායාරූප URL", type: "url", required: true }
    ]
  }
};

// ======================================
// 3. WEBSITE SETTINGS - SUPER ADMIN ONLY
// ======================================

const settingFields = [
  { name: "siteTitle", label: "වෙබ් අඩවියේ නම" },
  { name: "slider1", label: "Slider පළමු ඡායාරූප URL", type: "url" },
  { name: "slider2", label: "Slider දෙවන ඡායාරූප URL", type: "url" },
  { name: "slider3", label: "Slider තෙවන ඡායාරූප URL", type: "url" },
  { name: "homeTitle", label: "මුල් පිටුවේ ප්‍රධාන මාතෘකාව" },
  { name: "homeDescription", label: "මුල් පිටුවේ විස්තරය", type: "textarea" },
  { name: "phone", label: "දුරකථන අංකය" },
  { name: "email", label: "Email ලිපිනය" },
  { name: "address", label: "ලිපිනය" },
  { name: "vision", label: "දැක්ම", type: "textarea" },
  { name: "mission", label: "මෙහෙවර", type: "textarea" },
  { name: "facebook", label: "Facebook URL", type: "url" },
  { name: "youtube", label: "YouTube URL", type: "url" },
  { name: "mapUrl", label: "Google Map URL", type: "url" },
  { name: "themeColor", label: "ප්‍රධාන වර්ණය (උදා: #147a3d)" }
];

// ======================================
// 4. DESIGN
// ======================================

const style = document.createElement("style");

style.textContent = `
:root {
  --green:#147a3d;
  --dark:#09552b;
  --light:#eaf6ee;
  --page:#f5f8f5;
  --border:#e3ebe5;
  --text:#26372c;
  --muted:#748078;
}

body {
  margin:0;
  background:var(--page);
  color:var(--text);
  font-family:Arial,"Noto Sans Sinhala",sans-serif;
}

.admin-header {
  background:linear-gradient(120deg,#09552b,#16834b);
  color:white;
  padding:22px 30px;
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:12px;
}

.admin-header h1 { margin:0; font-size:23px; }
.admin-header p { margin:4px 0; }

#logout-button {
  background:white;
  color:var(--dark);
  border:0;
  border-radius:8px;
  padding:11px 18px;
  font-weight:bold;
  cursor:pointer;
}

.admin-main {
  max-width:1500px;
  margin:auto;
  padding:24px;
}

.dashboard-layout {
  display:grid;
  grid-template-columns:245px minmax(0,1fr);
  gap:20px;
  align-items:start;
}

.dashboard-sidebar {
  background:white;
  border:1px solid var(--border);
  border-radius:14px;
  padding:15px 10px;
  position:sticky;
  top:12px;
}

.sidebar-heading {
  color:var(--green);
  font-weight:bold;
  padding:10px;
  font-size:14px;
}

.sidebar-link {
  display:block;
  text-decoration:none;
  color:#526258;
  padding:12px;
  border-radius:8px;
  margin:3px 0;
  font-size:14px;
  font-weight:600;
  cursor:pointer;
}

.sidebar-link:hover,
.sidebar-link.active {
  background:var(--light);
  color:var(--dark);
}

.dashboard-content { min-width:0; }

.admin-welcome,
.account-card,
.admin-section,
.overview-card,
.stat-card {
  background:white;
  border:1px solid var(--border);
  border-radius:13px;
  padding:20px;
  margin-bottom:18px;
  box-shadow:0 4px 15px #123c2010;
}

.admin-welcome h2 { color:var(--dark); margin-top:0; }
.admin-welcome p { color:var(--muted); }

.account-card {
  display:flex;
  justify-content:space-between;
  align-items:center;
  flex-wrap:wrap;
  gap:12px;
  background:#f0f8f2;
}

.account-card strong { display:block; margin-bottom:6px; }
.account-card small { color:var(--muted); }

.role-label {
  background:#d8efdf;
  color:var(--dark);
  padding:8px 13px;
  border-radius:20px;
  font-size:12px;
  font-weight:bold;
}

#admin-message {
  padding:13px 16px;
  background:white;
  border:1px solid var(--border);
  border-left:4px solid var(--green);
  border-radius:8px;
  margin-bottom:18px;
  font-size:14px;
}

.page-section { display:none; }
.page-section.active { display:block; }

.section-top {
  display:flex;
  justify-content:space-between;
  align-items:center;
  flex-wrap:wrap;
  gap:12px;
  margin-bottom:18px;
}

.section-top h2 { margin:0 0 7px; color:var(--dark); }
.section-top p { margin:0; color:var(--muted); font-size:13px; }

.primary-button,
.save-button {
  background:var(--green);
  color:white;
  border:0;
  border-radius:8px;
  padding:11px 16px;
  cursor:pointer;
  font-weight:bold;
}

.primary-button:hover,
.save-button:hover { background:var(--dark); }

.secondary-button {
  background:#edf2ee;
  color:#405449;
  border:0;
  border-radius:8px;
  padding:11px 16px;
  cursor:pointer;
}

.admin-form {
  display:none;
  background:#f7fbf8;
  border:1px solid #dcebe0;
  border-radius:11px;
  padding:18px;
  margin:18px 0;
}

.admin-form.open { display:block; }

.admin-form label {
  display:block;
  font-size:13px;
  font-weight:bold;
  margin:13px 0 7px;
  color:#365443;
}

.admin-form input,
.admin-form textarea {
  width:100%;
  box-sizing:border-box;
  border:1px solid #d5e2d9;
  border-radius:8px;
  background:white;
  padding:12px;
  font:inherit;
}

.admin-form textarea { min-height:100px; resize:vertical; }

.form-actions,
.item-actions {
  display:flex;
  flex-wrap:wrap;
  gap:9px;
  margin-top:15px;
}

.admin-items {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:12px;
  margin-top:18px;
}

.admin-item {
  background:white;
  border:1px solid var(--border);
  border-radius:10px;
  padding:16px;
  min-width:0;
}

.admin-item h3 {
  margin:0 0 8px;
  color:var(--dark);
  font-size:15px;
  overflow-wrap:anywhere;
}

.admin-item p {
  color:var(--muted);
  font-size:13px;
  overflow-wrap:anywhere;
}

.edit-button,
.delete-button {
  border:0;
  border-radius:7px;
  padding:9px 12px;
  cursor:pointer;
}

.edit-button { background:#e7f3eb; color:#126b3a; }
.delete-button { background:#fff0ef; color:#b42318; }

.empty-message {
  background:#f7faf8;
  color:var(--muted);
  padding:17px;
  border-radius:8px;
  font-size:13px;
}

.stats-grid {
  display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));
  gap:12px;
}

.stat-number {
  font-size:27px;
  color:var(--dark);
  font-weight:bold;
}

.stat-label { color:var(--muted); font-size:13px; }

.overview-title { color:var(--dark); }

.chart-row {
  display:grid;
  grid-template-columns:110px 1fr 30px;
  gap:9px;
  align-items:center;
  margin:13px 0;
  font-size:12px;
}

.chart-track {
  background:#edf3ee;
  height:10px;
  border-radius:20px;
  overflow:hidden;
}

.chart-fill {
  height:100%;
  background:linear-gradient(90deg,#16834b,#77c98d);
}

.overview-grid {
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:15px;
}

.recent-item {
  padding:10px 0;
  border-bottom:1px solid var(--border);
  font-size:13px;
}

.recent-item small { display:block; color:var(--muted); margin-top:5px; }

.public-link { color:var(--green); font-weight:bold; }

@media(max-width:950px) {
  .stats-grid { grid-template-columns:repeat(2,1fr); }
  .overview-grid { grid-template-columns:1fr; }
}

@media(max-width:700px) {
  .admin-main { padding:12px; }
  .dashboard-layout { grid-template-columns:1fr; }
  .dashboard-sidebar {
    position:static;
    display:flex;
    flex-wrap:wrap;
    gap:3px;
  }
  .sidebar-heading { width:100%; }
  .sidebar-link { padding:9px; font-size:12px; }
  .admin-items { grid-template-columns:1fr; }
  .admin-header { padding:17px; }
  .admin-header h1 { font-size:20px; }
}
`;

document.head.appendChild(style);

// ======================================
// 5. HELPERS
// ======================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#039;"
  })[char]);
}

function showMessage(message, error = false) {
  const box = document.getElementById("admin-message");
  if (!box) return;

  box.textContent = message;
  box.style.color = error ? "#b42318" : "#087a43";
  box.style.borderLeftColor = error ? "#b42318" : "#16834b";
}

function getTitle(key, item) {
  if (key === "staff") return item.name || "නමක් නැත";
  if (key === "downloads") return item.name || item.title || "ලේඛනයක්";
  if (key === "gallery") return item.caption || item.title || "ඡායාරූපයක්";
  return item.title || "මාතෘකාවක් නැත";
}

function getDescription(item) {
  return item.description ||
    item.excerpt ||
    item.designation ||
    item.position ||
    item.type ||
    item.phone ||
    item.url ||
    item.image ||
    "";
}

// ======================================
// 6. BUILD DASHBOARD
// ======================================

function buildDashboard() {
  const main = document.querySelector(".admin-main");
  if (!main) return;

  const isAdmin = currentRole === "superadmin";

  const menu = [
    ["overview","📊","Dashboard"],
    ["projects","📊","ව්‍යාපෘති"],
    ["institutions","🏢","ආයතන"],
    ["accounts","📒","ගිණුම්"],
    ["prajamula","🤝","ප්‍රජාමූල"],
    ["sales","🛒","අලෙවි"],
    ["socialDevelopment","🌱","සමාජ සංවර්ධන"],
    ["banks","🏦","බැංකු"],
    ["news","📰","පුවත්"],
    ["staff","👥","නිලධාරීන්"],
    ["downloads","📁","ලේඛන"],
    ["gallery","🖼️","ඡායාරූප"]
  ];

  if (isAdmin) {
    menu.push(["settings","⚙️","Website Settings"]);
  }

  menu.push(["account","👤","ගිණුම් තොරතුරු"]);

  main.innerHTML = `
    <div class="dashboard-layout">

      <aside class="dashboard-sidebar">
        <div class="sidebar-heading">පරිපාලන මෙනුව</div>
        ${menu.map((item,index) => `
          <a href="#${item[0]}"
             class="sidebar-link ${index===0?"active":""}"
             data-page="${item[0]}">
             ${item[1]} ${item[2]}
          </a>
        `).join("")}
      </aside>

      <div class="dashboard-content">

        <section class="admin-welcome">
          <h2>පරිපාලන පුවරුවට සාදරයෙන් පිළිගනිමු</h2>
          <p>අදාළ අංශය තෝරාගෙන තොරතුරු කළමනාකරණය කරන්න.</p>
        </section>

        <div id="admin-message">දත්ත ලබාගනිමින් පවතී...</div>

        <section id="account" class="page-section">
          <div class="admin-section">
            <h2>👤 ගිණුම් තොරතුරු</h2>
            <p id="account-email"></p>
            <p id="account-role"></p>
          </div>
        </section>

        <section id="overview" class="page-section active">
          <h2 class="overview-title">Dashboard සාරාංශය</h2>

          <div class="stats-grid">
            ${Object.entries(collections).map(([key,config]) => `
              <div class="stat-card">
                <div>${config.icon}</div>
                <div class="stat-number" id="count-${key}">0</div>
                <div class="stat-label">${config.title}</div>
              </div>
            `).join("")}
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
        </section>

        ${Object.entries(collections).map(([key,config]) => `
          <section id="${key}" class="page-section">
            <div class="admin-section">
              <div class="section-top">
                <div>
                  <h2>${config.icon} ${config.title} කළමනාකරණය</h2>
                  <p>${config.description}</p>
                </div>
                <button class="primary-button"
                  data-action="add"
                  data-collection="${key}">
                  ＋ අලුතින් එකතු කරන්න
                </button>
              </div>

              <form class="admin-form" data-collection="${key}">
                <input type="hidden" name="editId">
                <h3 class="form-heading">නව තොරතුරු ඇතුළත් කරන්න</h3>

                ${config.fields.map(field => `
                  <label>${escapeHTML(field.label)}</label>
                  ${field.type === "textarea"
                    ? `<textarea name="${field.name}" ${field.required?"required":""}></textarea>`
                    : `<input type="${field.type || "text"}"
                              name="${field.name}"
                              ${field.required?"required":""}>`
                  }
                `).join("")}

                <div class="form-actions">
                  <button class="save-button" type="submit">
                    💾 සුරකින්න
                  </button>
                  <button class="secondary-button" type="button"
                    data-action="cancel"
                    data-collection="${key}">
                    අවලංගු කරන්න
                  </button>
                </div>
              </form>

              <div class="admin-items" id="${key}-items">
                <div class="empty-message">දත්ත ලබාගනිමින් පවතී...</div>
              </div>
            </div>
          </section>
        `).join("")}

        ${isAdmin ? `
          <section id="settings" class="page-section">
            <div class="admin-section">
              <h2>⚙️ Website Settings</h2>
              <p>වෙබ් අඩවියේ ප්‍රධාන තොරතුරු මෙතැනින් කළමනාකරණය කළ හැකිය.</p>

              <form id="settings-form" class="admin-form open">
                ${settingFields.map(field => `
                  <label>${escapeHTML(field.label)}</label>
                  ${field.type === "textarea"
                    ? `<textarea name="${field.name}"></textarea>`
                    : `<input type="${field.type || "text"}" name="${field.name}">`
                  }
                `).join("")}

                <div class="form-actions">
                  <button type="submit" class="save-button">
                    💾 Website Settings සුරකින්න
                  </button>
                </div>
              </form>
            </div>
          </section>
        ` : ""}

        <p><a class="public-link" href="index.html">← Public Website එකට යන්න</a></p>

      </div>
    </div>
  `;

  document.getElementById("account-email").textContent =
    auth.currentUser?.email || "";

  document.getElementById("account-role").textContent =
    isAdmin ? "Super Admin - සම්පූර්ණ අවසර" : "Officer - Add / Edit අවසර";

  main.querySelectorAll(".sidebar-link").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();

      const page = link.dataset.page;

      main.querySelectorAll(".page-section").forEach(section => {
        section.classList.remove("active");
      });

      main.querySelectorAll(".sidebar-link").forEach(item => {
        item.classList.remove("active");
      });

      document.getElementById(page)?.classList.add("active");
      link.classList.add("active");

      history.replaceState(null, "", "#" + page);
    });
  });
}

// ======================================
// 7. LOAD AND DISPLAY DATA
// ======================================

async function loadData() {
  try {
    for (const key of Object.keys(collections)) {
      const snapshot = await getDocs(collection(db,key));

      savedData[key] = snapshot.docs.map(item => ({
        id:item.id,
        ...item.data()
      }));

      renderItems(key);
    }

    renderAnalytics();
    showMessage("දත්ත සාර්ථකව ලබාගත්තා.");

  } catch(error) {
    console.error(error);
    showMessage(
      "දත්ත ලබාගැනීමට නොහැකියි. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

function renderItems(key) {
  const container = document.getElementById(key + "-items");
  if (!container) return;

  const items = savedData[key] || [];

  if (!items.length) {
    container.innerHTML = `<div class="empty-message">දැනට තොරතුරු ඇතුළත් කර නැත.</div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <article class="admin-item">
      <h3>${escapeHTML(getTitle(key,item))}</h3>
      <p>${escapeHTML(getDescription(item))}</p>

      <div class="item-actions">
        <button class="edit-button"
          data-action="edit"
          data-collection="${key}"
          data-id="${escapeHTML(item.id)}">
          ✏️ සංස්කරණය
        </button>

        ${currentRole === "superadmin" ? `
          <button class="delete-button"
            data-action="delete"
            data-collection="${key}"
            data-id="${escapeHTML(item.id)}">
            🗑️ මකන්න
          </button>
        ` : ""}
      </div>
    </article>
  `).join("");
}

// ======================================
// 8. DASHBOARD ANALYTICS
// ======================================

function renderAnalytics() {
  const counts = Object.keys(collections).map(key => ({
    key,
    count:(savedData[key] || []).length
  }));

  counts.forEach(item => {
    const element = document.getElementById("count-" + item.key);
    if (element) element.textContent = item.count;
  });

  const max = Math.max(...counts.map(item => item.count),1);

  const chart = document.getElementById("analytics-chart");

  if (chart) {
    chart.innerHTML = counts.map(item => `
      <div class="chart-row">
        <span>${escapeHTML(collections[item.key].title)}</span>
        <div class="chart-track">
          <div class="chart-fill" style="width:${item.count/max*100}%"></div>
        </div>
        <strong>${item.count}</strong>
      </div>
    `).join("");
  }

  const recent = Object.entries(savedData).flatMap(([key,items]) =>
    (items || []).map(item => ({
      title:getTitle(key,item),
      section:collections[key].title,
      time:item.createdAt?.toMillis?.() || 0
    }))
  ).sort((a,b) => b.time-a.time).slice(0,6);

  const recentBox = document.getElementById("recent-activity");

  if (recentBox) {
    recentBox.innerHTML = recent.length
      ? recent.map(item => `
          <div class="recent-item">
            <strong>${escapeHTML(item.title)}</strong>
            <small>${escapeHTML(item.section)}</small>
          </div>
        `).join("")
      : `<div class="empty-message">තවම දත්ත ඇතුළත් කර නැත.</div>`;
  }
}

// ======================================
// 9. OPEN AND CLOSE FORMS
// ======================================

function openForm(key,item=null) {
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

      if (form.elements[field.name]) {
        form.elements[field.name].value = value;
      }
    });

    form.querySelector(".form-heading").textContent =
      "තොරතුරු සංස්කරණය කරන්න";
  } else {
    form.querySelector(".form-heading").textContent =
      "නව තොරතුරු ඇතුළත් කරන්න";
  }

  form.classList.add("open");
  form.scrollIntoView({behavior:"smooth",block:"center"});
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
// 10. SAVE COLLECTION DATA
// ======================================

document.addEventListener("submit",async event => {
  const form = event.target.closest(".admin-form[data-collection]");
  if (!form) return;

  event.preventDefault();

  const key = form.dataset.collection;
  const config = collections[key];

  if (!config || !currentRole) return;

  const data = {};
  const editId = form.elements.editId.value;

  config.fields.forEach(field => {
    data[field.name] = form.elements[field.name].value.trim();
  });

  // Keep compatibility with existing website fields
  if (key === "staff") data.position = data.designation;
  if (key === "downloads") data.title = data.name;
  if (key === "gallery") {
    data.title = data.caption;
    data.imageUrl = data.image;
  }

  const button = form.querySelector(".save-button");
  button.disabled = true;
  button.textContent = "සුරකිමින්...";

  try {
    if (editId) {
      await updateDoc(doc(db,key,editId),{
        ...data,
        updatedAt:serverTimestamp()
      });

      showMessage("තොරතුරු යාවත්කාලීන කළා.");
    } else {
      await addDoc(collection(db,key),{
        ...data,
        createdAt:serverTimestamp()
      });

      showMessage("නව තොරතුරු එකතු කළා.");
    }

    closeForm(key);
    await loadData();

  } catch(error) {
    console.error(error);
    showMessage("සුරැකීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",true);
  } finally {
    button.disabled = false;
    button.textContent = "💾 සුරකින්න";
  }
});

// ======================================
// 11. BUTTON ACTIONS
// ======================================

document.addEventListener("click",async event => {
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
  const item = (savedData[key] || []).find(x => x.id === id);

  if (!item) return;

  if (action === "edit") {
    openForm(key,item);
    return;
  }

  if (action === "delete") {
    if (currentRole !== "superadmin") {
      showMessage("මකා දැමීමට Super Admin අවසර අවශ්‍යයි.",true);
      return;
    }

    if (!confirm("මෙම තොරතුර මකා දැමීමට විශ්වාසද?")) return;

    try {
      await deleteDoc(doc(db,key,id));
      showMessage("තොරතුර මකා දැමුවා.");
      await loadData();
    } catch(error) {
      console.error(error);
      showMessage("මකා දැමීමට නොහැකි වුණා.",true);
    }
  }
});

// ======================================
// 12. WEBSITE SETTINGS
// ======================================

async function loadSettings() {
  if (currentRole !== "superadmin") return;

  try {
    const snapshot = await getDoc(doc(db,"siteSettings","main"));

    if (!snapshot.exists()) return;

    const data = snapshot.data();
    const form = document.getElementById("settings-form");

    settingFields.forEach(field => {
      if (form.elements[field.name]) {
        form.elements[field.name].value = data[field.name] || "";
      }
    });

  } catch(error) {
    console.error(error);
    showMessage("Website Settings ලබාගැනීමට නොහැකි වුණා.",true);
  }
}

document.addEventListener("submit",async event => {
  if (event.target.id !== "settings-form") return;

  event.preventDefault();

  if (currentRole !== "superadmin") {
    showMessage("මෙම සැකසුම් වෙනස් කළ හැක්කේ Super Admin ට පමණයි.",true);
    return;
  }

  const form = event.target;
  const data = {};

  settingFields.forEach(field => {
    data[field.name] = form.elements[field.name].value.trim();
  });

  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "සුරකිමින්...";

  try {
    await setDoc(doc(db,"siteSettings","main"),{
      ...data,
      updatedAt:serverTimestamp()
    },{merge:true});

    showMessage("Website Settings සාර්ථකව සුරැකුවා.");

  } catch(error) {
    console.error(error);
    showMessage("Settings සුරැකීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",true);
  } finally {
    button.disabled = false;
    button.textContent = "💾 Website Settings සුරකින්න";
  }
});

// ======================================
// 13. LOGOUT
// ======================================

document.getElementById("logout-button")?.addEventListener("click",async () => {
  try {
    await signOut(auth);
    window.location.replace("login.html");
  } catch(error) {
    console.error(error);
    showMessage("Logout කිරීමට නොහැකි වුණා.",true);
  }
});

// ======================================
// 14. AUTHENTICATION
// ======================================

onAuthStateChanged(auth,async user => {
  if (!user) {
    currentRole = null;
    window.location.replace("login.html");
    return;
  }

  const email = user.email?.toLowerCase();

  const isSuperAdmin =
    user.uid === ADMIN_UID && email === ADMIN_EMAIL;

  const isOfficer =
    user.uid === OFFICER_UID && email === OFFICER_EMAIL;

  if (!isSuperAdmin && !isOfficer) {
    alert("මෙම ගිණුමට Admin අවසර නැත.");
    await signOut(auth);
    window.location.replace("login.html");
    return;
  }

  currentRole = isSuperAdmin ? "superadmin" : "officer";

  buildDashboard();

  if (isSuperAdmin) {
    showMessage("Super Admin ලෙස පිවිස ඇත. සියලුම අවසර ලබාදී ඇත.");
  } else {
    showMessage("නිලධාරී ගිණුමෙන් පිවිස ඇත. Add සහ Edit අවසර ලබාදී ඇත.");
  }

  await loadData();

  if (isSuperAdmin) {
    await loadSettings();
  }
});
