/* =====================================================
   SAMURDHI KAMBURUPITIYA
   EXCEL IMPORT + VISUAL DASHBOARD
   Subject 07 - Projects
===================================================== */

import { db } from "./firebase-config.js";

import {
  collection,
  getDocs,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const SUBJECT_KEY = "projects";
const DASHBOARD_ID = "project-excel-dashboard";

let observerStarted = false;
let currentRecords = [];
let importedPreview = [];
let selectedFileName = "";

/* ---------- HELPERS ---------- */

function safeText(value) {
  return String(value ?? "").trim();
}

function html(value) {
  return safeText(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function normalize(value) {
  return safeText(value).replace(/\s+/g, "").toLowerCase();
}

function showExcelMessage(message, error = false) {
  const box = document.getElementById("excel-message");
  if (!box) return;

  box.textContent = message;
  box.style.color = error ? "#b42318" : "#137547";
}

/* ---------- STYLES ---------- */

function addExcelStyles() {
  if (document.getElementById("excel-dashboard-styles")) return;

  const style = document.createElement("style");
  style.id = "excel-dashboard-styles";

  style.textContent = `
    .excel-dashboard {
      margin-top:28px;
      padding:20px;
      border:1px solid #dce9df;
      border-radius:16px;
      background:linear-gradient(145deg,#f7fcf8,#edf7f0);
    }

    .excel-heading {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:12px;
      margin-bottom:18px;
    }

    .excel-heading h3 {
      margin:0;
      color:#145c36;
      font-size:20px;
    }

    .excel-heading p {
      margin:5px 0 0;
      color:#65756a;
      font-size:13px;
    }

    .excel-upload-area {
      padding:18px;
      border:2px dashed #9ac9a9;
      border-radius:13px;
      background:#fff;
      text-align:center;
    }

    .excel-upload-area input {
      display:block;
      max-width:100%;
      margin:12px auto;
    }

    .excel-stats {
      display:grid;
      grid-template-columns:repeat(4,minmax(0,1fr));
      gap:12px;
      margin:18px 0;
    }

    .excel-stat {
      padding:16px;
      background:white;
      border:1px solid #e2ece4;
      border-radius:12px;
      min-width:0;
    }

    .excel-stat span {
      display:block;
      color:#68766d;
      font-size:12px;
    }

    .excel-stat strong {
      display:block;
      color:#145c36;
      font-size:25px;
      margin-top:5px;
      overflow-wrap:anywhere;
    }

    .excel-tools {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:10px;
      margin:16px 0;
    }

    .excel-tools input,
    .excel-tools select {
      width:100%;
      box-sizing:border-box;
      padding:11px;
      border:1px solid #cbd9ce;
      border-radius:9px;
      background:white;
      font:inherit;
    }

    .excel-breakdowns {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:15px;
      margin:18px 0;
    }

    .excel-breakdown {
      background:white;
      border:1px solid #e2ece4;
      border-radius:12px;
      padding:15px;
      min-width:0;
    }

    .excel-breakdown h4 {
      margin:0 0 12px;
      color:#245b39;
    }

    .excel-bar-row {
      margin:10px 0;
    }

    .excel-bar-label {
      display:flex;
      justify-content:space-between;
      gap:8px;
      font-size:12px;
      margin-bottom:5px;
      color:#4b5b50;
    }

    .excel-bar-track {
      height:9px;
      border-radius:20px;
      background:#e9f0eb;
      overflow:hidden;
    }

    .excel-bar-fill {
      height:100%;
      border-radius:20px;
      background:linear-gradient(90deg,#087b48,#d0a33b);
    }

    .excel-records {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:12px;
      margin-top:14px;
    }

    .excel-record {
      background:#fff;
      border:1px solid #e0e9e2;
      border-radius:12px;
      padding:14px;
      min-width:0;
    }

    .excel-record h4 {
      margin:0 0 9px;
      color:#145c36;
      font-size:16px;
      overflow-wrap:anywhere;
    }

    .excel-record p {
      margin:5px 0;
      color:#5c6a60;
      font-size:12px;
      overflow-wrap:anywhere;
    }

    .excel-tag {
      display:inline-block;
      padding:4px 9px;
      margin:3px 3px 3px 0;
      border-radius:20px;
      background:#e7f4eb;
      color:#176b40;
      font-size:11px;
    }

    .excel-message {
      margin-top:12px;
      font-size:13px;
      font-weight:600;
    }

    .excel-preview {
      margin-top:15px;
      padding:14px;
      background:#fff;
      border:1px solid #e0e9e2;
      border-radius:12px;
    }

    .excel-preview-list {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:8px;
      margin-top:12px;
    }

    .excel-preview-item {
      padding:10px;
      border-radius:8px;
      background:#f5f9f6;
      font-size:12px;
      overflow-wrap:anywhere;
    }

    .excel-button {
      border:0;
      border-radius:8px;
      padding:10px 15px;
      background:#176b40;
      color:white;
      font:inherit;
      font-size:13px;
      cursor:pointer;
    }

    .excel-button:disabled {
      opacity:.5;
      cursor:not-allowed;
    }

    .excel-button.alt {
      background:#66766b;
    }

    .excel-empty {
      padding:18px;
      border-radius:10px;
      background:#fff;
      color:#68766d;
      text-align:center;
      grid-column:1/-1;
    }

    @media(max-width:700px) {
      .excel-stats {
        grid-template-columns:repeat(2,minmax(0,1fr));
      }

      .excel-breakdowns,
      .excel-records,
      .excel-preview-list,
      .excel-tools {
        grid-template-columns:1fr;
      }

      .excel-dashboard {
        padding:13px;
      }
    }
  `;

  document.head.appendChild(style);
}

/* ---------- LOAD EXISTING EXCEL RECORDS ---------- */

async function loadExcelRecords() {
  const snapshot = await getDocs(collection(db, SUBJECT_KEY));

  currentRecords = snapshot.docs
    .map(item => ({ id: item.id, ...item.data() }))
    .filter(item => item.dataType === "excelBeneficiary");

  renderExcelDashboard();
}

/* ---------- SUMMARY ---------- */

function countValues(field) {
  const counts = {};

  currentRecords.forEach(item => {
    const value = safeText(item[field]) || "සඳහන් කර නැත";
    counts[value] = (counts[value] || 0) + 1;
  });

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1]);
}

function renderBars(field, title) {
  const entries = countValues(field).slice(0, 7);
  const max = Math.max(1, ...entries.map(item => item[1]));

  return `
    <div class="excel-breakdown">
      <h4>${title}</h4>
      ${
        entries.length
          ? entries.map(([name, count]) => `
              <div class="excel-bar-row">
                <div class="excel-bar-label">
                  <span>${html(name)}</span>
                  <strong>${count}</strong>
                </div>
                <div class="excel-bar-track">
                  <div class="excel-bar-fill"
                    style="width:${Math.round(count / max * 100)}%">
                  </div>
                </div>
              </div>
            `).join("")
          : `<p>දත්ත තවම නැහැ.</p>`
      }
    </div>
  `;
}

/* ---------- RECORD CARDS ---------- */

function renderRecordCards(records) {
  const container = document.getElementById("excel-record-list");
  if (!container) return;

  if (!records.length) {
    container.innerHTML = `
      <div class="excel-empty">ගැළපෙන තොරතුරු හමු වුණේ නැහැ.</div>
    `;
    return;
  }

  container.innerHTML = records.map(item => `
    <article class="excel-record">
      <h4>${html(item.personName || item.title || "නම සඳහන් නැත")}</h4>

      ${item.recordId
        ? `<span class="excel-tag">අනු අංකය: ${html(item.recordId)}</span>`
        : ""}

      ${item.division
        ? `<span class="excel-tag">වසම: ${html(item.division)}</span>`
        : ""}

      ${item.projectName
        ? `<span class="excel-tag">${html(item.projectName)}</span>`
        : ""}

      ${item.aswesumaCategory
        ? `<span class="excel-tag">${html(item.aswesumaCategory)}</span>`
        : ""}

      ${item.address
        ? `<p>📍 ලිපිනය: ${html(item.address)}</p>`
        : ""}

      ${item.nic
        ? `<p>ජා.හැ. අංකය: ${html(item.nic)}</p>`
        : ""}
    </article>
  `).join("");
}

/* ---------- DASHBOARD ---------- */

function renderExcelDashboard() {
  const root = document.getElementById(DASHBOARD_ID);
  if (!root) return;

  const divisions = new Set(
    currentRecords.map(item => safeText(item.division)).filter(Boolean)
  );

  const projects = new Set(
    currentRecords.map(item => safeText(item.projectName)).filter(Boolean)
  );

  const categories = new Set(
    currentRecords.map(item => safeText(item.aswesumaCategory)).filter(Boolean)
  );

  root.innerHTML = `
    <div class="excel-heading">
      <div>
        <h3>📊 Excel දත්ත කළමනාකරණය</h3>
        <p>Excel ගොනු එකවර Import කර දත්ත විශ්ලේෂණය කරන්න.</p>
      </div>
      <span class="excel-tag">ව්‍යාපෘති - Subject 07</span>
    </div>

    <div class="excel-upload-area">
      <strong>📁 Excel ගොනුව තෝරන්න</strong>
      <p style="font-size:12px;color:#68766d">
        .xlsx, .xls හෝ .csv ගොනු භාවිතා කරන්න.
      </p>
      <input id="excel-file-input" type="file"
        accept=".xlsx,.xls,.csv">
      <button class="excel-button" id="excel-preview-button">
        ගොනුව පරීක්ෂා කරන්න
      </button>
      <div class="excel-message" id="excel-message"></div>
    </div>

    <div id="excel-preview-area"></div>

    <div class="excel-stats">
      <div class="excel-stat">
        <span>මුළු පුද්ගලයන්</span>
        <strong>${currentRecords.length}</strong>
      </div>
      <div class="excel-stat">
        <span>වසම් ගණන</span>
        <strong>${divisions.size}</strong>
      </div>
      <div class="excel-stat">
        <span>ව්‍යාපෘති ගණන</span>
        <strong>${projects.size}</strong>
      </div>
      <div class="excel-stat">
        <span>අස්වැසුම කාණ්ඩ</span>
        <strong>${categories.size}</strong>
      </div>
    </div>

    <div class="excel-breakdowns">
      ${renderBars("division", "📍 වසම් අනුව")}
      ${renderBars("aswesumaCategory", "📌 අස්වැසුම කාණ්ඩ අනුව")}
      ${renderBars("projectName", "📂 ව්‍යාපෘති අනුව")}
    </div>

    <h3 style="color:#145c36">පුද්ගල තොරතුරු</h3>

    <div class="excel-tools">
      <input id="excel-search" type="search"
        placeholder="නම, ලිපිනය හෝ NIC සොයන්න...">

      <select id="excel-division-filter">
        <option value="">සියලුම වසම්</option>
        ${[...divisions].sort().map(name => `
          <option value="${html(name)}">${html(name)}</option>
        `).join("")}
      </select>

      <select id="excel-project-filter">
        <option value="">සියලුම ව්‍යාපෘති</option>
        ${[...projects].sort().map(name => `
          <option value="${html(name)}">${html(name)}</option>
        `).join("")}
      </select>

      <select id="excel-category-filter">
        <option value="">සියලුම අස්වැසුම කාණ්ඩ</option>
        ${[...categories].sort().map(name => `
          <option value="${html(name)}">${html(name)}</option>
        `).join("")}
      </select>
    </div>

    <div id="excel-record-list" class="excel-records"></div>
  `;

  document.getElementById("excel-preview-button")
    .addEventListener("click", previewExcelFile);

  [
    "excel-search",
    "excel-division-filter",
    "excel-project-filter",
    "excel-category-filter"
  ].forEach(id => {
    document.getElementById(id).addEventListener("input", filterExcelRecords);
    document.getElementById(id).addEventListener("change", filterExcelRecords);
  });

  renderRecordCards(currentRecords);
}

/* ---------- EXCEL HEADER DETECTION ---------- */

function findHeaderRow(rows) {
  return rows.findIndex(row => {
    const cells = row.map(normalize);
    return cells.some(value => value.includes("නම")) &&
      cells.some(value => value.includes("හැ") || value.includes("nic"));
  });
}

function mapHeader(header) {
  const value = normalize(header);

  if (value.includes("අනු") || value.includes("අංකය") && value.includes("අනු")) {
    return "recordId";
  }
  if (value === "නම" || value.includes("නම")) return "personName";
  if (value.includes("ලිපිනය")) return "address";
  if (value.includes("වසම")) return "division";
  if (value.includes("ජා.හැ") || value.includes("හැඳුනුම්") || value === "nic") return "nic";
  if (value.includes("ව්‍යාපෘතිය") || value.includes("ව්යාපෘතිය")) return "projectName";
  if (value.includes("අස්වැසුම")) return "aswesumaCategory";

  return "";
}

/* ---------- PREVIEW FILE ---------- */

async function previewExcelFile() {
  const input = document.getElementById("excel-file-input");
  const file = input?.files?.[0];

  if (!file) {
    showExcelMessage("පළමුව Excel ගොනුවක් තෝරන්න.", true);
    return;
  }

  try {
    showExcelMessage("Excel ගොනුව කියවමින් පවතී...");

    const XLSX = await import(
      "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs"
    );

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false
    });

    const headerIndex = findHeaderRow(rows);

    if (headerIndex < 0) {
      showExcelMessage(
        "Excel ගොනුවේ 'නම' සහ 'ජා.හැ.අංක' ඇතුළත් Header පේළිය හමු වුණේ නැහැ.",
        true
      );
      return;
    }

    const headers = rows[headerIndex].map(mapHeader);
    const records = [];

    rows.slice(headerIndex + 1).forEach(row => {
      const record = {};

      headers.forEach((field, index) => {
        if (field) record[field] = safeText(row[index]);
      });

      if (record.personName) {
        record.title = record.personName;
        record.description = record.projectName || "";
        records.push(record);
      }
    });

    if (!records.length) {
      showExcelMessage("Import කිරීමට නම සහිත දත්ත හමු වුණේ නැහැ.", true);
      return;
    }

    selectedFileName = file.name;
    importedPreview = records;

    renderExcelPreview();
    showExcelMessage(`${records.length} දත්ත පරීක්ෂා කිරීම සඳහා සූදානම්.`);
  } catch (error) {
    console.error("Excel preview error:", error);
    showExcelMessage(
      "Excel ගොනුව කියවීමට නොහැකි වුණා. ගොනුව පරීක්ෂා කරන්න.",
      true
    );
  }
}

/* ---------- PREVIEW + DUPLICATES ---------- */

function renderExcelPreview() {
  const area = document.getElementById("excel-preview-area");
  if (!area) return;

  const existingNics = new Set(
    currentRecords.map(item => normalize(item.nic)).filter(Boolean)
  );

  const fileNics = new Set();
  let duplicates = 0;

  importedPreview.forEach(record => {
    const nic = normalize(record.nic);

    if (nic && (existingNics.has(nic) || fileNics.has(nic))) {
      record.isDuplicate = true;
      duplicates++;
    } else {
      record.isDuplicate = false;
    }

    if (nic) fileNics.add(nic);
  });

  const newRecords = importedPreview.filter(item => !item.isDuplicate);

  area.innerHTML = `
    <div class="excel-preview">
      <h4>📋 Import කිරීමට පෙර පරීක්ෂාව</h4>
      <p>ගොනුව: <strong>${html(selectedFileName)}</strong></p>
      <p>ගොනුවේ මුළු දත්ත: <strong>${importedPreview.length}</strong></p>
      <p>අනුපිටපත් දත්ත: <strong>${duplicates}</strong></p>
      <p>අලුතින් එකතු කළ හැකි දත්ත: <strong>${newRecords.length}</strong></p>

      <div class="excel-preview-list">
        ${importedPreview.slice(0, 6).map(item => `
          <div class="excel-preview-item">
            <strong>${html(item.personName)}</strong>
            <p>${html(item.division || "වසම සඳහන් නැත")}</p>
            <p>${html(item.projectName || "ව්‍යාපෘතිය සඳහන් නැත")}</p>
            ${item.isDuplicate
              ? `<span style="color:#b42318">අනුපිටපතක්</span>`
              : `<span style="color:#137547">අලුත් දත්ත</span>`}
          </div>
        `).join("")}
      </div>

      <div class="admin-actions">
        <button class="excel-button" id="excel-import-button"
          ${newRecords.length ? "" : "disabled"}>
          අලුත් දත්ත ${newRecords.length} Import කරන්න
        </button>
        <button class="excel-button alt" id="excel-cancel-button">
          අවලංගු කරන්න
        </button>
      </div>
    </div>
  `;

  document.getElementById("excel-import-button")
    .addEventListener("click", importExcelRecords);

  document.getElementById("excel-cancel-button")
    .addEventListener("click", () => {
      importedPreview = [];
      area.innerHTML = "";
      showExcelMessage("Import කිරීම අවලංගු කළා.");
    });
}

/* ---------- IMPORT ---------- */

async function importExcelRecords() {
  const button = document.getElementById("excel-import-button");
  if (!button || !importedPreview.length) return;

  const existingNics = new Set(
    currentRecords.map(item => normalize(item.nic)).filter(Boolean)
  );

  const seenNics = new Set(existingNics);

  const newRecords = importedPreview.filter(record => {
    const nic = normalize(record.nic);

    if (!nic) return true;
    if (seenNics.has(nic)) return false;

    seenNics.add(nic);
    return true;
  });

  if (!newRecords.length) {
    showExcelMessage("අලුත් දත්ත කිසිවක් නැහැ.", true);
    return;
  }

  if (!confirm(
    `අලුත් දත්ත ${newRecords.length} ක් Firestore වෙත එකතු කරන්නද?`
  )) return;

  button.disabled = true;
  button.textContent = "දත්ත Import කරමින්...";

  try {
    for (const record of newRecords) {
      await addDoc(collection(db, SUBJECT_KEY), {
        dataType: "excelBeneficiary",
        title: record.personName,
        personName: record.personName,
        description: record.projectName || "",
        recordId: record.recordId || "",
        address: record.address || "",
        division: record.division || "",
        nic: record.nic || "",
        projectName: record.projectName || "",
        aswesumaCategory: record.aswesumaCategory || "",
        sourceFile: selectedFileName,
        createdAt: serverTimestamp()
      });
    }

    importedPreview = [];
    await loadExcelRecords();

    const previewArea = document.getElementById("excel-preview-area");
    if (previewArea) previewArea.innerHTML = "";

    showExcelMessage(
      `සාර්ථකයි! නව දත්ත ${newRecords.length} ක් එකතු කළා.`
    );
  } catch (error) {
    console.error("Excel import error:", error);
    showExcelMessage(
      "දත්ත Import කිරීමේදී ගැටලුවක් ඇති වුණා. Firestore අවසර පරීක්ෂා කරන්න.",
      true
    );
    button.disabled = false;
    button.textContent = "නැවත උත්සාහ කරන්න";
  }
}

/* ---------- SEARCH + FILTER ---------- */

function filterExcelRecords() {
  const search = normalize(
    document.getElementById("excel-search")?.value
  );

  const division = safeText(
    document.getElementById("excel-division-filter")?.value
  );

  const project = safeText(
    document.getElementById("excel-project-filter")?.value
  );

  const category = safeText(
    document.getElementById("excel-category-filter")?.value
  );

  const filtered = currentRecords.filter(item => {
    const text = normalize([
      item.personName,
      item.title,
      item.address,
      item.nic,
      item.division,
      item.projectName,
      item.aswesumaCategory
    ].join(" "));

    return (!search || text.includes(search)) &&
      (!division || item.division === division) &&
      (!project || item.projectName === project) &&
      (!category || item.aswesumaCategory === category);
  });

  renderRecordCards(filtered);
}

/* ---------- AUTO CONNECT TO SUBJECT PAGE ---------- */

export async function initProjectExcelDashboard() {
  const area = document.getElementById("admin-work-area");
  if (!area) return;

  const activeButton = document.querySelector(
    '.admin-nav-button.active[data-section]'
  );

  if (activeButton?.dataset.section !== SUBJECT_KEY) return;

  addExcelStyles();

  let root = document.getElementById(DASHBOARD_ID);

  if (!root) {
    root = document.createElement("section");
    root.id = DASHBOARD_ID;
    root.className = "excel-dashboard";

    const items = document.getElementById("subject-items");

    if (items) {
      items.insertAdjacentElement("afterend", root);
    } else {
      area.appendChild(root);
    }
  }

  if (root.dataset.loaded === "true") return;

  root.dataset.loaded = "true";
  root.innerHTML = `<p>Excel Dashboard දත්ත ලබාගනිමින්...</p>`;

  try {
    await loadExcelRecords();
  } catch (error) {
    console.error("Excel dashboard loading error:", error);
    root.innerHTML = `
      <p style="color:#b42318">
        Excel Dashboard දත්ත ලබාගැනීමට නොහැකි වුණා.
        Firestore අවසර පරීක්ෂා කරන්න.
      </p>
    `;
  }
}

/* ---------- WATCH ADMIN PAGE ---------- */

function startExcelDashboardObserver() {
  if (observerStarted) return;
  observerStarted = true;

  const tryInit = () => {
    const activeButton = document.querySelector(
      '.admin-nav-button.active[data-section]'
    );

    if (activeButton?.dataset.section === SUBJECT_KEY) {
      initProjectExcelDashboard();
    }
  };

  const startWatching = () => {
    const area = document.getElementById("admin-work-area");
    if (!area) return false;

    const observer = new MutationObserver(() => {
      tryInit();
    });

    observer.observe(area, {
      childList: true,
      subtree: true
    });

    document.addEventListener("click", event => {
      if (event.target.closest("[data-section]")) {
        setTimeout(tryInit, 100);
      }
    });

    tryInit();
    return true;
  };

  if (startWatching()) return;

  const pageObserver = new MutationObserver(() => {
    if (startWatching()) pageObserver.disconnect();
  });

  pageObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
}

startExcelDashboardObserver();
