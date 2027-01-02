
import { auth, db } from "./firebase-config.js";
import { initSubjectExcelDashboard } from "./excel-dashboard.js";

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
  serverTimestamp,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* =========================================
   ACCOUNT SETTINGS
========================================= */

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

let currentUser = null;
let currentRole = "";

let activeSection = "projects";
let activeContentType = "data";
let activeCategory = "all";

const subjectNames = {
  projects: "ව්‍යාපෘති",
  institutions: "ආයතන",
  accounts: "ගිණුම්",
  prajamula: "ප්‍රජාමූල",
  sales: "අලෙවි",
  socialDevelopment: "සමාජ සංවර්ධන",
  banks: "බැංකු"
};

let subjectKeys = Object.keys(subjectNames);

const savedData = {};
const categoryData = {};
const subjectContentData = {};

const optionalFields = [
  { name: "recordId", label: "හැඳුනුම් අංකය / යොමු අංකය" },
  { name: "date", label: "දිනය", type: "date" },
  { name: "officer", label: "අදාළ නිලධාරියා" },
  { name: "phone", label: "දුරකථන අංකය", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "ලිපිනය" },
  { name: "imageUrl", label: "රූපයේ URL", type: "url" },
  { name: "attachmentUrl", label: "ගොනුවේ URL", type: "url" },
  { name: "attachmentName", label: "ගොනුවේ නම" },
  { name: "linkUrl", label: "වෙබ් ලින්ක් එක", type: "url" },
  { name: "notes", label: "වෙනත් සටහන්", type: "textarea" }
];

const contentTypes = {
  data: { title: "දත්ත කළමනාකරණය" },
  news: { title: "පුවත් කළමනාකරණය" },
  announcements: { title: "නිවේදන කළමනාකරණය" },
  gallery: { title: "ඡායාරූප ගැලරිය" },
  documents: { title: "ලේඛන කළමනාකරණය" }
};

const publicCollections = {
  news: {
    title: "පොදු පුවත්",
    fields: [
      { name: "title", label: "මාතෘකාව", required: true },
      { name: "date", label: "දිනය", type: "date" },
      { name: "excerpt", label: "කෙටි විස්තරය" },
      { name: "content", label: "සම්පූර්ණ විස්තරය", type: "textarea" }
    ]
  },
  staff: {
    title: "නිලධාරීන්",
    fields: [
      { name: "name", label: "නම", required: true },
      { name: "designation", label: "තනතුර" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "email", label: "Email" },
      { name: "photo", label: "ඡායාරූප URL", type: "url" }
    ]
  },
  downloads: {
    title: "පොදු බාගත කිරීම්",
    fields: [
      { name: "name", label: "ලේඛනයේ නම", required: true },
      { name: "type", label: "ලේඛන වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "url", label: "ලේඛන URL", type: "url" }
    ]
  },
  gallery: {
    title: "පොදු ඡායාරූප ගැලරිය",
    fields: [
      { name: "caption", label: "ඡායාරූප විස්තරය", required: true },
      { name: "image", label: "ඡායාරූප URL", type: "url" }
    ]
  }
};

function initializeMemory(key) {
  if (!savedData[key]) savedData[key] = [];
  if (!categoryData[key]) categoryData[key] = [];
  if (!subjectContentData[key]) subjectContentData[key] = [];
}

[...subjectKeys, ...Object.keys(publicCollections)].forEach(initializeMemory);

/* =========================================
   HELPERS
========================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function isSuperAdmin() {
  return currentRole === "superadmin";
}

function showMessage(message, error = false) {
  const el = document.getElementById("admin-message");
  if (!el) return;

  el.textContent = message;
  el.style.color = error ? "#b42318" : "#137547";
}

function subjectTitle(key) {
  return subjectNames[key] || key;
}

function contentCollection() {
  return collection(db, "subjectContent");
}

function getCurrentSubjectContent(key, type) {
  return (subjectContentData[key] || []).filter(item =>
    item.subjectKey === key && item.contentType === type
  );
}

/* =========================================
   DASHBOARD DESIGN
========================================= */

function addDashboardStyles() {
  if (document.getElementById("new-admin-styles")) return;

  const style = document.createElement("style");
  style.id = "new-admin-styles";

  style.textContent = `
    .admin-layout {
      display:grid;
      grid-template-columns:250px minmax(0,1fr);
      gap:20px;
      max-width:1450px;
      margin:25px auto;
      padding:0 15px;
    }

    .admin-sidebar {
      background:#123d2b;
      color:white;
      padding:18px;
      border-radius:13px;
      height:max-content;
      position:sticky;
      top:15px;
    }

    .admin-sidebar h3 {
      font-size:16px;
      margin:12px 0;
    }

    .admin-nav-button {
      display:block;
      width:100%;
      text-align:left;
      padding:11px;
      margin:5px 0;
      border:0;
      border-radius:8px;
      background:transparent;
      color:white;
      cursor:pointer;
    }

    .admin-nav-button:hover,
    .admin-nav-button.active {
      background:#247b4d;
    }

    .admin-content {
      min-width:0;
      background:white;
      border-radius:13px;
      padding:22px;
      box-shadow:0 3px 18px #0000000d;
    }

    .admin-panel-title {
      color:#145c36;
      font-size:23px;
      margin:0 0 8px;
    }

    .admin-help {
      color:#647067;
      font-size:13px;
      margin-bottom:18px;
    }

    .subject-tabs {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      margin:18px 0;
      padding-bottom:14px;
      border-bottom:1px solid #dce6de;
    }

    .subject-tab {
      border:1px solid #b8d8c4;
      background:#edf7f0;
      color:#145c36;
      padding:10px 13px;
      border-radius:8px;
      cursor:pointer;
      font-size:13px;
    }

    .subject-tab.active {
      background:#176b40;
      color:white;
    }

    .admin-form-card {
      background:#f7faf7;
      border:1px solid #e1e9e2;
      border-radius:12px;
      padding:17px;
      margin:15px 0;
    }

    .admin-form-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:13px;
    }

    .admin-field {
      display:flex;
      flex-direction:column;
      gap:6px;
      min-width:0;
    }

    .admin-field.full {
      grid-column:1/-1;
    }

    .admin-field label {
      font-size:13px;
      font-weight:600;
      color:#34483a;
    }

    .admin-field input,
    .admin-field textarea,
    .admin-field select {
      box-sizing:border-box;
      width:100%;
      padding:11px;
      border:1px solid #cbd5ce;
      border-radius:8px;
      background:white;
      font-size:14px;
    }

    .admin-field textarea {
      min-height:95px;
      resize:vertical;
    }

    .admin-actions,
    .admin-item-actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      margin-top:14px;
    }

    .admin-btn {
      border:0;
      border-radius:8px;
      padding:10px 15px;
      cursor:pointer;
      background:#176b40;
      color:white;
      font-size:13px;
    }

    .admin-btn.secondary { background:#65756a; }
    .admin-btn.danger { background:#b42318; }
    .admin-btn.light { background:#e8f2eb;color:#175b36; }

    .admin-item {
      border:1px solid #e1e8e2;
      border-radius:10px;
      padding:14px;
      margin:10px 0;
      background:white;
    }

    .admin-item h3 {
      color:#174e31;
      font-size:17px;
      margin:0 0 7px;
    }

    .admin-item p {
      color:#59665d;
      font-size:13px;
      overflow-wrap:anywhere;
      white-space:pre-wrap;
    }

    .admin-item img {
      max-width:220px;
      max-height:160px;
      object-fit:contain;
      border-radius:8px;
      margin-top:8px;
    }

    .admin-empty {
      padding:18px;
      color:#68766d;
      background:#f7faf7;
      border-radius:9px;
    }

    .admin-category-row {
      display:flex;
      flex-wrap:wrap;
      align-items:center;
      gap:8px;
      margin:12px 0;
    }

    @media(max-width:800px) {
      .admin-layout { grid-template-columns:1fr; }
      .admin-sidebar { position:static; }
      .admin-form-grid { grid-template-columns:1fr; }
      .admin-content { padding:14px; }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================
   CUSTOM SUBJECTS
========================================= */

async function loadCustomSubjects() {
  const snapshot = await getDocs(collection(db, "customSubjects"));

  snapshot.forEach(item => {
    const data = item.data();

    if (!data.name) return;

    subjectNames[item.id] = data.name;
    initializeMemory(item.id);
  });

  subjectKeys = Object.keys(subjectNames);
}

async function addCustomSubject() {
  if (!isSuperAdmin()) return;

  const name = prompt("අලුත් විෂයයේ නම ඇතුළත් කරන්න:");
  if (!name || !name.trim()) return;

  const cleanName = name.trim();

  const duplicate = Object.values(subjectNames).some(value =>
    value.toLowerCase() === cleanName.toLowerCase()
  );

  if (duplicate) {
    showMessage("මෙම විෂයය දැනටමත් තිබෙනවා.", true);
    return;
  }

  const key = `custom_${Date.now()}`;

  try {
    await setDoc(doc(db, "customSubjects", key), {
      name: cleanName,
      key,
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });

    subjectNames[key] = cleanName;
    initializeMemory(key);
    subjectKeys = Object.keys(subjectNames);

    await loadAllData();
    openSection(key);

    showMessage("නව විෂයය එකතු කළා.");
  } catch (error) {
    console.error(error);
    showMessage("විෂයය එකතු කළ නොහැකි වුණා.", true);
  }
}

/* =========================================
   MAIN DASHBOARD
========================================= */

function buildDashboard() {
  addDashboardStyles();

  const main = document.querySelector(".admin-main");

  if (!main) {
    alert("admin.html තුළ .admin-main කොටස හමු වුණේ නැහැ.");
    return;
  }

  main.innerHTML = `
    <section class="admin-welcome">
      <h2>පරිපාලන පුවරුව</h2>
      <p>අදාළ විෂය තෝරා එහි තොරතුරු කළමනාකරණය කරන්න.</p>
    </section>

    <section id="admin-message" role="status"></section>

    <div class="admin-layout">
      <aside class="admin-sidebar">
        <h3>📂 විෂයයන්</h3>
        <div id="subject-navigation"></div>

        ${isSuperAdmin() ? `
          <button class="admin-nav-button" id="add-custom-subject">
            ＋ අලුත් විෂයයක්
          </button>
        ` : ""}

        <h3>🌐 පොදු වෙබ් අඩවිය</h3>
        <div id="public-navigation"></div>

        <h3>⚙️ පරිපාලනය</h3>
        <button class="admin-nav-button" data-section="settings">
          වෙබ් අඩවි සැකසුම්
        </button>
      </aside>

      <section class="admin-content" id="admin-work-area">
        <h2 class="admin-panel-title">දත්ත කළමනාකරණය</h2>
        <p class="admin-help">වම් පසින් විෂයයක් තෝරන්න.</p>
      </section>
    </div>

    <p style="text-align:center;margin:20px">
      <a href="index.html">← මහජන වෙබ් අඩවියට යන්න</a>
    </p>
  `;

  document.getElementById("subject-navigation").innerHTML =
    subjectKeys.map(key => `
      <button class="admin-nav-button" data-section="${escapeHTML(key)}">
        ${escapeHTML(subjectNames[key])}
      </button>
    `).join("");

  document.getElementById("public-navigation").innerHTML =
    Object.entries(publicCollections).map(([key, value]) => `
      <button class="admin-nav-button" data-section="${key}">
        ${escapeHTML(value.title)}
      </button>
    `).join("");

  document.querySelectorAll("[data-section]").forEach(button => {
    button.addEventListener("click", () => {
      openSection(button.dataset.section);
    });
  });

  const addButton = document.getElementById("add-custom-subject");

  if (addButton) {
    addButton.addEventListener("click", addCustomSubject);
  }
}

/* =========================================
   FIRESTORE DATA LOADING
========================================= */

async function loadCollection(key) {
  initializeMemory(key);

  const snapshot = await getDocs(collection(db, key));

  savedData[key] = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function loadSubjectContent(key) {
  initializeMemory(key);

  const q = query(
    contentCollection(),
    where("subjectKey", "==", key)
  );

  const snapshot = await getDocs(q);

  subjectContentData[key] = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function loadCategories() {
  const snapshot = await getDocs(collection(db, "subjectCategories"));

  Object.keys(categoryData).forEach(key => {
    categoryData[key] = [];
  });

  snapshot.forEach(item => {
    const data = item.data();

    if (!data.subjectKey) return;

    if (!categoryData[data.subjectKey]) {
      categoryData[data.subjectKey] = [];
    }

    categoryData[data.subjectKey].push({
      id: item.id,
      ...data
    });
  });
}

async function loadAllData() {
  try {
    await loadCustomSubjects();

    for (const key of subjectKeys) {
      await loadCollection(key);
      await loadSubjectContent(key);
    }

    for (const key of Object.keys(publicCollections)) {
      await loadCollection(key);
    }

    await loadCategories();

    buildDashboard();

    showMessage("දත්ත ලබාගැනීම සාර්ථකයි.");

    openSection(
      subjectNames[activeSection] ? activeSection : "projects"
    );
  } catch (error) {
    console.error("Load error:", error);
    showMessage(
      "දත්ත ලබාගැනීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

/* =========================================
   NAVIGATION
========================================= */

function openSection(key) {
  if (
    !subjectNames[key] &&
    !publicCollections[key] &&
    key !== "settings"
  ) return;

  activeSection = key;
  activeCategory = "all";

  document.querySelectorAll(".admin-nav-button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.section === key
    );
  });

  if (key === "settings") {
    renderSettings();
  } else if (subjectNames[key]) {
    activeContentType = "data";
    renderSubjectPage(key);
  } else {
    renderPublicPage(key);
  }
}

/* =========================================
   SUBJECT TABS
========================================= */

function renderSubjectPage(key) {
  const area = document.getElementById("admin-work-area");
  if (!area) return;

  const tabs = Object.entries(contentTypes).map(([type, config]) => `
    <button
      class="subject-tab ${activeContentType === type ? "active" : ""}"
      data-content-type="${type}">
      ${config.title}
    </button>
  `).join("");

  area.innerHTML = `
    <h2 class="admin-panel-title">${escapeHTML(subjectNames[key])}</h2>

    <p class="admin-help">
      මෙම විෂයට අදාළ දත්ත, පුවත්, නිවේදන, ඡායාරූප සහ ලේඛන වෙන වෙනම කළමනාකරණය කරන්න.
    </p>

    <div class="subject-tabs">${tabs}</div>

    <div id="subject-content-area"></div>
  `;

  area.querySelectorAll("[data-content-type]").forEach(button => {
    button.addEventListener("click", () => {
      activeContentType = button.dataset.contentType;
      renderSubjectPage(key);
    });
  });

  if (activeContentType === "data") {
    renderSubjectData(key);
  } else {
    renderSubjectContentForm(key, activeContentType);
  }
}

/* =========================================
   SUBJECT DATA / EXCEL
========================================= */

function renderSubjectData(key) {
  const area = document.getElementById("subject-content-area");
  if (!area) return;

  const categories = categoryData[key] || [];

  area.innerHTML = `
    <div class="admin-form-card">
      <h3 id="subject-form-heading">නව තොරතුරක් ඇතුළත් කරන්න</h3>

      <form id="subject-form">
        <input type="hidden" name="editId">

        <div class="admin-form-grid">
          <div class="admin-field full">
            <label>මාතෘකාව / නම *</label>
            <input name="title" required maxlength="250">
          </div>

          <div class="admin-field full">
            <label>උපකාණ්ඩය</label>
            <select name="subcategoryId">
              <option value="">උපකාණ්ඩයක් තෝරන්න</option>
              ${categories.map(cat => `
                <option value="${escapeHTML(cat.id)}">
                  ${escapeHTML(cat.name)}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="admin-field full">
            <label>විස්තරය</label>
            <textarea name="description"></textarea>
          </div>

          ${optionalFields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>${escapeHTML(field.label)}</label>
              ${field.type === "textarea"
                ? `<textarea name="${field.name}"></textarea>`
                : `<input type="${field.type || "text"}" name="${field.name}">`
              }
            </div>
          `).join("")}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">දත්ත සුරකින්න</button>
          <button class="admin-btn secondary" type="reset">හිස් කරන්න</button>
        </div>
      </form>
    </div>

    <div class="admin-category-row">
      <label>උපකාණ්ඩය:</label>
      <select id="category-filter">
        <option value="all">සියල්ල</option>
        ${categories.map(cat => `
          <option value="${escapeHTML(cat.id)}">${escapeHTML(cat.name)}</option>
        `).join("")}
      </select>
      <button class="admin-btn light" id="add-category">＋ උපකාණ්ඩයක්</button>
    </div>

    <div id="subject-items"></div>
    <div id="universal-excel-dashboard"></div>
  `;

  document.getElementById("subject-form").addEventListener("submit", event => {
    saveSubject(event, key);
  });

  document.getElementById("category-filter").addEventListener("change", event => {
    activeCategory = event.target.value;
    renderSubjectItems(key);
  });

  document.getElementById("add-category").addEventListener("click", () => {
    addCategory(key);
  });

  renderSubjectItems(key);

  initSubjectExcelDashboard({
    db,
    user: currentUser,
    subjectKey: key,
    subjectTitle: subjectNames[key]
  }).catch(error => {
    console.error(error);
    showMessage("Excel Dashboard එක විවෘත කිරීමට නොහැකි වුණා.", true);
  });
}

async function saveSubject(event, key) {
  event.preventDefault();

  const form = event.currentTarget;
  const fd = new FormData(form);
  const editId = String(fd.get("editId") || "");
  const title = String(fd.get("title") || "").trim();

  if (!title) {
    showMessage("මාතෘකාව ඇතුළත් කරන්න.", true);
    return;
  }

  const subcategoryId = String(fd.get("subcategoryId") || "");
  const category = (categoryData[key] || []).find(
    item => item.id === subcategoryId
  );

  const data = {
    title,
    description: String(fd.get("description") || "").trim(),
    subcategoryId,
    subcategoryName: category?.name || ""
  };

  optionalFields.forEach(field => {
    data[field.name] = String(fd.get(field.name) || "").trim();
  });

  try {
    if (editId) {
      await updateDoc(doc(db, key, editId), {
        ...data,
        updatedAt: serverTimestamp()
      });
    } else {
      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp(),
        createdBy: currentUser.uid
      });
    }

    await loadCollection(key);
    form.reset();

    document.getElementById("subject-form-heading").textContent =
      "නව තොරතුරක් ඇතුළත් කරන්න";

    renderSubjectItems(key);
    showMessage("දත්ත සාර්ථකව සුරැකුවා.");
  } catch (error) {
    console.error(error);
    showMessage("දත්ත සුරැකීමට නොහැකි වුණා.", true);
  }
}

function renderSubjectItems(key) {
  const container = document.getElementById("subject-items");
  if (!container) return;

  const items = (savedData[key] || []).filter(item =>
    activeCategory === "all" ||
    item.subcategoryId === activeCategory
  );

  if (!items.length) {
    container.innerHTML = `<div class="admin-empty">දත්ත ඇතුළත් කර නැත.</div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <article class="admin-item">
      <h3>${escapeHTML(item.title || item.name || "නමක් නැත")}</h3>
      <p>${escapeHTML(item.description || "")}</p>
      ${item.date ? `<p>දිනය: ${escapeHTML(item.date)}</p>` : ""}
      ${item.officer ? `<p>නිලධාරියා: ${escapeHTML(item.officer)}</p>` : ""}
      ${item.phone ? `<p>දුරකථනය: ${escapeHTML(item.phone)}</p>` : ""}
      ${item.address ? `<p>ලිපිනය: ${escapeHTML(item.address)}</p>` : ""}
      ${item.subcategoryName ? `<p>උපකාණ්ඩය: ${escapeHTML(item.subcategoryName)}</p>` : ""}

      <div class="admin-item-actions">
        <button class="admin-btn light"
          data-edit-data="${escapeHTML(item.id)}">සංස්කරණය</button>
        <button class="admin-btn danger"
          data-delete-data="${escapeHTML(item.id)}">මකන්න</button>
      </div>
    </article>
  `).join("");

  container.querySelectorAll("[data-edit-data]").forEach(button => {
    button.addEventListener("click", () => {
      editSubject(key, button.dataset.editData);
    });
  });

  container.querySelectorAll("[data-delete-data]").forEach(button => {
    button.addEventListener("click", () => {
      deleteSubject(key, button.dataset.deleteData);
    });
  });
}

function editSubject(key, id) {
  const item = (savedData[key] || []).find(row => row.id === id);
  const form = document.getElementById("subject-form");

  if (!item || !form) return;

  form.elements.editId.value = id;
  form.elements.title.value = item.title || "";
  form.elements.subcategoryId.value = item.subcategoryId || "";
  form.elements.description.value = item.description || "";

  optionalFields.forEach(field => {
    form.elements[field.name].value = item[field.name] || "";
  });

  document.getElementById("subject-form-heading").textContent =
    "තොරතුරු සංස්කරණය කරන්න";

  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteSubject(key, id) {
  if (!confirm("මෙම දත්ත මකා දැමීමට විශ්වාසද?")) return;

  try {
    await deleteDoc(doc(db, key, id));
    await loadCollection(key);
    renderSubjectItems(key);
    showMessage("දත්ත මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage("දත්ත මකා දැමීමට අවසර නැත. Firestore Rules පරීක්ෂා කරන්න.", true);
  }
}

/* =========================================
   SUBJECT NEWS / ANNOUNCEMENTS / GALLERY / DOCUMENTS
========================================= */

function renderSubjectContentForm(key, type) {
  const area = document.getElementById("subject-content-area");
  if (!area) return;

  const labels = {
    news: "පුවත්",
    announcements: "නිවේදන",
    gallery: "ඡායාරූප",
    documents: "ලේඛන"
  };

  if (!labels[type]) return;

  const isGallery = type === "gallery";
  const isDocument = type === "documents";

  area.innerHTML = `
    <div class="admin-form-card">
      <h3 id="content-form-heading">නව ${labels[type]} එකතු කරන්න</h3>

      <form id="subject-content-form">
        <input type="hidden" name="editId">

        <div class="admin-form-grid">
          <div class="admin-field full">
            <label>${isGallery ? "ඡායාරූප විස්තරය" : isDocument ? "ලේඛනයේ නම" : "මාතෘකාව"} *</label>
            <input name="title" required maxlength="250">
          </div>

          <div class="admin-field">
            <label>දිනය</label>
            <input type="date" name="date">
          </div>

          ${isGallery ? `
            <div class="admin-field full">
              <label>ඡායාරූප URL</label>
              <input type="url" name="imageUrl" placeholder="https://...">
            </div>
          ` : ""}

          ${isDocument ? `
            <div class="admin-field full">
              <label>ලේඛන URL</label>
              <input type="url" name="fileUrl" placeholder="https://...">
            </div>
            <div class="admin-field">
              <label>ලේඛන වර්ගය</label>
              <input name="fileType" placeholder="PDF / Word">
            </div>
          ` : ""}

          ${!isGallery && !isDocument ? `
            <div class="admin-field full">
              <label>කෙටි විස්තරය</label>
              <textarea name="excerpt"></textarea>
            </div>
            <div class="admin-field full">
              <label>සම්පූර්ණ විස්තරය</label>
              <textarea name="content"></textarea>
            </div>
          ` : `
            <div class="admin-field full">
              <label>විස්තරය</label>
              <textarea name="content"></textarea>
            </div>
          `}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">සුරකින්න</button>
          <button class="admin-btn secondary" type="reset">හිස් කරන්න</button>
        </div>
      </form>
    </div>

    <h3>${labels[type]} ලැයිස්තුව</h3>
    <div id="subject-content-items"></div>
  `;

  const form = document.getElementById("subject-content-form");

  form.addEventListener("submit", event => {
    saveSubjectContent(event, key, type);
  });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      form.elements.editId.value = "";
      document.getElementById("content-form-heading").textContent =
        `නව ${labels[type]} එකතු කරන්න`;
    }, 0);
  });

  renderSubjectContentItems(key, type);
}

async function saveSubjectContent(event, key, type) {
  event.preventDefault();

  const form = event.currentTarget;
  const fd = new FormData(form);
  const editId = String(fd.get("editId") || "");
  const title = String(fd.get("title") || "").trim();

  if (!title) {
    showMessage("මාතෘකාව ඇතුළත් කරන්න.", true);
    return;
  }

  const data = {
    subjectKey: key,
    subjectName: subjectNames[key],
    contentType: type,
    title,
    date: String(fd.get("date") || ""),
    imageUrl: String(fd.get("imageUrl") || "").trim(),
    fileUrl: String(fd.get("fileUrl") || "").trim(),
    fileType: String(fd.get("fileType") || "").trim(),
    excerpt: String(fd.get("excerpt") || "").trim(),
    content: String(fd.get("content") || "").trim(),
    updatedAt: serverTimestamp()
  };

  try {
    if (editId) {
      await updateDoc(doc(db, "subjectContent", editId), data);
    } else {
      await addDoc(contentCollection(), {
        ...data,
        createdAt: serverTimestamp(),
        createdBy: currentUser.uid,
        createdByEmail: currentUser.email || ""
      });
    }

    await loadSubjectContent(key);
    renderSubjectContentForm(key, type);

    showMessage(`${subjectTitle(key)} - ${type} සාර්ථකව සුරැකුවා.`);
  } catch (error) {
    console.error("Subject content save error:", error);
    showMessage(
      "සුරැකීමට නොහැකි වුණා. Firestore Rules හි subjectContent අවසර පරීක්ෂා කරන්න.",
      true
    );
  }
}

function renderSubjectContentItems(key, type) {
  const container = document.getElementById("subject-content-items");
  if (!container) return;

  const items = getCurrentSubjectContent(key, type);

  if (!items.length) {
    container.innerHTML = `<div class="admin-empty">තවම අන්තර්ගතයක් එකතු කර නැත.</div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <article class="admin-item">
      <h3>${escapeHTML(item.title || "")}</h3>

      ${item.date ? `<p>දිනය: ${escapeHTML(item.date)}</p>` : ""}
      ${item.excerpt ? `<p>${escapeHTML(item.excerpt)}</p>` : ""}
      ${item.content ? `<p>${escapeHTML(item.content)}</p>` : ""}
      ${item.fileType ? `<p>ලේඛන වර්ගය: ${escapeHTML(item.fileType)}</p>` : ""}

      ${item.imageUrl ? `
        <p><a href="${escapeHTML(item.imageUrl)}" target="_blank" rel="noopener">
          ඡායාරූපය බලන්න
        </a></p>
        <img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.title)}">
      ` : ""}

      ${item.fileUrl ? `
        <p><a href="${escapeHTML(item.fileUrl)}" target="_blank" rel="noopener">
          ලේඛනය විවෘත කරන්න
        </a></p>
      ` : ""}

      <div class="admin-item-actions">
        <button class="admin-btn light"
          data-edit-content="${escapeHTML(item.id)}">සංස්කරණය</button>
        <button class="admin-btn danger"
          data-delete-content="${escapeHTML(item.id)}">මකන්න</button>
      </div>
    </article>
  `).join("");

  container.querySelectorAll("[data-edit-content]").forEach(button => {
    button.addEventListener("click", () => {
      editSubjectContent(key, type, button.dataset.editContent);
    });
  });

  container.querySelectorAll("[data-delete-content]").forEach(button => {
    button.addEventListener("click", () => {
      deleteSubjectContent(key, type, button.dataset.deleteContent);
    });
  });
}

function editSubjectContent(key, type, id) {
  const item = getCurrentSubjectContent(key, type).find(row => row.id === id);
  const form = document.getElementById("subject-content-form");

  if (!item || !form) return;

  form.elements.editId.value = id;

  [
    "title",
    "date",
    "imageUrl",
    "fileUrl",
    "fileType",
    "excerpt",
    "content"
  ].forEach(name => {
    if (form.elements[name]) {
      form.elements[name].value = item[name] || "";
    }
  });

  document.getElementById("content-form-heading").textContent =
    "අන්තර්ගතය සංස්කරණය කරන්න";

  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteSubjectContent(key, type, id) {
  if (!confirm("මෙම අන්තර්ගතය මකා දැමීමට විශ්වාසද?")) return;

  try {
    await deleteDoc(doc(db, "subjectContent", id));
    await loadSubjectContent(key);
    renderSubjectContentItems(key, type);
    showMessage("අන්තර්ගතය මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage(
      "මකා දැමීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

/* =========================================
   SUBJECT CATEGORIES
========================================= */

async function addCategory(key) {
  const name = prompt("නව උපකාණ්ඩයේ නම:");
  if (!name || !name.trim()) return;

  try {
    await addDoc(collection(db, "subjectCategories"), {
      subjectKey: key,
      name: name.trim(),
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });

    await loadCategories();
    renderSubjectPage(key);

    showMessage("උපකාණ්ඩය එකතු කළා.");
  } catch (error) {
    console.error(error);
    showMessage("උපකාණ්ඩය එකතු කළ නොහැකි වුණා.", true);
  }
}

/* =========================================
   GLOBAL PUBLIC CONTENT
========================================= */

function renderPublicPage(key) {
  const config = publicCollections[key];
  const area = document.getElementById("admin-work-area");

  if (!config || !area) return;

  area.innerHTML = `
    <h2 class="admin-panel-title">${escapeHTML(config.title)}</h2>
    <p class="admin-help">මෙම තොරතුරු වෙබ් අඩවියේ පොදු කොටසට සම්බන්ධ වේ.</p>

    <div class="admin-form-card">
      <form id="public-form">
        <input type="hidden" name="editId">

        <div class="admin-form-grid">
          ${config.fields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>${escapeHTML(field.label)}${field.required ? " *" : ""}</label>
              ${field.type === "textarea"
                ? `<textarea name="${field.name}" ${field.required ? "required" : ""}></textarea>`
                : `<input type="${field.type || "text"}" name="${field.name}" ${field.required ? "required" : ""}>`
              }
            </div>
          `).join("")}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">සුරකින්න</button>
          <button class="admin-btn secondary" type="reset">හිස් කරන්න</button>
        </div>
      </form>
    </div>

    <div id="public-items"></div>
  `;

  const form = document.getElementById("public-form");

  form.addEventListener("submit", event => {
    savePublicItem(event, key);
  });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      form.elements.editId.value = "";
    }, 0);
  });

  renderPublicItems(key);
}

async function savePublicItem(event, key) {
  event.preventDefault();

  const form = event.currentTarget;
  const fd = new FormData(form);
  const editId = String(fd.get("editId") || "");
  const data = {};

  publicCollections[key].fields.forEach(field => {
    data[field.name] = String(fd.get(field.name) || "").trim();
  });

  if (key === "staff") data.position = data.designation || "";
  if (key === "downloads") data.title = data.name || "";

  if (key === "gallery") {
    data.title = data.caption || "";
    data.imageUrl = data.image || "";
  }

  try {
    if (editId) {
      await updateDoc(doc(db, key, editId), {
        ...data,
        updatedAt: serverTimestamp()
      });
    } else {
      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp(),
        createdBy: currentUser.uid
      });
    }

    form.reset();
    await loadCollection(key);
    renderPublicItems(key);

    showMessage("පොදු තොරතුරු සුරැකුවා.");
  } catch (error) {
    console.error(error);
    showMessage("සුරැකීමට නොහැකි වුණා.", true);
  }
}

function renderPublicItems(key) {
  const container = document.getElementById("public-items");
  if (!container) return;

  const items = savedData[key] || [];

  if (!items.length) {
    container.innerHTML = `<div class="admin-empty">දත්ත නැත.</div>`;
    return;
  }

  container.innerHTML = items.map(item => `
    <article class="admin-item">
      <h3>${escapeHTML(item.title || item.name || item.caption || "")}</h3>
      <p>${escapeHTML(item.excerpt || item.content || item.designation || "")}</p>

      <div class="admin-item-actions">
        <button class="admin-btn light"
          data-edit-public="${escapeHTML(item.id)}">සංස්කරණය</button>
        <button class="admin-btn danger"
          data-delete-public="${escapeHTML(item.id)}">මකන්න</button>
      </div>
    </article>
  `).join("");

  container.querySelectorAll("[data-edit-public]").forEach(button => {
    button.addEventListener("click", () => {
      editPublicItem(key, button.dataset.editPublic);
    });
  });

  container.querySelectorAll("[data-delete-public]").forEach(button => {
    button.addEventListener("click", () => {
      deletePublicItem(key, button.dataset.deletePublic);
    });
  });
}

function editPublicItem(key, id) {
  const item = (savedData[key] || []).find(row => row.id === id);
  const form = document.getElementById("public-form");

  if (!item || !form) return;

  form.elements.editId.value = id;

  publicCollections[key].fields.forEach(field => {
    let value = item[field.name] || "";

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

  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deletePublicItem(key, id) {
  if (!confirm("මෙම තොරතුර මකා දැමීමට විශ්වාසද?")) return;

  try {
    await deleteDoc(doc(db, key, id));
    await loadCollection(key);
    renderPublicItems(key);
    showMessage("තොරතුර මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage("මකා දැමීමට නොහැකි වුණා.", true);
  }
}

/* =========================================
   WEBSITE SETTINGS
========================================= */

const settingFields = [
  { name: "siteTitle", label: "වෙබ් අඩවියේ නම" },
  { name: "homeTitle", label: "මුල් පිටුවේ මාතෘකාව" },
  { name: "homeDescription", label: "මුල් පිටුවේ විස්තරය", type: "textarea" },
  { name: "phone", label: "දුරකථන අංකය" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "ලිපිනය" },
  { name: "vision", label: "දැක්ම", type: "textarea" },
  { name: "mission", label: "මෙහෙවර", type: "textarea" },
  { name: "facebook", label: "Facebook ලින්ක්", type: "url" },
  { name: "youtube", label: "YouTube ලින්ක්", type: "url" },
  { name: "mapUrl", label: "Google Map ලින්ක්", type: "url" },
  { name: "slider1", label: "Slider රූප 1 URL", type: "url" },
  { name: "slider2", label: "Slider රූප 2 URL", type: "url" },
  { name: "slider3", label: "Slider රූප 3 URL", type: "url" }
];

async function renderSettings() {
  const area = document.getElementById("admin-work-area");
  if (!area) return;

  if (!isSuperAdmin()) {
    area.innerHTML = `
      <h2 class="admin-panel-title">වෙබ් අඩවි සැකසුම්</h2>
      <div class="admin-empty">මෙම සැකසුම් වෙනස් කළ හැක්කේ Main Adminට පමණයි.</div>
    `;
    return;
  }

  area.innerHTML = `
    <h2 class="admin-panel-title">වෙබ් අඩවි සැකසුම්</h2>

    <div class="admin-form-card">
      <form id="settings-form">
        <div class="admin-form-grid">
          ${settingFields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>${escapeHTML(field.label)}</label>
              ${field.type === "textarea"
                ? `<textarea name="${field.name}"></textarea>`
                : `<input type="${field.type || "text"}" name="${field.name}">`
              }
            </div>
          `).join("")}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">සැකසුම් සුරකින්න</button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById("settings-form");

  try {
    const snapshot = await getDoc(doc(db, "siteSettings", "main"));

    if (snapshot.exists()) {
      const data = snapshot.data();

      settingFields.forEach(field => {
        form.elements[field.name].value = data[field.name] || "";
      });
    }
  } catch (error) {
    console.error(error);
    showMessage("සැකසුම් ලබාගැනීමට නොහැකි වුණා.", true);
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const data = {};

    settingFields.forEach(field => {
      data[field.name] = form.elements[field.name].value.trim();
    });

    try {
      await setDoc(doc(db, "siteSettings", "main"), {
        ...data,
        updatedAt: serverTimestamp()
      }, { merge: true });

      showMessage("සැකසුම් සුරැකුවා.");
    } catch (error) {
      console.error(error);
      showMessage("සැකසුම් සුරැකීමට නොහැකි වුණා.", true);
    }
  });
}

/* =========================================
   LOGOUT
========================================= */

function setupLogout() {
  const logoutButton = document.getElementById("logout-button");

  if (!logoutButton) return;

  logoutButton.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.replace("login.html");
    } catch (error) {
      console.error(error);
      showMessage("Logout කිරීමට නොහැකි වුණා.", true);
    }
  });
}

/* =========================================
   AUTHENTICATION
========================================= */

setupLogout();

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  const email = user.email?.toLowerCase() || "";

  if (user.uid === ADMIN_UID && email === ADMIN_EMAIL) {
    currentRole = "superadmin";
  } else if (
    user.uid === OFFICER_UID &&
    email === OFFICER_EMAIL
  ) {
    currentRole = "officer";
  } else {
    alert("මෙම Google Account එකට පරිපාලන අවසර නැත.");

    try {
      await signOut(auth);
    } catch (error) {
      console.error(error);
    }

    window.location.replace("login.html");
    return;
  }

  currentUser = user;

  buildDashboard();

  showMessage(
    isSuperAdmin()
      ? "Main Admin ලෙස පිවිසී ඇත."
      : "නිලධාරී ගිණුමෙන් පිවිසී ඇත."
  );

  await loadAllData();
});
