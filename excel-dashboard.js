
import {
  collection,
  getDocs,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

/*
  SAMURDHI - EXCEL DATA DASHBOARD
  Excel beneficiary records are stored in the projects collection.
  Existing records are never overwritten or deleted.
*/

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";

let selectedRows = [];
let previewRows = [];
let importedRecords = [];
let excelReady = false;

const $ = (id) => document.getElementById(id);

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function normalize(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .trim()
    .toLowerCase();
}

function clean(value) {
  return String(value ?? "").trim();
}

function showExcelMessage(message, error = false) {
  const el = $("excel-message");
  if (!el) return;
  el.textContent = message;
  el.style.color = error ? "#b42318" : "#137547";
}

function addExcelStyles() {
  if ($("excel-dashboard-styles")) return;

  const style = document.createElement("style");
  style.id = "excel-dashboard-styles";
  style.textContent = `
    .excel-dashboard { margin-top:22px; }
    .excel-hero {
      padding:22px;
      border-radius:18px;
      color:#fff;
      background:linear-gradient(120deg,#075c37,#087b68,#176b9b);
      margin-bottom:18px;
    }
    .excel-hero h2 { margin:0 0 7px; font-size:22px; }
    .excel-hero p { margin:0; opacity:.9; font-size:13px; }
    .excel-stat-grid {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:12px;
      margin:15px 0;
    }
    .excel-stat {
      padding:17px;
      border:1px solid #e1ebe4;
      border-radius:14px;
      background:linear-gradient(145deg,#fff,#f3faf5);
      min-width:0;
    }
    .excel-stat span { display:block; color:#64756a; font-size:12px; }
    .excel-stat strong {
      display:block;
      margin-top:7px;
      color:#145c36;
      font-size:27px;
      overflow-wrap:anywhere;
    }
    .excel-panel {
      padding:17px;
      margin:15px 0;
      border:1px solid #e1e9e2;
      border-radius:14px;
      background:#fff;
    }
    .excel-panel h3 { margin:0 0 13px; color:#145c36; }
    .excel-upload {
      border:2px dashed #9bc8aa;
      border-radius:13px;
      padding:20px;
      background:#f5fbf6;
      text-align:center;
    }
    .excel-upload input { max-width:100%; margin:10px auto; }
    .excel-btn {
      border:0; border-radius:9px; padding:10px 15px;
      background:#176b40; color:#fff; cursor:pointer;
      font:inherit; font-size:13px; margin:4px;
    }
    .excel-btn.secondary { background:#e8f2eb; color:#175b36; }
    .excel-btn:disabled { opacity:.5; cursor:not-allowed; }
    .excel-search {
      width:100%; box-sizing:border-box; padding:12px;
      border:1px solid #cbd5ce; border-radius:9px; font:inherit;
      margin:8px 0 13px;
    }
    .excel-chart-row { margin:12px 0; }
    .excel-chart-label {
      display:flex; justify-content:space-between; gap:8px;
      font-size:12px; margin-bottom:5px; color:#34483a;
    }
    .excel-bar-bg {
      height:11px; background:#e9f1eb; border-radius:20px; overflow:hidden;
    }
    .excel-bar {
      height:100%; border-radius:20px;
      background:linear-gradient(90deg,#087b48,#31b878);
    }
    .excel-record-grid {
      display:grid; grid-template-columns:repeat(2,minmax(0,1fr));
      gap:11px;
    }
    .excel-record {
      border:1px solid #e2ebe4; border-radius:12px;
      padding:14px; background:#fbfdfb; min-width:0;
    }
    .excel-record h4 { margin:0 0 9px; color:#145c36; font-size:15px; }
    .excel-record p { margin:5px 0; font-size:12px; color:#58665d; overflow-wrap:anywhere; }
    .excel-preview-wrap { overflow-x:auto; }
    .excel-preview {
      width:100%; border-collapse:collapse; font-size:12px;
      min-width:650px;
    }
    .excel-preview th,.excel-preview td {
      padding:9px; border-bottom:1px solid #e5ece6;
      text-align:left; white-space:normal;
    }
    .excel-preview th { background:#eff7f1; color:#145c36; }
    .excel-status {
      padding:11px; border-radius:9px; background:#f3f8f4;
      margin:10px 0; font-size:13px;
    }
    .excel-detail {
      display:none; margin-top:10px; padding:11px;
      background:#eef7f0; border-radius:9px;
    }
    .excel-record.open .excel-detail { display:block; }
    .excel-muted { color:#68766d; font-size:12px; }
    @media(max-width:650px) {
      .excel-stat-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .excel-record-grid { grid-template-columns:1fr; }
      .excel-stat strong { font-size:23px; }
    }
  `;
  document.head.appendChild(style);
}

async function loadSheetJS() {
  if (window.XLSX) return window.XLSX;

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-sheetjs="true"]');

    if (existing) {
      existing.addEventListener("load", () => resolve(window.XLSX), { once: true });
      existing.addEventListener("error", reject, { once: true });
      if (window.XLSX) resolve(window.XLSX);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
    script.dataset.sheetjs = "true";
    script.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error("Excel library unavailable"));
    script.onerror = () => reject(new Error("Excel library could not load"));
    document.head.appendChild(script);
  });
}

function findHeaderRow(rows) {
  return rows.findIndex(row =>
    row.some(cell => {
      const value = normalize(cell);
      return value === normalize("නම") || value === "name";
    })
  );
}

function headerIndex(headers, candidates) {
  return headers.findIndex(header =>
    candidates.some(candidate => normalize(header) === normalize(candidate))
  );
}

function mapExcelRows(rows) {
  const headerRowIndex = findHeaderRow(rows);

  if (headerRowIndex < 0) {
    throw new Error("Excel ගොනුවේ 'නම' යන තීරුව සොයාගත නොහැකියි.");
  }

  const headers = rows[headerRowIndex].map(clean);

  const columns = {
    serial: headerIndex(headers, ["අනු අංකය", "අංකය", "Serial", "No"]),
    name: headerIndex(headers, ["නම", "සම්පූර්ණ නම", "Name"]),
    address: headerIndex(headers, ["ලිපිනය", "Address"]),
    division: headerIndex(headers, ["වසම", "ග්‍රාම නිලධාරී වසම", "GN Division", "Division"]),
    nic: headerIndex(headers, ["ජා.හැ.අංක", "ජා.හැ.අංකය", "ජාතික හැඳුනුම්පත් අංකය", "NIC", "NIC Number"]),
    project: headerIndex(headers, ["ව්‍යාපෘතිය", "ව්‍යාපෘති", "Project"]),
    category: headerIndex(headers, ["අස්වැසුම කාණ්ඩය", "අස්වැසුම කාණ්ඩ", "Aswesuma Category", "Category"])
  };

  if (columns.name < 0) {
    throw new Error("නම තීරුව හඳුනාගත නොහැකියි.");
  }

  const result = [];

  rows.slice(headerRowIndex + 1).forEach(row => {
    const name = clean(row[columns.name]);
    if (!name) return;

    result.push({
      serial: columns.serial >= 0 ? clean(row[columns.serial]) : "",
      name,
      address: columns.address >= 0 ? clean(row[columns.address]) : "",
      division: columns.division >= 0 ? clean(row[columns.division]) : "",
      nic: columns.nic >= 0 ? clean(row[columns.nic]) : "",
      project: columns.project >= 0 ? clean(row[columns.project]) : "",
      category: columns.category >= 0 ? clean(row[columns.category]) : ""
    });
  });

  return result;
}

async function readExcelFile(file) {
  if (!file) throw new Error("Excel ගොනුවක් තෝරන්න.");

  const XLSX = await loadSheetJS();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

  const rows = XLSX.utils.sheet_to_json(firstSheet, {
    header: 1,
    defval: "",
    raw: false
  });

  return mapExcelRows(rows);
}

async function getExistingBeneficiaries(db) {
  const snapshot = await getDocs(collection(db, "projects"));

  return snapshot.docs
    .map(item => ({ id: item.id, ...item.data() }))
    .filter(item => item.dataType === "excelBeneficiary");
}

function getNicKey(value) {
  return normalize(value).replace(/-/g, "");
}

function getImportCheck(existing, rows) {
  const existingNic = new Set(
    existing.map(item => getNicKey(item.nic)).filter(Boolean)
  );

  const seen = new Set();
  const valid = [];
  const duplicates = [];
  const missingNic = [];

  rows.forEach(row => {
    const nic = getNicKey(row.nic);

    if (!nic) {
      missingNic.push(row);
      return;
    }

    if (existingNic.has(nic) || seen.has(nic)) {
      duplicates.push(row);
      return;
    }

    seen.add(nic);
    valid.push(row);
  });

  return { valid, duplicates, missingNic };
}

function renderPreview() {
  const box = $("excel-preview-area");
  if (!box) return;

  const check = getImportCheck(importedRecords, previewRows);
  selectedRows = check.valid;

  box.innerHTML = `
    <div class="excel-status">
      <strong>ගොනුවේ දත්ත: ${previewRows.length}</strong><br>
      <span>අලුතින් ඇතුළත් කළ හැකි: ${check.valid.length}</span><br>
      <span>අනුපිටපත්: ${check.duplicates.length}</span><br>
      <span>ජා.හැ.අංකය නොමැති: ${check.missingNic.length}</span>
    </div>
    <p class="excel-muted">
      අනුපිටපත් සහ ජා.හැ.අංකය නොමැති පේළි ආරක්ෂාව සඳහා ස්වයංක්‍රීයව ඇතුළත් නොවේ.
    </p>
    <div class="excel-preview-wrap">
      <table class="excel-preview">
        <thead><tr>
          <th>නම</th><th>ලිපිනය</th><th>වසම</th>
          <th>ව්‍යාපෘතිය</th><th>අස්වැසුම</th><th>තත්ත්වය</th>
        </tr></thead>
        <tbody>
          ${previewRows.slice(0, 100).map(row => {
            const nic = getNicKey(row.nic);
            const duplicate = check.duplicates.includes(row);
            const missing = !nic;
            const status = duplicate ? "අනුපිටපත" : missing ? "NIC නැත" : "ඇතුළත් කළ හැක";
            return `<tr>
              <td>${safe(row.name)}</td>
              <td>${safe(row.address)}</td>
              <td>${safe(row.division)}</td>
              <td>${safe(row.project)}</td>
              <td>${safe(row.category)}</td>
              <td>${status}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
    ${previewRows.length > 100 ? `<p class="excel-muted">පෙරදසුනේ පළමු 100 පේළි පමණක් පෙන්වයි. සියලුම සුදුසු දත්ත ආනයනය කළ හැකිය.</p>` : ""}
    <button class="excel-btn" id="excel-import-button"
      ${check.valid.length ? "" : "disabled"}>
      සුදුසු දත්ත ${check.valid.length} ආනයනය කරන්න
    </button>
  `;

  $("excel-import-button")?.addEventListener("click", () => importRows());
}

async function importRows() {
  const button = $("excel-import-button");
  if (!selectedRows.length || !button) return;

  if (!confirm(`අලුත් වාර්තා ${selectedRows.length} ක් Firebase වෙත ඇතුළත් කරන්නද? පැරණි දත්ත මකා දැමීමක් හෝ යාවත්කාලීන කිරීමක් සිදු නොවේ.`)) {
    return;
  }

  button.disabled = true;
  showExcelMessage("දත්ත Firebase වෙත ඇතුළත් කරමින් පවතී...");

  let success = 0;
  let failed = 0;

  for (const row of selectedRows) {
    try {
      await addDoc(collection(window.__samurdhiExcelDB, "projects"), {
        dataType: "excelBeneficiary",
        title: row.name,
        description: row.project,
        address: row.address,
        division: row.division,
        nic: row.nic,
        projectName: row.project,
        aswesumaCategory: row.category,
        excelSerial: row.serial,
        source: "Excel Import",
        createdAt: serverTimestamp(),
        createdBy: window.__samurdhiExcelUser.uid
      });
      success++;
    } catch (error) {
      console.error("Excel row import error:", error);
      failed++;
    }
  }

  showExcelMessage(`ආනයනය අවසන්. සාර්ථකයි: ${success} | අසාර්ථකයි: ${failed}`, failed > 0);
  previewRows = [];
  selectedRows = [];
  $("excel-preview-area").innerHTML = "";
  $("excel-file").value = "";
  await refreshExcelDashboard(window.__samurdhiExcelDB);
}

function countBy(items, field) {
  const counts = {};
  items.forEach(item => {
    const key = clean(item[field]) || "සඳහන් කර නැත";
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function renderBars(entries) {
  if (!entries.length) return `<p class="excel-muted">දත්ත නැත.</p>`;
  const max = Math.max(...entries.map(entry => entry[1]), 1);

  return entries.slice(0, 8).map(([label, count]) => `
    <div class="excel-chart-row">
      <div class="excel-chart-label">
        <span>${safe(label)}</span><strong>${count}</strong>
      </div>
      <div class="excel-bar-bg">
        <div class="excel-bar" style="width:${(count / max) * 100}%"></div>
      </div>
    </div>
  `).join("");
}

function renderRecords(items) {
  const box = $("excel-records");
  if (!box) return;

  if (!items.length) {
    box.innerHTML = `<div class="excel-status">ගැළපෙන තොරතුරු හමු වුණේ නැහැ.</div>`;
    return;
  }

  box.innerHTML = `
    <div class="excel-record-grid">
      ${items.slice(0, 100).map((item, index) => `
        <article class="excel-record" data-record="${index}">
          <h4>${safe(item.title || item.name)}</h4>
          <p><strong>වසම:</strong> ${safe(item.division || "සඳහන් කර නැත")}</p>
          <p><strong>ව්‍යාපෘතිය:</strong> ${safe(item.projectName || item.description || "සඳහන් කර නැත")}</p>
          <p><strong>අස්වැසුම:</strong> ${safe(item.aswesumaCategory || "සඳහන් කර නැත")}</p>
          <button type="button" class="excel-btn secondary" data-show-detail="${index}">
            සම්පූර්ණ විස්තර
          </button>
          <div class="excel-detail">
            <p><strong>ලිපිනය:</strong> ${safe(item.address || "සඳහන් කර නැත")}</p>
            <p><strong>ජා.හැ.අංකය:</strong> ${safe(item.nic || "සඳහන් කර නැත")}</p>
            <p><strong>යොමු අංකය:</strong> ${safe(item.excelSerial || "—")}</p>
          </div>
        </article>
      `).join("")}
    </div>
    ${items.length > 100 ? `<p class="excel-muted">ගැළපෙන වාර්තා ${items.length} ක් ඇත. පළමු 100 පෙන්වයි. සෙවුමෙන් තවදුරටත් සොයන්න.</p>` : ""}
  `;

  box.querySelectorAll("[data-show-detail]").forEach(button => {
    button.addEventListener("click", () => {
      button.closest(".excel-record")?.classList.toggle("open");
    });
  });
}

function renderAnalytics(items) {
  const total = items.length;
  const divisions = new Set(items.map(item => clean(item.division)).filter(Boolean)).size;
  const projects = new Set(items.map(item => clean(item.projectName)).filter(Boolean)).size;

  $("excel-stat-total").textContent = total;
  $("excel-stat-divisions").textContent = divisions;
  $("excel-stat-projects").textContent = projects;

  $("excel-division-chart").innerHTML = renderBars(countBy(items, "division"));
  $("excel-category-chart").innerHTML = renderBars(countBy(items, "aswesumaCategory"));
}

function filterRecords() {
  const query = normalize($("excel-search")?.value || "");
  const filtered = importedRecords.filter(item => {
    const text = normalize([
      item.title, item.name, item.nic, item.address,
      item.division, item.projectName, item.aswesumaCategory
    ].join(" "));
    return text.includes(query);
  });
  renderRecords(filtered);
}

async function refreshExcelDashboard(db) {
  try {
    const existing = await getExistingBeneficiaries(db);
    importedRecords = existing;
    renderAnalytics(existing);
    filterRecords();
    showExcelMessage(`දත්ත යාවත්කාලීනයි. වාර්තා ${existing.length} ක් ඇත.`);
  } catch (error) {
    console.error(error);
    showExcelMessage("දත්ත ලබාගැනීමට නොහැකි වුණා. Firestore Rules පරීක්ෂා කරන්න.", true);
  }
}

export function initProjectExcelDashboard({ db, user }) {
  if (!user || ![ADMIN_UID, OFFICER_UID].includes(user.uid)) return;

  window.__samurdhiExcelDB = db;
  window.__samurdhiExcelUser = user;

  addExcelStyles();

  const area = document.getElementById("admin-work-area");
  if (!area || document.getElementById("excel-dashboard")) return;

  const host = document.createElement("section");
  host.id = "excel-dashboard";
  host.className = "excel-dashboard";
  host.innerHTML = `
    <div class="excel-hero">
      <h2>📊 ප්‍රතිලාභී දත්ත විශ්ලේෂණය</h2>
      <p>Excel දත්ත ආනයනය, සෙවීම සහ වසම් අනුව විශ්ලේෂණය</p>
    </div>

    <div class="excel-stat-grid">
      <div class="excel-stat"><span>මුළු ප්‍රතිලාභීන්</span><strong id="excel-stat-total">0</strong></div>
      <div class="excel-stat"><span>දත්ත ඇති වසම්</span><strong id="excel-stat-divisions">0</strong></div>
      <div class="excel-stat"><span>ව්‍යාපෘති වර්ග</span><strong id="excel-stat-projects">0</strong></div>
    </div>

    <div class="excel-panel">
      <h3>📥 Excel ගොනුවෙන් දත්ත ඇතුළත් කිරීම</h3>
      <div class="excel-upload">
        <p>Excel (.xlsx / .xls) ගොනුව තෝරන්න</p>
        <input id="excel-file" type="file" accept=".xlsx,.xls">
        <div><button class="excel-btn" id="excel-preview-button">දත්ත පරීක්ෂා කරන්න</button></div>
        <p class="excel-muted">පළමුව පෙරදසුන පරීක්ෂා කර පසුව ආනයනය කරන්න.</p>
      </div>
      <div id="excel-preview-area"></div>
      <div id="excel-message" class="excel-status">Excel ගොනුවක් තෝරාගන්න.</div>
    </div>

    <div class="excel-panel">
      <h3>📈 වසම අනුව ප්‍රතිලාභීන්</h3>
      <div id="excel-division-chart"></div>
    </div>

    <div class="excel-panel">
      <h3>📊 අස්වැසුම කාණ්ඩ අනුව</h3>
      <div id="excel-category-chart"></div>
    </div>

    <div class="excel-panel">
      <h3>🔎 ප්‍රතිලාභී තොරතුරු සොයන්න</h3>
      <input class="excel-search" id="excel-search"
        placeholder="නම / ජා.හැ.අංකය / වසම / ව්‍යාපෘතිය අනුව සොයන්න...">
      <div id="excel-records"></div>
    </div>
  `;

  area.appendChild(host);

  $("excel-preview-button").addEventListener("click", async () => {
    try {
      showExcelMessage("Excel ගොනුව කියවමින් පවතී...");
      const file = $("excel-file").files[0];
      previewRows = await readExcelFile(file);

      if (!previewRows.length) {
        throw new Error("Excel ගොනුවේ දත්ත පේළි හමු වුණේ නැහැ.");
      }

      importedRecords = await getExistingBeneficiaries(db);
      renderPreview();
      showExcelMessage("පෙරදසුන සූදානම්. ආනයනයට පෙර දත්ත පරීක්ෂා කරන්න.");
    } catch (error) {
      console.error(error);
      showExcelMessage(error.message || "Excel ගොනුව කියවීමට නොහැකි වුණා.", true);
    }
  });

  $("excel-search").addEventListener("input", filterRecords);

  if (!excelReady) {
    excelReady = true;
    refreshExcelDashboard(db);
  }
}
