/* =========================================================
   SAMURDHI KAMBURUPITIYA
   UNIVERSAL EXCEL IMPORT / EXPORT DASHBOARD
   Works with existing and dynamically added subjects
   Supports XLSX / XLS / CSV
========================================================= */

import {
  collection,
  getDocs,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let excelLibraryPromise = null;

const EXCEL_SCRIPT =
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";

function loadExcelLibrary() {
  if (window.XLSX) return Promise.resolve(window.XLSX);

  if (excelLibraryPromise) return excelLibraryPromise;

  excelLibraryPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[data-samurdhi-xlsx="true"]'
    );

    if (existing) {
      existing.addEventListener("load", () => resolve(window.XLSX), {
        once: true
      });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = EXCEL_SCRIPT;
    script.async = true;
    script.dataset.samurdhiXlsx = "true";

    script.onload = () => {
      if (window.XLSX) resolve(window.XLSX);
      else reject(new Error("Excel library එක load වුණේ නැහැ."));
    };

    script.onerror = () =>
      reject(new Error("Excel library එක ලබාගැනීමට නොහැකියි."));

    document.head.appendChild(script);
  });

  return excelLibraryPromise;
}

const excelEscape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);

const excelNormalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[._\-:/\\]/g, "");

const excelNormalizeNic = (value) =>
  String(value ?? "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/-/g, "")
    .trim();

function excelFindHeader(headers, possibleNames) {
  const normalized = headers.map(excelNormalize);

  for (const name of possibleNames) {
    const index = normalized.indexOf(excelNormalize(name));
    if (index !== -1) return index;
  }

  return -1;
}

function excelSafeFileName(value) {
  return String(value || "subject")
    .replace(/[^\w\u0D80-\u0DFF-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function excelShowMessage(container, message, type = "info") {
  const output = container.querySelector("#excel-message");
  if (!output) return;

  output.className = `sam-excel-message ${type}`;
  output.textContent = message;
  output.style.display = "block";
}

function excelHideMessage(container) {
  const output = container.querySelector("#excel-message");
  if (output) output.style.display = "none";
}

function excelInjectStyles() {
  if (document.getElementById("sam-excel-dashboard-styles")) return;

  const style = document.createElement("style");
  style.id = "sam-excel-dashboard-styles";

  style.textContent = `
    .sam-excel-wrap {
      margin: 28px 0 35px;
      padding: 22px;
      border: 1px solid #dce9e1;
      border-radius: 18px;
      background: linear-gradient(145deg,#ffffff,#f4faf6);
      box-shadow: 0 8px 28px rgba(15,75,45,.07);
      color: #183b2b;
      font-family: inherit;
    }

    .sam-excel-heading {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:14px;
      flex-wrap:wrap;
      margin-bottom:18px;
    }

    .sam-excel-heading h2 {
      margin:0;
      font-size:21px;
      color:#075c37;
    }

    .sam-excel-heading p {
      margin:6px 0 0;
      color:#63776b;
      font-size:13px;
    }

    .sam-excel-actions {
      display:flex;
      flex-wrap:wrap;
      gap:9px;
      margin:14px 0;
    }

    .sam-excel-btn {
      border:0;
      border-radius:10px;
      padding:11px 16px;
      background:#087b48;
      color:white;
      font-weight:700;
      cursor:pointer;
      font-size:13px;
      transition:.2s ease;
    }

    .sam-excel-btn:hover {
      background:#075c37;
      transform:translateY(-1px);
    }

    .sam-excel-btn.secondary {
      background:#e8f5ed;
      color:#075c37;
      border:1px solid #cde5d5;
    }

    .sam-excel-btn.blue {
      background:#1769aa;
    }

    .sam-excel-btn:disabled {
      opacity:.55;
      cursor:not-allowed;
      transform:none;
    }

    .sam-excel-file {
      display:block;
      width:100%;
      max-width:460px;
      padding:13px;
      border:1px dashed #80b99a;
      border-radius:12px;
      background:#f7fcf8;
      box-sizing:border-box;
      margin:12px 0;
    }

    .sam-excel-stats {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
      gap:12px;
      margin:18px 0;
    }

    .sam-excel-stat {
      background:white;
      border:1px solid #e0eee5;
      border-radius:13px;
      padding:16px;
      min-width:0;
    }

    .sam-excel-stat span {
      display:block;
      color:#687c70;
      font-size:12px;
      margin-bottom:8px;
    }

    .sam-excel-stat strong {
      display:block;
      font-size:25px;
      color:#087b48;
      overflow-wrap:anywhere;
    }

    .sam-excel-search {
      width:100%;
      max-width:420px;
      padding:11px 13px;
      border:1px solid #cbded1;
      border-radius:10px;
      box-sizing:border-box;
      margin:12px 0;
      font-size:14px;
    }

    .sam-excel-message {
      display:none;
      margin:13px 0;
      padding:12px 14px;
      border-radius:10px;
      font-size:13px;
      line-height:1.6;
      overflow-wrap:anywhere;
    }

    .sam-excel-message.info {
      display:block;
      background:#edf5ff;
      color:#174f80;
    }

    .sam-excel-message.success {
      display:block;
      background:#e9f8ef;
      color:#126139;
    }

    .sam-excel-message.error {
      display:block;
      background:#fff0ef;
      color:#a52b24;
    }

    .sam-excel-message.warning {
      display:block;
      background:#fff8e7;
      color:#79530a;
    }

    .sam-excel-table-wrap {
      width:100%;
      overflow:auto;
      border:1px solid #e0eae3;
      border-radius:12px;
      background:white;
      margin-top:12px;
    }

    .sam-excel-table {
      width:100%;
      min-width:650px;
      border-collapse:collapse;
      font-size:13px;
    }

    .sam-excel-table th,
    .sam-excel-table td {
      padding:11px 12px;
      text-align:left;
      border-bottom:1px solid #edf1ee;
      white-space:nowrap;
    }

    .sam-excel-table th {
      background:#eaf6ee;
      color:#075c37;
      font-weight:700;
      position:sticky;
      top:0;
    }

    .sam-excel-table tr:hover td {
      background:#f7fcf8;
    }

    .sam-excel-breakdowns {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
      gap:14px;
      margin:18px 0;
    }

    .sam-excel-breakdown {
      background:white;
      border:1px solid #e0eee5;
      border-radius:13px;
      padding:15px;
    }

    .sam-excel-breakdown h3 {
      margin:0 0 12px;
      color:#075c37;
      font-size:15px;
    }

    .sam-excel-breakdown-item {
      display:flex;
      justify-content:space-between;
      gap:12px;
      padding:7px 0;
      border-bottom:1px solid #eff3f0;
      font-size:13px;
    }

    .sam-excel-breakdown-item:last-child {
      border-bottom:0;
    }

    .sam-excel-muted {
      color:#738278;
      font-size:12px;
      line-height:1.6;
    }

    .sam-excel-section-title {
      color:#075c37;
      font-size:16px;
      margin:22px 0 8px;
    }

    .sam-excel-progress {
      height:8px;
      border-radius:20px;
      background:#e8f0eb;
      overflow:hidden;
      margin-top:8px;
    }

    .sam-excel-progress > div {
      height:100%;
      background:linear-gradient(90deg,#087b48,#38b878);
      width:0;
      transition:width .25s ease;
    }

    @media(max-width:600px) {
      .sam-excel-wrap {
        padding:14px;
        margin-top:20px;
      }
      .sam-excel-heading h2 {
        font-size:18px;
      }
      .sam-excel-btn {
        flex:1 1 100%;
      }
      .sam-excel-stats {
        grid-template-columns:repeat(2,minmax(0,1fr));
      }
    }
  `;

  document.head.appendChild(style);
}

function excelGetCell(row, index) {
  if (index < 0) return "";
  return row[index] === undefined || row[index] === null
    ? ""
    : String(row[index]).trim();
}

function excelCreateImportKey(fileName, rowNumber) {
  return `${String(fileName).trim().toLowerCase()}__row_${rowNumber}`;
}

function excelGetHeaderRow(matrix) {
  let bestIndex = -1;
  let bestCount = 0;

  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const row = matrix[i] || [];
    const count = row.filter(
      (cell) => String(cell ?? "").trim() !== ""
    ).length;

    if (count >= 2 && count > bestCount) {
      bestCount = count;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function excelMapRows(matrix, fileName) {
  const headerIndex = excelGetHeaderRow(matrix);

  if (headerIndex < 0) {
    throw new Error("Excel ගොනුවේ column headings සොයාගත නොහැක.");
  }

  const headers = (matrix[headerIndex] || []).map((header, index) => {
    const text = String(header ?? "").trim();
    return text || `Column_${index + 1}`;
  });

  const nameIndex = excelFindHeader(headers, [
    "නම", "සම්පූර්ණ නම", "නාමය", "name", "full name", "beneficiary name",
    "title", "subject"
  ]);

  const addressIndex = excelFindHeader(headers, [
    "ලිපිනය", "address", "residential address"
  ]);

  const nicIndex = excelFindHeader(headers, [
    "ජා.හැ.අංක", "ජා.හැ.අංකය", "ජාතික හැඳුනුම්පත් අංකය",
    "හැඳුනුම්පත් අංකය", "nic", "nic number", "national identity card"
  ]);

  const divisionIndex = excelFindHeader(headers, [
    "වසම", "ග්‍රාම නිලධාරී වසම", "ග්‍රාම නිලධාරී කොට්ඨාසය",
    "division", "gn division", "village"
  ]);

  const serialIndex = excelFindHeader(headers, [
    "අනු අංකය", "අංකය", "අනුक्रमික අංකය", "serial", "no", "number"
  ]);

  const projectIndex = excelFindHeader(headers, [
    "ව්‍යාපෘතිය", "project", "project name"
  ]);

  const categoryIndex = excelFindHeader(headers, [
    "අස්වැසුම කාණ්ඩය", "කාණ්ඩය", "category", "type", "group"
  ]);

  const records = [];

  for (let rowIndex = headerIndex + 1; rowIndex < matrix.length; rowIndex++) {
    const row = matrix[rowIndex] || [];
    const excelData = {};
    let hasValue = false;

    headers.forEach((header, index) => {
      const value = excelGetCell(row, index);
      if (value !== "") hasValue = true;
      excelData[header] = value;
    });

    if (!hasValue) continue;

    const name = excelGetCell(row, nameIndex);
    const address = excelGetCell(row, addressIndex);
    const nic = excelGetCell(row, nicIndex);
    const division = excelGetCell(row, divisionIndex);

    records.push({
      serial: excelGetCell(row, serialIndex),
      name,
      title: name || excelGetCell(row, serialIndex) || `වාර්තාව ${rowIndex}`,
      address,
      nic,
      division,
      project: excelGetCell(row, projectIndex),
      category: excelGetCell(row, categoryIndex),
      excelData,
      excelHeaders: headers,
      dataType: "excelRecord",
      sourceFile: fileName,
      sourceRowNumber: rowIndex + 1,
      importKey: excelCreateImportKey(fileName, rowIndex + 1)
    });
  }

  return {
    headers,
    records,
    headerRowNumber: headerIndex + 1
  };
}

function excelCountValues(records, getter) {
  const counts = new Map();

  records.forEach((record) => {
    const value = String(getter(record) || "").trim();
    if (!value) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });

  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function excelRenderBreakdown(title, entries) {
  const visible = entries.slice(0, 8);

  return `
    <div class="sam-excel-breakdown">
      <h3>${excelEscape(title)}</h3>
      ${
        visible.length
          ? visible.map(([name, count]) => `
              <div class="sam-excel-breakdown-item">
                <span>${excelEscape(name)}</span>
                <strong>${count}</strong>
              </div>
            `).join("")
          : `<div class="sam-excel-muted">දත්ත නොමැත</div>`
      }
      ${
        entries.length > 8
          ? `<p class="sam-excel-muted">තවත් ${entries.length - 8} කාණ්ඩ ඇත.</p>`
          : ""
      }
    </div>
  `;
}

function excelRecordSearchText(record) {
  const values = [
    record.name,
    record.title,
    record.address,
    record.nic,
    record.division,
    record.project,
    record.category,
    ...Object.values(record.excelData || {})
  ];

  return values.join(" ").toLowerCase();
}

function excelRenderRecords(container, records, search = "") {
  const body = container.querySelector("#excel-records-body");
  const countLabel = container.querySelector("#excel-filter-count");

  if (!body) return;

  const query = search.trim().toLowerCase();

  const filtered = records.filter((record) =>
    !query || excelRecordSearchText(record).includes(query)
  );

  if (countLabel) {
    countLabel.textContent = `පෙන්වන වාර්තා: ${filtered.length} / ${records.length}`;
  }

  if (!filtered.length) {
    body.innerHTML = `
      <tr><td colspan="5">ගැළපෙන වාර්තා හමු නොවීය.</td></tr>
    `;
    return;
  }

  body.innerHTML = filtered.slice(0, 200).map((record, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${excelEscape(record.name || record.title || "-")}</td>
      <td>${excelEscape(record.nic || "-")}</td>
      <td>${excelEscape(record.address || "-")}</td>
      <td>${excelEscape(record.division || "-")}</td>
    </tr>
  `).join("");

  if (filtered.length > 200) {
    body.innerHTML += `
      <tr>
        <td colspan="5">
          පළමු වාර්තා 200 පමණක් මෙහි පෙන්වයි. Excel Export මඟින් සියල්ල ලබාගත හැක.
        </td>
      </tr>
    `;
  }
}

function excelRenderDashboard(container, records) {
  const importedRecords = records.filter((record) =>
    record.dataType === "excelRecord" ||
    record.dataType === "excelBeneficiary"
  );

  const uniqueDivisions = new Set(
    importedRecords.map((record) => String(record.division || "").trim())
      .filter(Boolean)
  );

  const uniqueProjects = new Set(
    importedRecords.map((record) => String(record.project || "").trim())
      .filter(Boolean)
  );

  const uniqueCategories = new Set(
    importedRecords.map((record) => String(record.category || "").trim())
      .filter(Boolean)
  );

  const stats = container.querySelector("#excel-stats");
  if (stats) {
    stats.innerHTML = `
      <div class="sam-excel-stat">
        <span>Excel වාර්තා එකතුව</span>
        <strong>${importedRecords.length}</strong>
      </div>
      <div class="sam-excel-stat">
        <span>වසම් ගණන</span>
        <strong>${uniqueDivisions.size}</strong>
      </div>
      <div class="sam-excel-stat">
        <span>ව්‍යාපෘති ගණන</span>
        <strong>${uniqueProjects.size}</strong>
      </div>
      <div class="sam-excel-stat">
        <span>කාණ්ඩ ගණන</span>
        <strong>${uniqueCategories.size}</strong>
      </div>
    `;
  }

  const breakdowns = container.querySelector("#excel-breakdowns");
  if (breakdowns) {
    breakdowns.innerHTML =
      excelRenderBreakdown(
        "වසම් අනුව වාර්තා",
        excelCountValues(importedRecords, (r) => r.division)
      ) +
      excelRenderBreakdown(
        "ව්‍යාපෘති අනුව වාර්තා",
        excelCountValues(importedRecords, (r) => r.project)
      ) +
      excelRenderBreakdown(
        "කාණ්ඩ අනුව වාර්තා",
        excelCountValues(importedRecords, (r) => r.category)
      );
  }

  excelRenderRecords(container, importedRecords);
}

async function excelReadSubjectData(db, subjectKey) {
  const snapshot = await getDocs(collection(db, subjectKey));

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data()
  }));
}

function excelDownloadWorkbook(XLSX, rows, fileName, sheetName = "Data") {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    String(sheetName).slice(0, 31) || "Data"
  );

  XLSX.writeFile(workbook, fileName);
}

function excelPrepareExport(records) {
  return records.map((record, index) => {
    const original = record.excelData &&
      typeof record.excelData === "object"
      ? { ...record.excelData }
      : {};

    return {
      "අනු අංකය": record.serial || index + 1,
      "නම": record.name || record.title || "",
      "ලිපිනය": record.address || "",
      "වසම": record.division || "",
      "ජා.හැ.අංක": record.nic || "",
      "ව්‍යාපෘතිය": record.project || "",
      "කාණ්ඩය": record.category || "",
      ...original
    };
  });
}

function excelCreateLayout(container, subjectTitle) {
  container.innerHTML = `
    <section class="sam-excel-wrap">
      <div class="sam-excel-heading">
        <div>
          <h2>📊 Excel දත්ත කළමනාකරණය</h2>
          <p>${excelEscape(subjectTitle)} - Excel Import / Export සහ දත්ත විශ්ලේෂණය</p>
        </div>
      </div>

      <div class="sam-excel-actions">
        <button type="button" class="sam-excel-btn" id="excel-import-button">
          📥 Excel / CSV Import
        </button>
        <button type="button" class="sam-excel-btn blue" id="excel-export-button">
          📤 Excel Export
        </button>
        <button type="button" class="sam-excel-btn secondary" id="excel-refresh-button">
          🔄 දත්ත යාවත්කාලීන කරන්න
        </button>
        <button type="button" class="sam-excel-btn secondary" id="excel-template-button">
          📄 හිස් Template එක
        </button>
      </div>

      <input
        type="file"
        id="excel-file-input"
        class="sam-excel-file"
        accept=".xlsx,.xls,.csv"
        hidden
      >

      <div id="excel-message" class="sam-excel-message"></div>

      <p class="sam-excel-muted">
        සහාය දක්වන ගොනු: .xlsx, .xls, .csv.
        Excel ගොනුවේ පළමු සුදුසු පේළිය column headings ලෙස හඳුනාගැනේ.
        NIC අංකයක් නොමැති වාර්තාද ඇතුළත් කළ හැක.
      </p>

      <h3 class="sam-excel-section-title">දත්ත සාරාංශය</h3>
      <div class="sam-excel-stats" id="excel-stats">
        <div class="sam-excel-stat"><span>Excel වාර්තා එකතුව</span><strong>0</strong></div>
      </div>

      <h3 class="sam-excel-section-title">දත්ත විශ්ලේෂණය</h3>
      <div class="sam-excel-breakdowns" id="excel-breakdowns"></div>

      <h3 class="sam-excel-section-title">Excel වාර්තා</h3>
      <input
        type="search"
        id="excel-record-search"
        class="sam-excel-search"
        placeholder="නම, ලිපිනය, NIC, වසම අනුව සොයන්න..."
      >

      <p class="sam-excel-muted" id="excel-filter-count"></p>

      <div class="sam-excel-table-wrap">
        <table class="sam-excel-table">
          <thead>
            <tr>
              <th>#</th>
              <th>නම</th>
              <th>ජා.හැ.අංකය</th>
              <th>ලිපිනය</th>
              <th>වසම</th>
            </tr>
          </thead>
          <tbody id="excel-records-body">
            <tr><td colspan="5">දත්ත ලබාගනිමින්...</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/**
 * Universal Excel Dashboard.
 * Call this from admin.js after rendering any subject page.
 *
 * initSubjectExcelDashboard({
 *   db,
 *   user: currentUser,
 *   subjectKey: key,
 *   subjectTitle: subjectNames[key]
 * });
 */
export async function initSubjectExcelDashboard({
  db,
  user,
  subjectKey,
  subjectTitle
}) {
  if (!db || !subjectKey) return;

  const workArea = document.getElementById("admin-work-area");
  if (!workArea) {
    console.warn("admin-work-area element was not found.");
    return;
  }

  excelInjectStyles();

  let panel = document.getElementById("universal-excel-dashboard");

  if (!panel) {
    panel = document.createElement("div");
    panel.id = "universal-excel-dashboard";
    workArea.appendChild(panel);
  } else if (panel.parentElement !== workArea) {
    workArea.appendChild(panel);
  }

  panel.dataset.subjectKey = subjectKey;

  excelCreateLayout(panel, subjectTitle || subjectKey);

  let currentRecords = [];

  const refresh = async () => {
    try {
      excelHideMessage(panel);

      const button = panel.querySelector("#excel-refresh-button");
      if (button) button.disabled = true;

      currentRecords = await excelReadSubjectData(db, subjectKey);

      excelRenderDashboard(panel, currentRecords);

      if (button) button.disabled = false;

      return currentRecords;
    } catch (error) {
      console.error("Excel dashboard refresh error:", error);
      excelShowMessage(
        panel,
        "දත්ත ලබාගැනීමේදී දෝෂයක් ඇතිවුණා: " + error.message,
        "error"
      );

      const button = panel.querySelector("#excel-refresh-button");
      if (button) button.disabled = false;

      return [];
    }
  };

  const fileInput = panel.querySelector("#excel-file-input");
  const importButton = panel.querySelector("#excel-import-button");
  const exportButton = panel.querySelector("#excel-export-button");
  const refreshButton = panel.querySelector("#excel-refresh-button");
  const templateButton = panel.querySelector("#excel-template-button");
  const searchInput = panel.querySelector("#excel-record-search");

  importButton.addEventListener("click", () => {
    fileInput.click();
  });

  refreshButton.addEventListener("click", refresh);

  searchInput.addEventListener("input", () => {
    const importedRecords = currentRecords.filter((record) =>
      record.dataType === "excelRecord" ||
      record.dataType === "excelBeneficiary"
    );

    excelRenderRecords(
      panel,
      importedRecords,
      searchInput.value
    );
  });

  exportButton.addEventListener("click", async () => {
    try {
      exportButton.disabled = true;
      excelShowMessage(panel, "Excel ගොනුව සකස් කරමින්...", "info");

      const XLSX = await loadExcelLibrary();
      const records = await excelReadSubjectData(db, subjectKey);

      const exportRecords = records.filter((record) =>
        record.dataType === "excelRecord" ||
        record.dataType === "excelBeneficiary"
      );

      if (!exportRecords.length) {
        excelShowMessage(
          panel,
          "Export කිරීමට Excel වාර්තා නැහැ.",
          "warning"
        );
        return;
      }

      const rows = excelPrepareExport(exportRecords);
      const fileName =
        `${excelSafeFileName(subjectTitle || subjectKey)}_Export.xlsx`;

      excelDownloadWorkbook(XLSX, rows, fileName, "Samurdhi Data");

      excelShowMessage(
        panel,
        `සාර්ථකයි! වාර්තා ${exportRecords.length}ක් Excel ගොනුවට ඇතුළත් කළා.`,
        "success"
      );
    } catch (error) {
      console.error(error);
      excelShowMessage(
        panel,
        "Excel Export කිරීමේදී දෝෂයක්: " + error.message,
        "error"
      );
    } finally {
      exportButton.disabled = false;
    }
  });

  templateButton.addEventListener("click", async () => {
    try {
      const XLSX = await loadExcelLibrary();

      const rows = [{
        "අනු අංකය": "1",
        "නම": "උදාහරණ නම",
        "ලිපිනය": "උදාහරණ ලිපිනය",
        "වසම": "උදාහරණ වසම",
        "ජා.හැ.අංක": "",
        "ව්‍යාපෘතිය": "",
        "කාණ්ඩය": ""
      }];

      excelDownloadWorkbook(
        XLSX,
        rows,
        `${excelSafeFileName(subjectTitle || subjectKey)}_Template.xlsx`,
        "Template"
      );

      excelShowMessage(
        panel,
        "Template Excel ගොනුව සකස් කළා.",
        "success"
      );
    } catch (error) {
      excelShowMessage(panel, error.message, "error");
    }
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    try {
      importButton.disabled = true;
      excelShowMessage(
        panel,
        "ගොනුව පරීක්ෂා කරමින්... කරුණාකර රැඳී සිටින්න.",
        "info"
      );

      const XLSX = await loadExcelLibrary();
      const buffer = await file.arrayBuffer();

      const workbook = XLSX.read(buffer, {
        type: "array",
        raw: false,
        cellDates: false
      });

      const firstSheetName = workbook.SheetNames[0];

      if (!firstSheetName) {
        throw new Error("Excel ගොනුවේ Sheet එකක් හමු වුණේ නැහැ.");
      }

      const worksheet = workbook.Sheets[firstSheetName];

      const matrix = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: "",
        raw: false,
        blankrows: false
      });

      const parsed = excelMapRows(matrix, file.name);

      if (!parsed.records.length) {
        throw new Error("ඇතුළත් කිරීමට දත්ත පේළි හමු වුණේ නැහැ.");
      }

      excelShowMessage(
        panel,
        `ගොනුවේ දත්ත පේළි ${parsed.records.length}ක් හමු වුණා. Duplicate පරීක්ෂා කරමින්...`,
        "info"
      );

      const existing = await excelReadSubjectData(db, subjectKey);

      const existingNicSet = new Set(
        existing
          .filter((record) =>
            record.dataType === "excelRecord" ||
            record.dataType === "excelBeneficiary"
          )
          .map((record) => excelNormalizeNic(record.nic))
          .filter(Boolean)
      );

      const existingImportKeys = new Set(
        existing
          .map((record) => record.importKey)
          .filter(Boolean)
      );

      const fileNicSet = new Set();
      const fileImportKeys = new Set();

      const toImport = [];
      let duplicateNicCount = 0;
      let duplicateFileNicCount = 0;
      let duplicateImportKeyCount = 0;
      let blankNicCount = 0;

      for (const record of parsed.records) {
        const importKey = record.importKey;

        if (
          existingImportKeys.has(importKey) ||
          fileImportKeys.has(importKey)
        ) {
          duplicateImportKeyCount++;
          continue;
        }

        fileImportKeys.add(importKey);

        const nic = excelNormalizeNic(record.nic);

        if (!nic) {
          blankNicCount++;
          toImport.push(record);
          continue;
        }

        if (existingNicSet.has(nic)) {
          duplicateNicCount++;
          continue;
        }

        if (fileNicSet.has(nic)) {
          duplicateFileNicCount++;
          continue;
        }

        fileNicSet.add(nic);
        toImport.push(record);
      }

      if (!toImport.length) {
        excelShowMessage(
          panel,
          `අලුතින් ඇතුළත් කිරීමට වාර්තා නැහැ. දැනටමත් තිබූ / Duplicate වාර්තා: ${
            duplicateNicCount +
            duplicateFileNicCount +
            duplicateImportKeyCount
          }`,
          "warning"
        );
        return;
      }

      let savedCount = 0;

      for (const record of toImport) {
        await addDoc(collection(db, subjectKey), {
          ...record,
          createdBy: user?.uid || "",
          createdByEmail: user?.email || "",
          createdAt: serverTimestamp()
        });

        savedCount++;
      }

      await refresh();

      const duplicateTotal =
        duplicateNicCount +
        duplicateFileNicCount +
        duplicateImportKeyCount;

      excelShowMessage(
        panel,
        `Import සාර්ථකයි!\n` +
        `අලුතින් ඇතුළත් කළ වාර්තා: ${savedCount}\n` +
        `Duplicate නිසා මඟහැරුණු වාර්තා: ${duplicateTotal}\n` +
        `NIC අංකය හිස් වාර්තා: ${blankNicCount}\n\n` +
        `සටහන: NIC අංකය හිස් වාර්තා සඳහා NIC duplicate පරීක්ෂාව කළ නොහැකියි.`,
        "success"
      );
    } catch (error) {
      console.error("Excel import error:", error);

      excelShowMessage(
        panel,
        "Import කිරීමේදී දෝෂයක් ඇතිවුණා: " + error.message,
        "error"
      );
    } finally {
      importButton.disabled = false;
      fileInput.value = "";
    }
  });

  await refresh();
}
