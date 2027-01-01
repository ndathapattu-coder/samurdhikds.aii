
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
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/* =========================================
   SAMURDHI KAMBURUPITIYA ADMIN
========================================= */

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

let currentRole = "";
let currentUser = null;
let activeSection = "projects";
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

const publicCollections = {
  news: {
    title: "පුවත්",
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
    fields: [
      { name: "name", label: "නම", required: true },
      { name: "designation", label: "තනතුර" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "email", label: "Email" },
      { name: "photo", label: "ඡායාරූප URL", type: "url" }
    ]
  },
  downloads: {
    title: "බාගත කිරීම්",
    fields: [
      { name: "name", label: "ලේඛනයේ නම", required: true },
      { name: "type", label: "ලේඛන වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "url", label: "බාගත කිරීමේ URL", type: "url" }
    ]
  },
  gallery: {
    title: "ඡායාරූප ගැලරිය",
    fields: [
      { name: "caption", label: "ඡායාරූප විස්තරය", required: true },
      { name: "image", label: "ඡායාරූප URL", type: "url" }
    ]
  }
};

const optionalFields = [
  { name: "recordId", label: "හැඳුනුම් අංකය / යොමු අංකය" },
  { name: "date", label: "දිනය", type: "date" },
  { name: "officer", label: "අදාළ නිලධාරියා" },
  { name: "phone", label: "දුරකථන අංකය", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "ලිපිනය" },
  { name: "imageUrl", label: "රූපයේ URL", type: "url" },
  { name: "attachmentUrl", label: "ගොනුව / ඇමුණුමේ URL", type: "url" },
  { name: "attachmentName", label: "ඇමුණුමේ නම" },
  { name: "linkUrl", label: "වෙබ් ලින්ක් එක", type: "url" },
  { name: "notes", label: "වෙනත් සටහන්", type: "textarea" }
];

const savedData = {};
const categoryData = {};

function initializeSubjectMemory(key) {
  if (!savedData[key]) savedData[key] = [];
  if (!categoryData[key]) categoryData[key] = [];
}

[...subjectKeys, ...Object.keys(publicCollections)].forEach(
  initializeSubjectMemory
);

/* =========================================
   COMMON HELPERS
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

function showMessage(message, isError = false) {
  const el = document.getElementById("admin-message");
  if (!el) return;

  el.textContent = message;
  el.style.color = isError ? "#b42318" : "#137547";
}

function isSuperAdmin() {
  return currentRole === "superadmin";
}

function subjectTitle(key) {
  return subjectNames[key] || publicCollections[key]?.title || key;
}

/* =========================================
   SINHALA VOICE TYPING
========================================= */

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let activeRecognition = null;
let activeMicButton = null;

function stopVoiceTyping() {
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch (error) {
      console.log("Voice stop:", error);
    }
  }
}

function startVoiceTyping(field, button) {
  if (!SpeechRecognition) {
    showMessage(
      "මෙම Browser එකේ Voice Typing පහසුකම නැහැ. Android Chrome භාවිතා කරන්න.",
      true
    );
    return;
  }

  if (activeRecognition) {
    if (activeMicButton === button) {
      stopVoiceTyping();
      return;
    }
    stopVoiceTyping();
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "si-LK";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  activeRecognition = recognition;
  activeMicButton = button;

  button.classList.add("voice-recording");
  button.textContent = "⏹ නවත්වන්න";
  button.setAttribute("aria-label", "හඬ පටිගත කිරීම නවත්වන්න");

  showMessage("🎙️ දැන් සිංහලෙන් කතා කරන්න...");

  recognition.onresult = event => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";

    if (transcript.trim()) {
      const existing = field.value.trim();

      field.value = existing
        ? existing + " " + transcript.trim()
        : transcript.trim();

      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));

      showMessage("හඬින් ඇතුළත් කළ වචන සාර්ථකයි.");
    }
  };

  recognition.onerror = event => {
    console.error("Voice typing error:", event.error);

    if (
      event.error === "not-allowed" ||
      event.error === "service-not-allowed"
    ) {
      showMessage(
        "Microphone අවසරය ලබා දෙන්න. Browser Settings තුළ Microphone Allow කරන්න.",
        true
      );
    } else if (event.error === "no-speech") {
      showMessage("හඬක් හඳුනාගත්තේ නැහැ. නැවත උත්සාහ කරන්න.", true);
    } else if (event.error === "network") {
      showMessage("Voice Typing සඳහා Internet සම්බන්ධතාවය පරීක්ෂා කරන්න.", true);
    } else {
      showMessage("Voice Typing ක්‍රියාත්මක නොවුණා. නැවත උත්සාහ කරන්න.", true);
    }
  };

  recognition.onend = () => {
    button.classList.remove("voice-recording");
    button.textContent = "🎙️ කතා කරන්න";
    button.setAttribute(
      "aria-label",
      "සිංහලෙන් කතා කර දත්ත ඇතුළත් කරන්න"
    );

    if (activeRecognition === recognition) {
      activeRecognition = null;
      activeMicButton = null;
    }
  };

  try {
    recognition.start();
  } catch (error) {
    console.error(error);

    button.classList.remove("voice-recording");
    button.textContent = "🎙️ කතා කරන්න";

    activeRecognition = null;
    activeMicButton = null;

    showMessage(
      "Microphone ආරම්භ කිරීමට නොහැකි වුණා. නැවත උත්සාහ කරන්න.",
      true
    );
  }
}

function enhanceVoiceInputs(root) {
  if (!root) return;

  const fields = root.querySelectorAll(
    ".admin-field input:not([type]), " +
    ".admin-field input[type='text'], " +
    ".admin-field textarea, " +
    ".admin-category-row input:not([type]), " +
    ".admin-category-row input[type='text']"
  );

  fields.forEach(field => {
    if (field.dataset.voiceEnabled === "true") return;

    if (
      field.type === "email" ||
      field.type === "url" ||
      field.type === "tel" ||
      field.type === "date" ||
      field.type === "number" ||
      field.type === "hidden" ||
      field.type === "password"
    ) return;

    field.dataset.voiceEnabled = "true";

    const wrapper = document.createElement("div");
    wrapper.className = "voice-field-wrap";

    field.parentNode.insertBefore(wrapper, field);
    wrapper.appendChild(field);

    const micButton = document.createElement("button");
    micButton.type = "button";
    micButton.className = "voice-input-button";
    micButton.textContent = "🎙️ කතා කරන්න";
    micButton.title = "සිංහලෙන් කතා කර දත්ත ඇතුළත් කරන්න";

    micButton.addEventListener("click", () => {
      startVoiceTyping(field, micButton);
    });

    wrapper.appendChild(micButton);
  });
}

function setupVoiceTyping(root) {
  if (!root || root.dataset.voiceObserver === "true") return;

  root.dataset.voiceObserver = "true";
  enhanceVoiceInputs(root);

  const observer = new MutationObserver(() => {
    enhanceVoiceInputs(root);
  });

  observer.observe(root, {
    childList: true,
    subtree: true
  });
}

/* =========================================
   DASHBOARD STYLES
========================================= */

function addDashboardStyles() {
  if (!document.getElementById("admin-font-link")) {
    const font = document.createElement("link");
    font.id = "admin-font-link";
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@300;400;500;600;700;800&display=swap";

    document.head.appendChild(font);
  }

  if (document.getElementById("new-admin-styles")) return;

  const style = document.createElement("style");
  style.id = "new-admin-styles";

  style.textContent = `
    body, button, input, textarea, select {
      font-family:"Noto Sans Sinhala",Arial,sans-serif !important;
    }

    .admin-field input:not([type="date"]),
    .admin-field textarea,
    .admin-category-row input {
      font-family:"Iskoola Potha","Noto Sans Sinhala",sans-serif !important;
    }

    .admin-layout {
      display:grid;
      grid-template-columns:250px minmax(0,1fr);
      gap:22px;
      max-width:1400px;
      margin:25px auto;
      padding:0 16px;
    }

    .admin-sidebar {
      background:#123d2b;
      color:white;
      padding:18px;
      border-radius:14px;
      height:max-content;
      position:sticky;
      top:15px;
    }

    .admin-sidebar h3 {
      margin:8px 0 14px;
      font-size:17px;
    }

    .admin-nav-button {
      display:block;
      width:100%;
      text-align:left;
      padding:11px 12px;
      margin:5px 0;
      border:0;
      border-radius:8px;
      background:transparent;
      color:white;
      cursor:pointer;
      font-size:14px;
    }

    .admin-nav-button:hover,
    .admin-nav-button.active {
      background:#247b4d;
    }

    .admin-content {
      min-width:0;
      background:#fff;
      border-radius:14px;
      padding:22px;
      box-shadow:0 3px 18px #0000000d;
    }

    .admin-panel-title {
      margin:0 0 8px;
      color:#145c36;
      font-size:23px;
    }

    .admin-help {
      color:#647067;
      font-size:13px;
      margin-bottom:18px;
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
      width:100%;
      box-sizing:border-box;
      padding:11px;
      border:1px solid #cbd5ce;
      border-radius:8px;
      background:#fff;
      font-size:14px;
    }

    .admin-field textarea {
      min-height:95px;
      resize:vertical;
    }

    .voice-field-wrap {
      display:flex;
      align-items:stretch;
      gap:7px;
      width:100%;
      min-width:0;
    }

    .voice-field-wrap input,
    .voice-field-wrap textarea {
      flex:1;
      min-width:0;
    }

    .voice-input-button {
      flex:0 0 auto;
      align-self:stretch;
      border:1px solid #b8d8c4;
      border-radius:8px;
      padding:8px 10px;
      background:#e8f5ed;
      color:#145c36;
      font-size:12px;
      font-weight:600;
      cursor:pointer;
      white-space:nowrap;
    }

    .voice-input-button:hover {
      background:#d5eddf;
    }

    .voice-input-button.voice-recording {
      background:#b42318;
      color:white;
      border-color:#b42318;
      animation:voicePulse 1.2s infinite;
    }

    @keyframes voicePulse {
      0%,100% { opacity:1; }
      50% { opacity:.65; }
    }

    .admin-form-card,
    .admin-category-card {
      background:#f7faf7;
      border:1px solid #e1e9e2;
      border-radius:12px;
      padding:17px;
      margin:15px 0;
    }

    .admin-extra-title {
      margin:20px 0 12px;
      padding-top:14px;
      border-top:1px solid #dce6de;
      color:#286344;
      font-size:16px;
    }

    .admin-actions {
      display:flex;
      flex-wrap:wrap;
      gap:9px;
      margin-top:16px;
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
      margin:0 0 7px;
      color:#174e31;
      font-size:17px;
    }

    .admin-item p {
      margin:5px 0;
      color:#59665d;
      font-size:13px;
      overflow-wrap:anywhere;
    }

    .admin-item-actions {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
      margin-top:10px;
    }

    .admin-category-row {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
      align-items:center;
      margin:10px 0;
    }

    .admin-category-row select {
      padding:10px;
      border:1px solid #cbd5ce;
      border-radius:8px;
      min-width:180px;
    }

    .admin-empty {
      padding:18px;
      color:#68766d;
      background:#f7faf7;
      border-radius:9px;
    }

    .admin-topline {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:10px;
    }

    .admin-add-subject {
      display:block;
      width:100%;
      padding:11px 12px;
      margin:8px 0 15px;
      border:1px dashed #a9d6b9;
      border-radius:9px;
      background:#e8f5ed;
      color:#fff;
      font-size:13px;
      font-weight:700;
      text-align:left;
      cursor:pointer;
    }

    .admin-add-subject:hover {
      background:#247b4d;
    }

    @media(max-width:600px) {
      .voice-field-wrap { flex-wrap:wrap; }
      .voice-input-button { min-height:42px;width:100%; }
    }

    @media(max-width:800px) {
      .admin-layout { grid-template-columns:1fr; }
      .admin-sidebar { position:static; }
      .admin-form-grid { grid-template-columns:1fr; }
      .admin-content { padding:15px; }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================
   DYNAMIC SUBJECTS
========================================= */

function createSubjectKey(name) {
  const randomPart = Math.random().toString(36).slice(2, 9);
  return `custom_${Date.now()}_${randomPart}`;
}

async function loadCustomSubjects() {
  const snapshot = await getDocs(collection(db, "customSubjects"));

  snapshot.forEach(item => {
    const data = item.data();
    const key = item.id;

    if (!data.name || !key.startsWith("custom_")) return;

    subjectNames[key] = data.name;
    initializeSubjectMemory(key);
  });

  subjectKeys = Object.keys(subjectNames);
}

async function addCustomSubject() {
  if (!isSuperAdmin()) return;

  const name = prompt("අලුත් ප්‍රධාන විෂයයේ නම ඇතුළත් කරන්න:");
  if (name === null) return;

  const cleanName = name.trim();

  if (!cleanName) {
    showMessage("විෂයයේ නම ඇතුළත් කරන්න.", true);
    return;
  }

  const duplicate = Object.values(subjectNames).some(
    existing => existing.trim().toLowerCase() === cleanName.toLowerCase()
  );

  if (duplicate) {
    showMessage("මෙම විෂයය දැනටමත් තිබෙනවා.", true);
    return;
  }

  const key = createSubjectKey(cleanName);

  try {
    await setDoc(doc(db, "customSubjects", key), {
      name: cleanName,
      key,
      createdAt: serverTimestamp(),
      createdBy: currentUser?.uid || ""
    });

    subjectNames[key] = cleanName;
    initializeSubjectMemory(key);
    subjectKeys = Object.keys(subjectNames);

    buildDashboard();
    await loadAllData();

    openSection(key);
    showMessage(`"${cleanName}" විෂයය සාර්ථකව එකතු කළා.`);
  } catch (error) {
    console.error("Add custom subject:", error);
    showMessage(
      "අලුත් විෂයය එකතු කළ නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

/* =========================================
   BUILD DASHBOARD
========================================= */

function buildDashboard() {
  addDashboardStyles();

  const main = document.querySelector(".admin-main");

  if (!main) {
    showMessage("admin.html තුළ .admin-main කොටස හමු වුණේ නැහැ.", true);
    return;
  }

  main.innerHTML = `
    <section class="admin-welcome">
      <h2>පරිපාලන පුවරුවට සාදරයෙන් පිළිගනිමු</h2>
      <p>අදාළ විෂය තෝරා තොරතුරු එකතු කිරීම සහ සංස්කරණය කිරීම සිදු කරන්න.</p>
    </section>

    <section id="admin-message" role="status"
      style="padding:10px 0;font-weight:600">
      දත්ත ලබාගනිමින් පවතී...
    </section>

    <div class="admin-layout">
      <aside class="admin-sidebar">
        <h3>📂 විෂයයන්</h3>
        <div id="subject-navigation"></div>

        ${
          isSuperAdmin()
            ? `<button class="admin-add-subject" id="add-custom-subject">
                ＋ අලුත් ප්‍රධාන විෂයයක් එකතු කරන්න
              </button>`
            : ""
        }

        <h3>🌐 වෙබ් අඩවිය</h3>
        <div id="public-navigation"></div>

        <h3>⚙️ පරිපාලනය</h3>
        <button class="admin-nav-button" data-section="settings">
          වෙබ් අඩවි සැකසුම්
        </button>
      </aside>

      <section class="admin-content" id="admin-work-area">
        <h2 class="admin-panel-title">දත්ත කළමනාකරණය</h2>
        <p class="admin-help">වම් පසින් අවශ්‍ය විෂය තෝරන්න.</p>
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
    Object.entries(publicCollections).map(([key, config]) => `
      <button class="admin-nav-button" data-section="${key}">
        ${escapeHTML(config.title)}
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

  setupVoiceTyping(main);
}

/* =========================================
   LOAD DATA
========================================= */

async function loadCollection(key) {
  initializeSubjectMemory(key);

  const snapshot = await getDocs(collection(db, key));

  savedData[key] = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function loadCategories() {
  const snapshot = await getDocs(collection(db, "subjectCategories"));

  Object.keys(categoryData).forEach(key => {
    categoryData[key] = [];
  });

  subjectKeys.forEach(initializeSubjectMemory);

  snapshot.forEach(item => {
    const data = item.data();

    if (categoryData[data.subjectKey]) {
      categoryData[data.subjectKey].push({
        id: item.id,
        ...data
      });
    }
  });
}

async function loadAllData() {
  try {
    await loadCustomSubjects();

    for (const key of [...subjectKeys, ...Object.keys(publicCollections)]) {
      await loadCollection(key);
    }

    await loadCategories();

    buildDashboard();

    showMessage("දත්ත සාර්ථකව ලබාගත්තා.");
    openSection(subjectNames[activeSection] ? activeSection : "projects");
  } catch (error) {
    console.error("Loading error:", error);

    showMessage(
      "දත්ත ලබාගැනීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

/* =========================================
   SUBJECT PAGE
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
    renderSubjectPage(key);
  } else {
    renderPublicPage(key);
  }
}

function renderSubjectPage(key) {
  const area = document.getElementById("admin-work-area");
  if (!area) return;

  const categories = categoryData[key] || [];

  area.innerHTML = `
    <div class="admin-topline">
      <div>
        <h2 class="admin-panel-title">${escapeHTML(subjectNames[key])}</h2>
        <p class="admin-help">
          මෙම විෂයට අදාළ තොරතුරු සහ උපකාණ්ඩ කළමනාකරණය කරන්න.
        </p>
      </div>

      <button class="admin-btn light" id="manage-categories">
        + උපකාණ්ඩ කළමනාකරණය
      </button>
    </div>

    <div class="admin-category-row">
      <label for="category-filter">උපකාණ්ඩය:</label>
      <select id="category-filter">
        <option value="all">සියලුම උපකාණ්ඩ</option>
        ${categories.map(cat => `
          <option value="${escapeHTML(cat.id)}">
            ${escapeHTML(cat.name)}
          </option>
        `).join("")}
      </select>
    </div>

    <div id="category-manager" style="display:none"></div>

    <div class="admin-form-card">
      <h3 id="subject-form-heading">නව තොරතුරක් ඇතුළත් කරන්න</h3>

      <form id="subject-form">
        <input type="hidden" name="editId">

        <div class="admin-form-grid">
          <div class="admin-field full">
            <label>මාතෘකාව / නම *</label>
            <input name="title" required maxlength="250"
              placeholder="මෙහි නම හෝ මාතෘකාව ලියන්න">
          </div>

          <div class="admin-field full">
            <label>උපකාණ්ඩය</label>
            <select name="subcategoryId">
              <option value="">උපකාණ්ඩයක් තෝරන්න (අවශ්‍ය නම්)</option>
              ${categories.map(cat => `
                <option value="${escapeHTML(cat.id)}">
                  ${escapeHTML(cat.name)}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="admin-field full">
            <label>විස්තරය</label>
            <textarea name="description"
              placeholder="අදාළ විස්තර සිංහලෙන් ලියන්න"></textarea>
          </div>
        </div>

        <h3 class="admin-extra-title">
          අමතර විස්තර (අවශ්‍ය නම් පමණක්)
        </h3>

        <div class="admin-form-grid">
          ${optionalFields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>${escapeHTML(field.label)}</label>
              ${
                field.type === "textarea"
                  ? `<textarea name="${field.name}"></textarea>`
                  : `<input type="${field.type || "text"}" name="${field.name}">`
              }
            </div>
          `).join("")}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">දත්ත සුරකින්න</button>
          <button class="admin-btn secondary" type="button" id="cancel-subject-edit">
            අවලංගු කරන්න
          </button>
        </div>
      </form>
    </div>

    <h3>ඇතුළත් කර ඇති තොරතුරු</h3>
    <div id="subject-items"></div>

    <div id="universal-excel-dashboard"></div>
  `;

  document.getElementById("category-filter").addEventListener("change", event => {
    activeCategory = event.target.value;
    renderSubjectItems(key);
  });

  document.getElementById("manage-categories").addEventListener("click", () => {
    toggleCategoryManager(key);
  });

  document.getElementById("cancel-subject-edit").addEventListener("click", () => {
    resetSubjectForm();
  });

  document.getElementById("subject-form").addEventListener("submit", event => {
    saveSubject(event, key);
  });

  renderSubjectItems(key);

  initSubjectExcelDashboard({
    db,
    user: currentUser,
    subjectKey: key,
    subjectTitle: subjectNames[key]
  }).catch(error => {
    console.error("Excel dashboard error:", error);
    showMessage("Excel Dashboard එක විවෘත කිරීමට නොහැකි වුණා.", true);
  });

  setupVoiceTyping(area);
}

function renderSubjectItems(key) {
  const container = document.getElementById("subject-items");
  if (!container) return;

  const items = (savedData[key] || []).filter(item =>
    activeCategory === "all" ||
    item.subcategoryId === activeCategory
  );

  if (!items.length) {
    container.innerHTML = `
      <div class="admin-empty">මෙම විෂයට තොරතුරු ඇතුළත් කර නැත.</div>
    `;
    return;
  }

  container.innerHTML = items.map(item => {
    const category = (categoryData[key] || []).find(
      cat => cat.id === item.subcategoryId
    );

    const extra = [
      item.recordId && `යොමු අංකය: ${item.recordId}`,
      item.date && `දිනය: ${item.date}`,
      item.officer && `නිලධාරියා: ${item.officer}`,
      item.phone && `දුරකථන: ${item.phone}`,
      item.address && `ලිපිනය: ${item.address}`
    ].filter(Boolean).join(" | ");

    return `
      <article class="admin-item">
        <h3>${escapeHTML(item.title || item.name || "නමක් නැත")}</h3>

        ${category ? `<p>උපකාණ්ඩය: ${escapeHTML(category.name)}</p>` : ""}
        ${item.description ? `<p>${escapeHTML(item.description)}</p>` : ""}
        ${extra ? `<p>${escapeHTML(extra)}</p>` : ""}

        ${item.imageUrl ? `
          <p><a href="${escapeHTML(item.imageUrl)}" target="_blank" rel="noopener">
            රූපය විවෘත කරන්න
          </a></p>` : ""}

        ${item.attachmentUrl ? `
          <p><a href="${escapeHTML(item.attachmentUrl)}" target="_blank" rel="noopener">
            ${escapeHTML(item.attachmentName || "ඇමුණුම විවෘත කරන්න")}
          </a></p>` : ""}

        ${item.linkUrl ? `
          <p><a href="${escapeHTML(item.linkUrl)}" target="_blank" rel="noopener">
            අදාළ ලින්ක් එක
          </a></p>` : ""}

        ${item.notes ? `<p>සටහන්: ${escapeHTML(item.notes)}</p>` : ""}

        <div class="admin-item-actions">
          ${
            !item.dataType
              ? `<button class="admin-btn light"
                  data-edit-subject="${escapeHTML(key)}"
                  data-id="${escapeHTML(item.id)}">සංස්කරණය</button>`
              : ""
          }

          ${
            isSuperAdmin() && !item.dataType
              ? `<button class="admin-btn danger"
                  data-delete-subject="${escapeHTML(key)}"
                  data-id="${escapeHTML(item.id)}">මකන්න</button>`
              : ""
          }
        </div>
      </article>
    `;
  }).join("");

  container.querySelectorAll("[data-edit-subject]").forEach(button => {
    button.addEventListener("click", () => {
      editSubject(key, button.dataset.id);
    });
  });

  container.querySelectorAll("[data-delete-subject]").forEach(button => {
    button.addEventListener("click", () => {
      deleteSubject(key, button.dataset.id);
    });
  });
}

/* =========================================
   SAVE / EDIT SUBJECT DATA
========================================= */

async function saveSubject(event, key) {
  event.preventDefault();

  const form = event.currentTarget;
  const formData = new FormData(form);
  const editId = formData.get("editId");

  const title = String(formData.get("title") || "").trim();

  if (!title) {
    showMessage("මාතෘකාව ඇතුළත් කරන්න.", true);
    return;
  }

  const subcategoryId = String(formData.get("subcategoryId") || "");

  const category = (categoryData[key] || []).find(
    item => item.id === subcategoryId
  );

  const data = {
    title,
    description: String(formData.get("description") || "").trim(),
    subcategoryId,
    subcategoryName: category?.name || ""
  };

  optionalFields.forEach(field => {
    const value = String(formData.get(field.name) || "").trim();
    if (value) data[field.name] = value;
  });

  try {
    if (editId) {
      await updateDoc(doc(db, key, editId), {
        ...data,
        updatedAt: serverTimestamp()
      });

      showMessage("දත්ත සාර්ථකව සංස්කරණය කළා.");
    } else {
      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp()
      });

      showMessage("නව දත්ත සාර්ථකව එකතු කළා.");
    }

    resetSubjectForm();
    await loadCollection(key);
    renderSubjectItems(key);
  } catch (error) {
    console.error("Subject save error:", error);

    showMessage(
      "දත්ත සුරැකීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.",
      true
    );
  }
}

function editSubject(key, id) {
  const item = savedData[key].find(row => row.id === id);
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

function resetSubjectForm() {
  const form = document.getElementById("subject-form");
  if (!form) return;

  form.reset();
  form.elements.editId.value = "";

  document.getElementById("subject-form-heading").textContent =
    "නව තොරතුරක් ඇතුළත් කරන්න";
}

async function deleteSubject(key, id) {
  if (!isSuperAdmin()) return;

  if (!confirm("මෙම තොරතුර මකා දැමීමට ඔබට විශ්වාසද?")) return;

  try {
    await deleteDoc(doc(db, key, id));
    await loadCollection(key);
    renderSubjectItems(key);
    showMessage("තොරතුර මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage("මකා දැමීමට නොහැකි වුණා.", true);
  }
}

/* =========================================
   SUBCATEGORY MANAGEMENT
========================================= */

function toggleCategoryManager(key) {
  const box = document.getElementById("category-manager");
  if (!box) return;

  if (box.style.display === "block") {
    box.style.display = "none";
    return;
  }

  box.style.display = "block";
  renderCategoryManager(key);
}

function renderCategoryManager(key) {
  const box = document.getElementById("category-manager");
  if (!box) return;

  const categories = categoryData[key] || [];

  box.innerHTML = `
    <div class="admin-category-card">
      <h3>${escapeHTML(subjectNames[key])} - උපකාණ්ඩ</h3>

      <form id="category-form" class="admin-category-row">
        <input name="categoryName" required maxlength="120"
          placeholder="නව උපකාණ්ඩයේ නම"
          style="padding:10px;border:1px solid #cbd5ce;border-radius:8px;flex:1;min-width:180px">

        <button class="admin-btn" type="submit">උපකාණ්ඩය එකතු කරන්න</button>
      </form>

      <div>
        ${
          categories.length
            ? categories.map(cat => `
                <div class="admin-category-row">
                  <strong>${escapeHTML(cat.name)}</strong>
                  ${
                    isSuperAdmin()
                      ? `<button class="admin-btn danger"
                          data-delete-category="${escapeHTML(cat.id)}">
                          මකන්න
                        </button>`
                      : ""
                  }
                </div>
              `).join("")
            : `<p>තවම උපකාණ්ඩ නැහැ.</p>`
        }
      </div>
    </div>
  `;

  document.getElementById("category-form").addEventListener("submit", async event => {
    event.preventDefault();

    const name = String(
      new FormData(event.currentTarget).get("categoryName") || ""
    ).trim();

    if (!name) return;

    const duplicate = categories.some(
      item => item.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      showMessage("මෙම උපකාණ්ඩය දැනටමත් තිබෙනවා.", true);
      return;
    }

    try {
      await addDoc(collection(db, "subjectCategories"), {
        subjectKey: key,
        name,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await loadCategories();
      renderSubjectPage(key);

      const manager = document.getElementById("category-manager");
      if (manager) {
        manager.style.display = "block";
        renderCategoryManager(key);
      }

      showMessage("නව උපකාණ්ඩය එකතු කළා.");
    } catch (error) {
      console.error(error);
      showMessage(
        "උපකාණ්ඩය එකතු කළ නොහැකියි. Firestore Rules පරීක්ෂා කරන්න.",
        true
      );
    }
  });

  box.querySelectorAll("[data-delete-category]").forEach(button => {
    button.addEventListener("click", async () => {
      if (!isSuperAdmin()) return;

      const categoryId = button.dataset.deleteCategory;

      const used = savedData[key].some(
        item => item.subcategoryId === categoryId
      );

      if (used) {
        showMessage(
          "මෙම උපකාණ්ඩය යටතේ තොරතුරු තිබෙනවා. පළමුව ඒවා වෙනත් උපකාණ්ඩයකට මාරු කරන්න.",
          true
        );
        return;
      }

      if (!confirm("මෙම උපකාණ්ඩය මකා දැමන්නද?")) return;

      try {
        await deleteDoc(doc(db, "subjectCategories", categoryId));

        await loadCategories();
        renderSubjectPage(key);

        const manager = document.getElementById("category-manager");

        if (manager) {
          manager.style.display = "block";
          renderCategoryManager(key);
        }

        showMessage("උපකාණ්ඩය මකා දැමුවා.");
      } catch (error) {
        console.error(error);
        showMessage("උපකාණ්ඩය මකා දැමීමට නොහැකි වුණා.", true);
      }
    });
  });
}

/* =========================================
   PUBLIC WEBSITE CONTENT
========================================= */

function renderPublicPage(key) {
  const config = publicCollections[key];
  const area = document.getElementById("admin-work-area");

  area.innerHTML = `
    <h2 class="admin-panel-title">${escapeHTML(config.title)}</h2>
    <p class="admin-help">මෙහි දත්ත වෙබ් අඩවියේ අදාළ කොටසට සම්බන්ධ වේ.</p>

    <div class="admin-form-card">
      <form id="public-form">
        <input type="hidden" name="editId">

        <div class="admin-form-grid">
          ${config.fields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>
                ${escapeHTML(field.label)}${field.required ? " *" : ""}
              </label>

              ${
                field.type === "textarea"
                  ? `<textarea name="${field.name}" ${field.required ? "required" : ""}></textarea>`
                  : `<input name="${field.name}" type="${field.type || "text"}"
                      ${field.required ? "required" : ""}>`
              }
            </div>
          `).join("")}
        </div>

        <div class="admin-actions">
          <button class="admin-btn" type="submit">සුරකින්න</button>
          <button class="admin-btn secondary" type="button" id="cancel-public-edit">
            අවලංගු කරන්න
          </button>
        </div>
      </form>
    </div>

    <div id="public-items"></div>
  `;

  document.getElementById("public-form").addEventListener("submit", event => {
    savePublicItem(event, key);
  });

  document.getElementById("cancel-public-edit").addEventListener("click", () => {
    const form = document.getElementById("public-form");
    form.reset();
    form.elements.editId.value = "";
  });

  renderPublicItems(key);
}

function renderPublicItems(key) {
  const container = document.getElementById("public-items");
  if (!container) return;

  if (!savedData[key].length) {
    container.innerHTML = `<div class="admin-empty">දත්ත ඇතුළත් කර නැත.</div>`;
    return;
  }

  container.innerHTML = savedData[key].map(item => {
    const title = item.title || item.name || item.caption || "තොරතුරු";

    const description =
      item.excerpt || item.content || item.designation || item.position || "";

    return `
      <article class="admin-item">
        <h3>${escapeHTML(title)}</h3>
        <p>${escapeHTML(description)}</p>

        <div class="admin-item-actions">
          <button class="admin-btn light"
            data-edit-public="${key}"
            data-id="${escapeHTML(item.id)}">සංස්කරණය</button>

          ${
            isSuperAdmin()
              ? `<button class="admin-btn danger"
                  data-delete-public="${key}"
                  data-id="${escapeHTML(item.id)}">මකන්න</button>`
              : ""
          }
        </div>
      </article>
    `;
  }).join("");

  container.querySelectorAll("[data-edit-public]").forEach(button => {
    button.addEventListener("click", () => {
      editPublicItem(key, button.dataset.id);
    });
  });

  container.querySelectorAll("[data-delete-public]").forEach(button => {
    button.addEventListener("click", () => {
      deletePublicItem(key, button.dataset.id);
    });
  });
}

async function savePublicItem(event, key) {
  event.preventDefault();

  const form = event.currentTarget;
  const formData = new FormData(form);
  const editId = formData.get("editId");
  const data = {};

  publicCollections[key].fields.forEach(field => {
    const value = String(formData.get(field.name) || "").trim();

    if (value || field.required) {
      data[field.name] = value;
    }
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

      showMessage("දත්ත සංස්කරණය කළා.");
    } else {
      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp()
      });

      showMessage("නව දත්ත එකතු කළා.");
    }

    form.reset();
    form.elements.editId.value = "";

    await loadCollection(key);
    renderPublicItems(key);
  } catch (error) {
    console.error(error);
    showMessage("දත්ත සුරැකීමට නොහැකි වුණා.", true);
  }
}

function editPublicItem(key, id) {
  const item = savedData[key].find(row => row.id === id);
  const form = document.getElementById("public-form");

  if (!item || !form) return;

  form.elements.editId.value = id;

  publicCollections[key].fields.forEach(field => {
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

  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deletePublicItem(key, id) {
  if (!isSuperAdmin()) return;

  if (!confirm("මෙම දත්ත මකා දැමීමට විශ්වාසද?")) return;

  try {
    await deleteDoc(doc(db, key, id));

    await loadCollection(key);
    renderPublicItems(key);

    showMessage("දත්ත මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage("දත්ත මකා දැමීමට නොහැකි වුණා.", true);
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

  if (!isSuperAdmin()) {
    area.innerHTML = `
      <h2 class="admin-panel-title">වෙබ් අඩවි සැකසුම්</h2>
      <div class="admin-empty">
        මෙම සැකසුම් වෙනස් කළ හැක්කේ Super Adminට පමණයි.
      </div>
    `;
    return;
  }

  area.innerHTML = `
    <h2 class="admin-panel-title">වෙබ් අඩවි සැකසුම්</h2>
    <p class="admin-help">
      මහජන වෙබ් අඩවියේ පෙන්වන තොරතුරු වෙනස් කරන්න.
    </p>

    <div class="admin-form-card">
      <form id="settings-form">
        <div class="admin-form-grid">
          ${settingFields.map(field => `
            <div class="admin-field ${field.type === "textarea" ? "full" : ""}">
              <label>${escapeHTML(field.label)}</label>

              ${
                field.type === "textarea"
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

  try {
    const snapshot = await getDoc(doc(db, "siteSettings", "main"));

    if (snapshot.exists()) {
      const data = snapshot.data();
      const form = document.getElementById("settings-form");

      if (form) {
        settingFields.forEach(field => {
          form.elements[field.name].value = data[field.name] || "";
        });
      }
    }
  } catch (error) {
    console.error(error);
    showMessage("සැකසුම් ලබාගැනීමට නොහැකි වුණා.", true);
  }

  const settingsForm = document.getElementById("settings-form");
  if (!settingsForm) return;

  settingsForm.addEventListener("submit", async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const data = {};

    settingFields.forEach(field => {
      const value = form.elements[field.name].value.trim();
      if (value) data[field.name] = value;
    });

    try {
      await setDoc(doc(db, "siteSettings", "main"), {
        ...data,
        updatedAt: serverTimestamp()
      }, { merge: true });

      showMessage("වෙබ් අඩවි සැකසුම් සුරැකුවා.");
    } catch (error) {
      console.error(error);
      showMessage("සැකසුම් සුරැකීමට නොහැකි වුණා.", true);
    }
  });
}

/* =========================================
   LOGOUT
========================================= */

const logoutButton = document.getElementById("logout-button");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    try {
      stopVoiceTyping();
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
    currentRole === "superadmin"
      ? "Super Admin ලෙස පිවිසී ඇත."
      : "නිලධාරී ගිණුමෙන් පිවිසී ඇත."
  );

  await loadAllData();
});
