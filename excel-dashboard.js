
/* =========================================================
   SAMURDHI KAMBURUPITIYA
   SECURE EXCEL IMPORT / EXPORT DASHBOARD
   Public Excel data + Private ID data
   Officer ID access approval system
========================================================= */

import {
  collection,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let excelLibraryPromise = null;

const EXCEL_SCRIPT =
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";

const MAIN_ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const MAIN_ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

function isMainAdmin(user) {
  return user?.uid === MAIN_ADMIN_UID &&
    user?.email === MAIN_ADMIN_EMAIL;
}

function isOfficer(user) {
  return user?.uid === OFFICER_UID &&
    user?.email === OFFICER_EMAIL;
}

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
      margin:28px 0 35px;padding:22px;
      border:1px solid #dce9e1;border-radius:18px;
      background:linear-gradient(145deg,#fff,#f4faf6);
      box-shadow:0 8px 28px rgba(15,75,45,.07);
      color:#183b2b;font-family:inherit;
    }
    .sam-excel-heading {
      display:flex;justify-content:space-between;
      align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;
    }
    .sam-excel-heading h2 {margin:0;font-size:21px;color:#075c37}
    .sam-excel-heading p {margin:6px 0 0;color:#63776b;font-size:13px}
    .sam-excel-actions {display:flex;flex-wrap:wrap;gap:9px;margin:14px 0}
    .sam-excel-btn {
      border:0;border-radius:10px;padding:11px 16px;
      background:#087b48;color:white;font-weight:700;
      cursor:pointer;font-size:13px;
    }
    .sam-excel-btn:hover {background:#075c37}
    .sam-excel-btn.secondary {background:#e8f5ed;color:#075c37;border:1px solid #cde5d5}
    .sam-excel-btn.blue {background:#1769aa}
    .sam-excel-btn.orange {background:#a96812}
    .sam-excel-btn:disabled {opacity:.55;cursor:not-allowed}
    .sam-excel-file {
      width:100%;max-width:460px;padding:13px;
      border:1px dashed #80b99a;border-radius:12px;
      background:#f7fcf8;box-sizing:border-box;margin:12px 0;
    }
    .sam-excel-stats {
      display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));
      gap:12px;margin:18px 0;
    }
    .sam-excel-stat {
      background:white;border:1px solid #e0eee5;
      border-radius:13px;padding:16px;min-width:0;
    }
    .sam-excel-stat span {display:block;color:#687c70;font-size:12px;margin-bottom:8px}
    .sam-excel-stat strong {display:block;font-size:25px;color:#087b48;overflow-wrap:anywhere}
    .sam-excel-search {
      width:100%;max-width:420px;padding:11px 13px;
      border:1px solid #cbded1;border-radius:10px;
      box-sizing:border-box;margin:12px 0;font-size:14px;
    }
    .sam-excel-message {
      display:none;margin:13px 0;padding:12px 14px;
      border-radius:10px;font-size:13px;line-height:1.6;
      white-space:pre-wrap;overflow-wrap:anywhere;
    }
    .sam-excel-message.info {display:block;background:#edf5ff;color:#174f80}
    .sam-excel-message.success {display:block;background:#e9f8ef;color:#126139}
    .sam-excel-message.error {display:block;background:#fff0ef;color:#a52b24}
    .sam-excel-message.warning {display:block;background:#fff8e7;color:#79530a}
    .sam-excel-table-wrap {
      width:100%;overflow:auto;border:1px solid #e0eae3;
      border-radius:12px;background:white;margin-top:12px;
    }
    .sam-excel-table {width:100%;min-width:650px;border-collapse:collapse;font-size:13px}
    .sam-excel-table th,.sam-excel-table td {
      padding:11px 12px;text-align:left;border-bottom:1px solid #edf1ee;
      white-space:nowrap;
    }
    .sam-excel-table th {background:#eaf6ee;color:#075c37;font-weight:700;position:sticky;top:0}
    .sam-excel-table tr:hover td {background:#f7fcf8}
    .sam-excel-breakdowns {
      display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
      gap:14px;margin:18px 0;
    }
    .sam-excel-breakdown {
      background:white;border:1px solid #e0eee5;
      border-radius:13px;padding:15px;
    }
    .sam-excel-breakdown h3 {margin:0 0 12px;color:#075c37;font-size:15px}
    .sam-excel-breakdown-item {
      display:flex;justify-content:space-between;gap:12px;
      padding:7px 0;border-bottom:1px solid #eff3f0;font-size:13px;
    }
    .sam-excel-breakdown-item:last-child {border-bottom:0}
    .sam-excel-muted {color:#738278;font-size:12px;line-height:1.6}
    .sam-excel-section-title {color:#075c37;font-size:16px;margin:22px 0 8px}
    .sam-excel-request {
      border:1px solid #e0eee5;background:#fff;border-radius:12px;
      padding:13px;margin:9px 0;display:flex;justify-content:space-between;
      gap:12px;align-items:center;flex-wrap:wrap;
    }
    .sam-excel-request p {margin:4px 0;font-size:13px}
    .sam-excel-status {font-weight:700;color:#087b48}
    @media(max-width:600px) {
      .sam-excel-wrap {padding:14px;margin-top:20px}
      .sam-excel-heading h2 {font-size:18px}
      .sam-excel-btn {flex:1 1 100%}
      .sam-excel-stats {grid-template-columns:repeat(2,minmax(0,1fr))}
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
      cell => String(cell ?? "").trim() !== ""
    ).length;

    if (count >= 2 && count > bestCount) {
      bestCount = count;
      bestIndex = i;
    }
  }

  return bestIndex;
}

/* Detect personal identification-number columns */
function excelIsPrivateIdHeader(header) {
  const value = excelNormalize(header);

  const patterns = [
    "nic", "nicnumber", "nationalidentity",
    "nationalidentitycard", "identitycard",
    "passport", "passportnumber",
    "drivinglicence", "drivinglicense",
    "birthcertificate", "birthcertificatenumber",
    "idnumber", "identitynumber",
    "ජාහැ", "ජාතිකහැඳුනුම්", "හැඳුනුම්පත්අංක",
    "හැඳුනුම්අංක", "ගමන්බලපත්", "විදේශගමන්බලපත්",
    "උප්පැන්නසහතිකඅංක", "රියදුරුබලපත්‍රඅංක"
  ];

  return patterns.some(pattern => value.includes(excelNormalize(pattern)));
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
    "නම", "සම්පූර්ණ නම", "නාමය", "name",
    "full name", "beneficiary name", "title", "subject"
  ]);

  const addressIndex = excelFindHeader(headers, [
    "ලිපිනය", "address", "residential address"
  ]);

  const nicIndex = excelFindHeader(headers, [
    "ජා.හැ.අංක", "ජා.හැ.අංකය",
    "ජාතික හැඳුනුම්පත් අංකය",
    "හැඳුනුම්පත් අංකය", "nic",
    "nic number", "national identity card"
  ]);

  const divisionIndex = excelFindHeader(headers, [
    "වසම", "ග්‍රාම නිලධාරී වසම",
    "ග්‍රාම නිලධාරී කොට්ඨාසය",
    "division", "gn division", "village"
  ]);

  const serialIndex = excelFindHeader(headers, [
    "අනු අංකය", "අංකය", "අනුක්‍රමික අංකය",
    "serial", "no", "number"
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
    const publicData = {};
    const idData = {};
    let hasValue = false;

    headers.forEach((header, index) => {
      const value = excelGetCell(row, index);
      if (value !== "") hasValue = true;

      if (!value) return;

      if (excelIsPrivateIdHeader(header)) {
        idData[header] = value;
      } else {
        publicData[header] = value;
      }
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
      division,
      project: excelGetCell(row, projectIndex),
      category: excelGetCell(row, categoryIndex),

      publicData,
      publicLabels: headers.filter(header => !excelIsPrivateIdHeader(header)),
      idData,
      idLabels: headers.filter(excelIsPrivateIdHeader),

      dataType: "excelRecord",
      sourceFile: fileName,
      sourceRowNumber: rowIndex + 1,
      importKey: excelCreateImportKey(fileName, rowIndex + 1),
      _nicForDuplicateCheck: nic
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

  records.forEach(record => {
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
  return [
    record.name,
    record.title,
    record.address,
    record.division,
    record.project,
    record.category,
    ...Object.values(record.publicData || {})
  ].join(" ").toLowerCase();
}

function excelRenderRecords(container, records, search = "", showIds = false) {
  const body = container.querySelector("#excel-records-body");
  const countLabel = container.querySelector("#excel-filter-count");
  if (!body) return;

  const queryText = search.trim().toLowerCase();

  const filtered = records.filter(record =>
    !queryText || excelRecordSearchText(record).includes(queryText)
  );

  if (countLabel) {
    countLabel.textContent =
      `පෙන්වන වාර්තා: ${filtered.length} / ${records.length}`;
  }

  if (!filtered.length) {
    body.innerHTML = `<tr><td colspan="6">ගැළපෙන වාර්තා හමු නොවීය.</td></tr>`;
    return;
  }

  body.innerHTML = filtered.slice(0, 200).map((record, index) => {
    const idText = showIds
      ? Object.entries(record.idData || {})
          .map(([key, value]) => `${key}: ${value}`)
          .join(" | ")
      : "රහස්‍යයි";

    return `
      <tr>
        <td>${index + 1}</td>
        <td>${excelEscape(record.name || record.title || "-")}</td>
        <td>${excelEscape(record.address || "-")}</td>
        <td>${excelEscape(record.division || "-")}</td>
        <td>${excelEscape(record.project || "-")}</td>
        <td>${excelEscape(idText)}</td>
      </tr>
    `;
  }).join("");

  if (filtered.length > 200) {
    body.innerHTML += `
      <tr><td colspan="6">
        පළමු වාර්තා 200 පමණක් පෙන්වයි. Excel Export මඟින් සියල්ල ලබාගත හැක.
      </td></tr>
    `;
  }
}

function excelRenderDashboard(container, records) {
  const importedRecords = records.filter(record =>
    record.dataType === "excelRecord" ||
    record.dataType === "excelBeneficiary"
  );

  const uniqueDivisions = new Set(
    importedRecords.map(record => String(record.division || "").trim()).filter(Boolean)
  );

  const uniqueProjects = new Set(
    importedRecords.map(record => String(record.project || "").trim()).filter(Boolean)
  );

  const uniqueCategories = new Set(
    importedRecords.map(record => String(record.category || "").trim()).filter(Boolean)
  );

  const stats = container.querySelector("#excel-stats");

  if (stats) {
    stats.innerHTML = `
      <div class="sam-excel-stat"><span>Excel වාර්තා එකතුව</span><strong>${importedRecords.length}</strong></div>
      <div class="sam-excel-stat"><span>වසම් ගණන</span><strong>${uniqueDivisions.size}</strong></div>
      <div class="sam-excel-stat"><span>ව්‍යාපෘති ගණන</span><strong>${uniqueProjects.size}</strong></div>
      <div class="sam-excel-stat"><span>කාණ්ඩ ගණන</span><strong>${uniqueCategories.size}</strong></div>
    `;
  }

  const breakdowns = container.querySelector("#excel-breakdowns");

  if (breakdowns) {
    breakdowns.innerHTML =
      excelRenderBreakdown("වසම් අනුව වාර්තා",
        excelCountValues(importedRecords, record => record.division)) +
      excelRenderBreakdown("ව්‍යාපෘති අනුව වාර්තා",
        excelCountValues(importedRecords, record => record.project)) +
      excelRenderBreakdown("කාණ්ඩ අනුව වාර්තා",
        excelCountValues(importedRecords, record => record.category));
  }

  excelRenderRecords(container, importedRecords);
}

async function excelReadPublicRecords(db, subjectKey) {
  const q = query(
    collection(db, "publicSubjectRecords"),
    where("subjectKey", "==", subjectKey)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function excelReadPrivateRecords(db, subjectKey) {
  const q = query(
    collection(db, "privateExcelIds"),
    where("subjectKey", "==", subjectKey)
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map(item => ({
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

function excelPreparePublicExport(records) {
  return records.map((record, index) => ({
    "අනු අංකය": record.serial || index + 1,
    "නම": record.name || record.title || "",
    "ලිපිනය": record.address || "",
    "වසම": record.division || "",
    "ව්‍යාපෘතිය": record.project || "",
    "කාණ්ඩය": record.category || "",
    ...(record.publicData || {})
  }));
}

function excelPreparePrivateExport(publicRecords, privateRecords) {
  const privateMap = new Map(
    privateRecords.map(record => [record.publicRecordId, record])
  );

  return publicRecords.map((record, index) => {
    const privateRecord = privateMap.get(record.id);
    return {
      "අනු අංකය": record.serial || index + 1,
      "නම": record.name || record.title || "",
      ...(privateRecord?.idData || {})
    };
  });
}

function excelCreateLayout(container, subjectTitle, canSeeIds) {
  container.innerHTML = `
    <section class="sam-excel-wrap">
      <div class="sam-excel-heading">
        <div>
          <h2>📊 Excel දත්ත කළමනාකරණය</h2>
          <p>${excelEscape(subjectTitle)} - Excel Import / Export සහ දත්ත විශ්ලේෂණය</p>
        </div>
      </div>

      <div class="sam-excel-actions">
        <button type="button" class="sam-excel-btn" id="excel-import-button">📥 Excel / CSV Import</button>
        <button type="button" class="sam-excel-btn blue" id="excel-export-button">📤 Excel Export</button>
        <button type="button" class="sam-excel-btn secondary" id="excel-refresh-button">🔄 දත්ත යාවත්කාලීන කරන්න</button>
        <button type="button" class="sam-excel-btn secondary" id="excel-template-button">📄 හිස් Template එක</button>
        ${canSeeIds ? `<button type="button" class="sam-excel-btn orange" id="excel-private-export-button">🔐 ID දත්ත Export</button>` : ""}
      </div>

      <input type="file" id="excel-file-input" class="sam-excel-file"
        accept=".xlsx,.xls,.csv" hidden>

      <div id="excel-message" class="sam-excel-message"></div>

      <p class="sam-excel-muted">
        Excel / CSV ගොනු සහාය දක්වයි. හැඳුනුම් අංක සහිත තීරු වෙනම රහස්‍ය දත්ත ලෙස සුරකිනු ලැබේ.
        මහජනයාට පෙන්වන්නේ හැඳුනුම් අංක රහිත දත්ත පමණි.
      </p>

      <h3 class="sam-excel-section-title">දත්ත සාරාංශය</h3>
      <div class="sam-excel-stats" id="excel-stats">
        <div class="sam-excel-stat"><span>Excel වාර්තා එකතුව</span><strong>0</strong></div>
      </div>

      <h3 class="sam-excel-section-title">දත්ත විශ්ලේෂණය</h3>
      <div class="sam-excel-breakdowns" id="excel-breakdowns"></div>

      <h3 class="sam-excel-section-title">Excel වාර්තා</h3>
      <input type="search" id="excel-record-search" class="sam-excel-search"
        placeholder="නම, ලිපිනය, වසම, ව්‍යාපෘතිය අනුව සොයන්න...">

      <p class="sam-excel-muted" id="excel-filter-count"></p>

      <div class="sam-excel-table-wrap">
        <table class="sam-excel-table">
          <thead>
            <tr>
              <th>#</th><th>නම</th><th>ලිපිනය</th>
              <th>වසම</th><th>ව්‍යාපෘතිය</th><th>හැඳුනුම් අංක</th>
            </tr>
          </thead>
          <tbody id="excel-records-body">
            <tr><td colspan="6">දත්ත ලබාගනිමින්...</td></tr>
          </tbody>
        </table>
      </div>

      <h3 class="sam-excel-section-title">🔐 හැඳුනුම් අංක සඳහා ප්‍රවේශ අවසර</h3>
      <p class="sam-excel-muted" id="excel-id-access-status"></p>
      <div class="sam-excel-actions" id="excel-id-access-actions"></div>
      <div id="excel-access-requests"></div>

      ${canSeeIds ? `
        <h3 class="sam-excel-section-title">පැරණි Excel දත්ත ආරක්ෂිතව මාරු කිරීම</h3>
        <p class="sam-excel-muted">
          පැරණි Subject Collection එකේ ඇති Excel වාර්තා නව Public / Private Collections වෙත මාරු කරයි.
          Main Adminට පමණක් භාවිත කළ හැක.
        </p>
        <button type="button" class="sam-excel-btn orange" id="excel-migrate-button">
          🔄 පැරණි Excel දත්ත මාරු කරන්න
        </button>
      ` : ""}
    </section>
  `;
}

function excelPublicDocument(record, subjectKey, user) {
  return {
    subjectKey,
    serial: record.serial || "",
    name: record.name || "",
    title: record.title || record.name || "",
    address: record.address || "",
    division: record.division || "",
    project: record.project || "",
    category: record.category || "",
    publicData: record.publicData || {},
    publicLabels: record.publicLabels || [],
    dataType: "excelRecord",
    sourceFile: record.sourceFile || "",
    sourceRowNumber: record.sourceRowNumber || 0,
    importKey: record.importKey || "",
    createdAt: serverTimestamp(),
    createdBy: user?.uid || "",
    createdByEmail: user?.email || ""
  };
}

function excelPrivateDocument(record, subjectKey, publicRecordId, user) {
  return {
    subjectKey,
    publicRecordId,
    idData: record.idData || {},
    idLabels: record.idLabels || [],
    createdAt: serverTimestamp(),
    createdBy: user?.uid || "",
    createdByEmail: user?.email || ""
  };
}

async function excelRequestIdAccess(db, user, subjectKey) {
  const requestId = `${user.uid}_${subjectKey}`;

  await setDoc(doc(db, "idAccessRequests", requestId), {
    subjectKey,
    status: "pending",
    requestedBy: user.uid,
    requestedByEmail: user.email || "",
    requestedAt: serverTimestamp()
  });

  return true;
}

async function excelLoadRequests(db, user, subjectKey, container, refresh) {
  const target = container.querySelector("#excel-access-requests");
  if (!target) return;

  target.replaceChildren();

  try {
    let q;

    if (isMainAdmin(user)) {
      q = query(
        collection(db, "idAccessRequests"),
        where("subjectKey", "==", subjectKey)
      );
    } else {
      q = query(
        collection(db, "idAccessRequests"),
        where("requestedBy", "==", user.uid),
        where("subjectKey", "==", subjectKey)
      );
    }

    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      target.textContent = "මෙම විෂයට අදාළ ID ප්‍රවේශ ඉල්ලීම් නොමැත.";
      return;
    }

    snapshot.forEach(item => {
      const data = item.data();
      const row = document.createElement("div");
      row.className = "sam-excel-request";

      const details = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = data.requestedByEmail || data.requestedBy || "නිලධාරියා";
      const status = document.createElement("p");
      status.className = "sam-excel-status";
      status.textContent = data.status === "approved"
        ? "අනුමත කර ඇත"
        : data.status === "pending"
          ? "අනුමැතිය බලාපොරොත්තුවෙන්"
          : "ප්‍රතික්ෂේප කර ඇත";

      details.append(name, status);
      row.appendChild(details);

      if (isMainAdmin(user) && data.status === "pending") {
        const approve = document.createElement("button");
        approve.type = "button";
        approve.className = "sam-excel-btn";
        approve.textContent = "අනුමත කරන්න";

        approve.addEventListener("click", async () => {
          try {
            approve.disabled = true;
            await updateDoc(doc(db, "idAccessRequests", item.id), {
              status: "approved",
              approvedBy: user.uid,
              approvedAt: serverTimestamp()
            });
            excelShowMessage(container, "නිලධාරියාගේ ID ප්‍රවේශ ඉල්ලීම අනුමත කළා.", "success");
            await refresh();
          } catch (error) {
            excelShowMessage(container, "අනුමත කිරීමේ දෝෂය: " + error.message, "error");
            approve.disabled = false;
          }
        });

        row.appendChild(approve);
      }

      target.appendChild(row);
    });
  } catch (error) {
    target.textContent = "ප්‍රවේශ ඉල්ලීම් ලබාගැනීමට නොහැකි විය: " + error.message;
  }
}

async function excelMigrateLegacyRecords(db, user, subjectKey, container) {
  if (!isMainAdmin(user)) {
    throw new Error("මෙම ක්‍රියාව Main Adminට පමණයි.");
  }

  const oldSnapshot = await getDocs(collection(db, subjectKey));

  const legacyRecords = oldSnapshot.docs.filter(item => {
    const data = item.data();
    return data.dataType === "excelRecord" ||
      data.dataType === "excelBeneficiary";
  });

  if (!legacyRecords.length) {
    excelShowMessage(container, "මාරු කිරීමට පැරණි Excel වාර්තා හමු වුණේ නැහැ.", "warning");
    return;
  }

  let migrated = 0;

  for (const oldItem of legacyRecords) {
    const old = oldItem.data();

    const oldExcelData = old.excelData &&
      typeof old.excelData === "object" ? old.excelData : {};

    const publicData = {};
    const idData = {};

    Object.entries(oldExcelData).forEach(([header, value]) => {
      if (!value) return;

      if (excelIsPrivateIdHeader(header)) {
        idData[header] = value;
      } else {
        publicData[header] = value;
      }
    });

    if (old.nic) {
      idData["ජා.හැ.අංක"] = old.nic;
    }

    const publicId = `${subjectKey}__${oldItem.id}`;

    const publicRecord = {
      subjectKey,
      serial: old.serial || "",
      name: old.name || "",
      title: old.title || old.name || "",
      address: old.address || "",
      division: old.division || "",
      project: old.project || "",
      category: old.category || "",
      publicData,
      publicLabels: Object.keys(publicData),
      dataType: "excelRecord",
      sourceFile: old.sourceFile || "",
      sourceRowNumber: old.sourceRowNumber || 0,
      importKey: old.importKey || "",
      createdAt: old.createdAt || serverTimestamp(),
      createdBy: old.createdBy || user.uid,
      createdByEmail: old.createdByEmail || user.email
    };

    await setDoc(doc(db, "publicSubjectRecords", publicId), publicRecord);

    if (Object.keys(idData).length) {
      await setDoc(doc(db, "privateExcelIds", publicId), {
        subjectKey,
        publicRecordId: publicId,
        idData,
        idLabels: Object.keys(idData),
        createdAt: serverTimestamp(),
        createdBy: user.uid,
        createdByEmail: user.email
      });
    }

    // Delete old document only after the new public/private writes succeed.
    await deleteDoc(doc(db, subjectKey, oldItem.id));
    migrated++;
  }

  excelShowMessage(
    container,
    `දත්ත මාරු කිරීම සාර්ථකයි.\nමාරු කළ වාර්තා: ${migrated}\nපැරණි වාර්තා නව ආරක්ෂිත Collections වෙත ගෙන ගියා.`,
    "success"
  );
}

/**
 * Universal Excel Dashboard.
 */
export async function initSubjectExcelDashboard({
  db,
  user,
  subjectKey,
  subjectTitle
}) {
  if (!db || !subjectKey || !user) return;

  const workArea = document.getElementById("admin-work-area");
  if (!workArea) {
    console.warn("admin-work-area element was not found.");
    return;
  }

  const canSeeIds = isMainAdmin(user);
  const isAuthorizedOfficer = isOfficer(user);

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
  excelCreateLayout(panel, subjectTitle || subjectKey, canSeeIds);

  let currentRecords = [];
  let privateRecords = [];
  let hasIdApproval = canSeeIds;

  const accessStatus = panel.querySelector("#excel-id-access-status");
  const accessActions = panel.querySelector("#excel-id-access-actions");

  const refresh = async () => {
    try {
      excelHideMessage(panel);

      const button = panel.querySelector("#excel-refresh-button");
      if (button) button.disabled = true;

      currentRecords = await excelReadPublicRecords(db, subjectKey);

      privateRecords = [];
      hasIdApproval = canSeeIds;

      if (canSeeIds || isAuthorizedOfficer) {
        try {
          privateRecords = await excelReadPrivateRecords(db, subjectKey);
          hasIdApproval = true;
        } catch (error) {
          hasIdApproval = false;
          privateRecords = [];
        }
      }

      excelRenderDashboard(panel, currentRecords);

      if (accessStatus) {
        accessStatus.textContent = canSeeIds
          ? "Main Admin: මෙම විෂයේ රහස්‍ය ID දත්ත වෙත සම්පූර්ණ ප්‍රවේශය ඇත."
          : hasIdApproval
            ? "මෙම විෂයේ ID දත්ත වෙත ඔබට අනුමත ප්‍රවේශය ඇත."
            : "මෙම විෂයේ ID දත්ත බැලීමට Main Admin අනුමැතිය අවශ්‍යයි.";
      }

      if (accessActions) {
        accessActions.replaceChildren();

        if (isAuthorizedOfficer && !hasIdApproval) {
          const requestButton = document.createElement("button");
          requestButton.type = "button";
          requestButton.className = "sam-excel-btn orange";
          requestButton.textContent = "🔐 ID දත්ත බැලීමට අවසර ඉල්ලන්න";

          requestButton.addEventListener("click", async () => {
            try {
              requestButton.disabled = true;
              await excelRequestIdAccess(db, user, subjectKey);
              excelShowMessage(panel, "ඔබගේ ඉල්ලීම Main Admin වෙත යොමු කළා.", "success");
              await excelLoadRequests(db, user, subjectKey, panel, refresh);
            } catch (error) {
              excelShowMessage(panel, "ඉල්ලීම යැවීමට නොහැකි විය: " + error.message, "error");
              requestButton.disabled = false;
            }
          });

          accessActions.appendChild(requestButton);
        }
      }

      await excelLoadRequests(db, user, subjectKey, panel, refresh);

      if (button) button.disabled = false;
      return currentRecords;
    } catch (error) {
      console.error("Excel dashboard refresh error:", error);
      excelShowMessage(panel, "දත්ත ලබාගැනීමේදී දෝෂයක්: " + error.message, "error");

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

  importButton.addEventListener("click", () => fileInput.click());
  refreshButton.addEventListener("click", refresh);

  searchInput.addEventListener("input", () => {
    excelRenderRecords(
      panel,
      currentRecords,
      searchInput.value,
      false
    );
  });

  exportButton.addEventListener("click", async () => {
    try {
      exportButton.disabled = true;
      excelShowMessage(panel, "Excel ගොනුව සකස් කරමින්...", "info");

      const XLSX = await loadExcelLibrary();
      const records = await excelReadPublicRecords(db, subjectKey);

      if (!records.length) {
        excelShowMessage(panel, "Export කිරීමට Excel වාර්තා නැහැ.", "warning");
        return;
      }

      const rows = excelPreparePublicExport(records);

      excelDownloadWorkbook(
        XLSX,
        rows,
        `${excelSafeFileName(subjectTitle || subjectKey)}_Public_Export.xlsx`,
        "Public Data"
      );

      excelShowMessage(
        panel,
        `සාර්ථකයි! මහජන දත්ත වාර්තා ${records.length}ක් Export කළා. ID අංක ඇතුළත් කර නැත.`,
        "success"
      );
    } catch (error) {
      excelShowMessage(panel, "Excel Export දෝෂය: " + error.message, "error");
    } finally {
      exportButton.disabled = false;
    }
  });

  const privateExportButton = panel.querySelector("#excel-private-export-button");

  if (privateExportButton) {
    privateExportButton.addEventListener("click", async () => {
      try {
        privateExportButton.disabled = true;

        if (!canSeeIds && !hasIdApproval) {
          throw new Error("ID දත්ත Export කිරීමට අවසර නැත.");
        }

        const XLSX = await loadExcelLibrary();
        const publicRecords = await excelReadPublicRecords(db, subjectKey);
        const privateData = await excelReadPrivateRecords(db, subjectKey);

        const rows = excelPreparePrivateExport(publicRecords, privateData);

        excelDownloadWorkbook(
          XLSX,
          rows,
          `${excelSafeFileName(subjectTitle || subjectKey)}_PRIVATE_ID.xlsx`,
          "Private IDs"
        );

        excelShowMessage(panel, "රහස්‍ය ID Excel ගොනුව සකස් කළා.", "success");
      } catch (error) {
        excelShowMessage(panel, "ID Export දෝෂය: " + error.message, "error");
      } finally {
        privateExportButton.disabled = false;
      }
    });
  }

  const migrateButton = panel.querySelector("#excel-migrate-button");

  if (migrateButton) {
    migrateButton.addEventListener("click", async () => {
      const confirmed = window.confirm(
        "මෙම විෂයේ පැරණි Excel වාර්තා නව ආරක්ෂිත Collections වෙත මාරු කරන්නද? මාරු කිරීම සාර්ථක වූ පසු පැරණි Excel වාර්තා ඉවත් වේ."
      );

      if (!confirmed) return;

      try {
        migrateButton.disabled = true;
        excelShowMessage(panel, "පැරණි දත්ත මාරු කරමින් පවතී...", "info");
        await excelMigrateLegacyRecords(db, user, subjectKey, panel);
        await refresh();
      } catch (error) {
        console.error(error);
        excelShowMessage(panel, "දත්ත මාරු කිරීමේ දෝෂය: " + error.message, "error");
      } finally {
        migrateButton.disabled = false;
      }
    });
  }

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

      excelShowMessage(panel, "Template Excel ගොනුව සකස් කළා.", "success");
    } catch (error) {
      excelShowMessage(panel, error.message, "error");
    }
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    try {
      importButton.disabled = true;
      excelShowMessage(panel, "ගොනුව පරීක්ෂා කරමින්...", "info");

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

      const existing = await excelReadPublicRecords(db, subjectKey);

      const existingImportKeys = new Set(
        existing.map(record => record.importKey).filter(Boolean)
      );

      const existingNicSet = new Set();

      // Compare NIC values from private records only when access is authorized.
      if (canSeeIds || hasIdApproval) {
        try {
          const privateExisting = await excelReadPrivateRecords(db, subjectKey);
          privateExisting.forEach(record => {
            Object.values(record.idData || {}).forEach(value => {
              const normalized = excelNormalizeNic(value);
              if (normalized) existingNicSet.add(normalized);
            });
          });
        } catch (error) {
          console.warn("Private duplicate check unavailable:", error);
        }
      }

      const fileNicSet = new Set();
      const fileImportKeys = new Set();
      const toImport = [];

      let duplicateNicCount = 0;
      let duplicateFileNicCount = 0;
      let duplicateImportKeyCount = 0;
      let blankNicCount = 0;

      for (const record of parsed.records) {
        const importKey = record.importKey;

        if (existingImportKeys.has(importKey) || fileImportKeys.has(importKey)) {
          duplicateImportKeyCount++;
          continue;
        }

        fileImportKeys.add(importKey);

        const nic = excelNormalizeNic(record._nicForDuplicateCheck);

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
          `අලුතින් ඇතුළත් කිරීමට වාර්තා නැහැ.\nDuplicate වාර්තා: ${
            duplicateNicCount + duplicateFileNicCount + duplicateImportKeyCount
          }`,
          "warning"
        );
        return;
      }

      let savedCount = 0;

      for (const record of toImport) {
        const publicRef = await addDoc(
          collection(db, "publicSubjectRecords"),
          excelPublicDocument(record, subjectKey, user)
        );

        if (Object.keys(record.idData || {}).length) {
          await setDoc(
            doc(db, "privateExcelIds", publicRef.id),
            excelPrivateDocument(record, subjectKey, publicRef.id, user)
          );
        }

        savedCount++;
      }

      await refresh();

      const duplicateTotal =
        duplicateNicCount + duplicateFileNicCount + duplicateImportKeyCount;

      excelShowMessage(
        panel,
        `Import සාර්ථකයි!\n` +
        `අලුතින් ඇතුළත් කළ වාර්තා: ${savedCount}\n` +
        `Duplicate නිසා මඟහැරුණු වාර්තා: ${duplicateTotal}\n` +
        `NIC අංකය හිස් වාර්තා: ${blankNicCount}\n\n` +
        `හැඳුනුම් අංක වෙනම රහස්‍ය Collection එකක සුරකිනු ලැබුවා.`,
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
