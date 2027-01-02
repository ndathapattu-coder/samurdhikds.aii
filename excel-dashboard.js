
/* =========================================================
   SAMURDHI KAMBURUPITIYA
   EXCEL IMPORT / EXPORT / PUBLIC DATA DASHBOARD
   Public: all ordinary Excel data
   Private: ID numbers and phone numbers only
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
  serverTimestamp,
  deleteField
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const MAIN_ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";

let excelLibraryPromise = null;

const EXCEL_SCRIPT =
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";

function loadExcelLibrary() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (excelLibraryPromise) return excelLibraryPromise;

  excelLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = EXCEL_SCRIPT;
    script.async = true;

    script.onload = () => window.XLSX
      ? resolve(window.XLSX)
      : reject(new Error("Excel library එක load වුණේ නැහැ."));

    script.onerror = () =>
      reject(new Error("Excel library එක ලබාගත නොහැක."));

    document.head.appendChild(script);
  });

  return excelLibraryPromise;
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#039;"
}[ch]));

const norm = value => String(value ?? "")
  .trim()
  .toLowerCase()
  .replace(/\s+/g, "")
  .replace(/[._\-:/\\]/g, "");

const normId = value => String(value ?? "")
  .toUpperCase()
  .replace(/\s+/g, "")
  .replace(/-/g, "")
  .trim();

const safeFileName = value => String(value || "subject")
  .replace(/[^\w\u0D80-\u0DFF-]+/g, "_")
  .replace(/^_+|_+$/g, "");

function findHeader(headers, names) {
  const normalized = headers.map(norm);

  for (const name of names) {
    const index = normalized.indexOf(norm(name));
    if (index !== -1) return index;
  }

  return -1;
}

/* ID සහ දුරකථන අංක පමණක් Private කරයි. */
function isPrivateHeader(header) {
  const h = norm(header);

  const idPattern =
    /^(id|idno|idnumber|nic|nicno|nicnumber|nationalid|nationalidentity|identitycard|identitynumber|personalid|beneficiaryid|memberid|householdid|samurdhiid|ජාහැ|ජාතිකහැඳුනුම්පත්අංකය|හැඳුනුම්පත්අංකය|හැදුනුම්පත්අංකය|සමෘද්ධිඅංක)$/;

  const phonePattern =
    /^(phone|phoneno|phonenumber|mobile|mobileno|mobilenumber|contact|contactno|contactnumber|telephone|telno|whatsapp|whatsappno|ජංගමදුරකථනඅංකය|දුරකථනඅංකය|දුරකථනඅංක|දුරකථනය|දුරකථන|දුරකථනඅංකය|ජංගමඅංකය|දුරකථනඅංකය)$/;

  return idPattern.test(h) || phonePattern.test(h);
}

function message(panel, text, type = "info") {
  const el = panel.querySelector("#excel-message");
  if (!el) return;

  el.className = `sam-excel-message ${type}`;
  el.textContent = text;
  el.style.display = "block";
}

function hideMessage(panel) {
  const el = panel.querySelector("#excel-message");
  if (el) el.style.display = "none";
}

function injectStyles() {
  if (document.getElementById("sam-excel-dashboard-styles")) return;

  const style = document.createElement("style");
  style.id = "sam-excel-dashboard-styles";

  style.textContent = `
    .sam-excel-wrap{
      margin:20px 0;padding:20px;border:1px solid #dce9e1;
      border-radius:15px;background:#fff;color:#183b2b
    }
    .sam-excel-heading{margin-bottom:15px}
    .sam-excel-heading h2{margin:0;font-size:21px;color:#075c37}
    .sam-excel-heading p,.sam-excel-muted{
      color:#687c70;font-size:13px;line-height:1.6
    }
    .sam-excel-actions{
      display:flex;flex-wrap:wrap;gap:9px;margin:14px 0
    }
    .sam-excel-btn{
      border:0;border-radius:9px;padding:10px 14px;
      background:#087b48;color:white;font-weight:700;
      cursor:pointer;font-size:13px
    }
    .sam-excel-btn:hover{background:#075c37}
    .sam-excel-btn.secondary{
      background:#e8f5ed;color:#075c37;
      border:1px solid #cde5d5
    }
    .sam-excel-btn.blue{background:#1769aa}
    .sam-excel-btn.warning{background:#a75a12}
    .sam-excel-btn:disabled{opacity:.55;cursor:not-allowed}
    .sam-excel-file{display:none}
    .sam-excel-stats{
      display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));
      gap:12px;margin:18px 0
    }
    .sam-excel-stat,.sam-excel-breakdown{
      background:#fff;border:1px solid #e0eee5;
      border-radius:12px;padding:14px
    }
    .sam-excel-stat span{
      display:block;color:#687c70;font-size:12px;margin-bottom:8px
    }
    .sam-excel-stat strong{font-size:24px;color:#087b48}
    .sam-excel-search{
      width:100%;max-width:440px;padding:11px;
      border:1px solid #cbded1;border-radius:9px;
      box-sizing:border-box;margin:12px 0
    }
    .sam-excel-message{
      display:none;white-space:pre-line;margin:13px 0;
      padding:12px 14px;border-radius:9px;
      font-size:13px;line-height:1.6
    }
    .sam-excel-message.info{background:#edf5ff;color:#174f80}
    .sam-excel-message.success{background:#e9f8ef;color:#126139}
    .sam-excel-message.error{background:#fff0ef;color:#a52b24}
    .sam-excel-message.warning{background:#fff8e7;color:#79530a}
    .sam-excel-table-wrap{
      width:100%;overflow:auto;border:1px solid #e0eae3;
      border-radius:10px;background:white;margin-top:12px
    }
    .sam-excel-table{
      width:100%;min-width:650px;border-collapse:collapse;font-size:13px
    }
    .sam-excel-table th,.sam-excel-table td{
      padding:10px 12px;text-align:left;
      border-bottom:1px solid #edf1ee;white-space:nowrap
    }
    .sam-excel-table th{
      background:#eaf6ee;color:#075c37;position:sticky;top:0
    }
    .sam-excel-breakdowns{
      display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));
      gap:13px;margin:18px 0
    }
    .sam-excel-breakdown h3{
      margin:0 0 12px;color:#075c37;font-size:15px
    }
    .sam-excel-breakdown-item{
      display:flex;justify-content:space-between;gap:12px;
      padding:7px 0;border-bottom:1px solid #eff3f0;font-size:13px
    }
    .sam-excel-section-title{
      color:#075c37;font-size:16px;margin:22px 0 8px
    }
    @media(max-width:600px){
      .sam-excel-wrap{padding:13px}
      .sam-excel-heading h2{font-size:18px}
      .sam-excel-btn{flex:1 1 100%}
      .sam-excel-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
    }
  `;

  document.head.appendChild(style);
}

function getMatrixRows(XLSX, worksheet) {
  return XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false
  });
}

function mapExcelRows(matrix, fileName) {
  let headerIndex = -1;
  let bestCount = 0;

  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const count = (matrix[i] || [])
      .filter(v => String(v ?? "").trim()).length;

    if (count >= 2 && count > bestCount) {
      bestCount = count;
      headerIndex = i;
    }
  }

  if (headerIndex < 0) {
    throw new Error("Excel ගොනුවේ column headings සොයාගත නොහැක.");
  }

  const headers = (matrix[headerIndex] || []).map((v, i) =>
    String(v ?? "").trim() || `Column_${i + 1}`
  );

  const nameI = findHeader(headers, [
    "නම", "සම්පූර්ණ නම", "නාමය", "name", "full name",
    "beneficiary name", "title", "subject"
  ]);

  const addressI = findHeader(headers, ["ලිපිනය", "address"]);
  const divisionI = findHeader(headers, [
    "වසම", "ග්‍රාම නිලධාරී වසම",
    "division", "gn division", "village"
  ]);

  const serialI = findHeader(headers, [
    "අනු අංකය", "අංකය", "serial", "no", "number"
  ]);

  const projectI = findHeader(headers, [
    "ව්‍යාපෘතිය", "project", "project name"
  ]);

  const categoryI = findHeader(headers, [
    "කාණ්ඩය", "category", "type", "group"
  ]);

  const records = [];

  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const publicData = {};
    const identifiers = {};
    let hasValue = false;

    headers.forEach((header, i) => {
      const value = String(row[i] ?? "").trim();
      if (!value) return;

      hasValue = true;

      if (isPrivateHeader(header)) {
        identifiers[header] = value;
      } else {
        publicData[header] = value;
      }
    });

    if (!hasValue) continue;

    const name = nameI >= 0
      ? String(row[nameI] ?? "").trim()
      : "";

    const serial = serialI >= 0
      ? String(row[serialI] ?? "").trim()
      : "";

    records.push({
      serial,
      name,
      title: name || serial || `වාර්තාව ${r + 1}`,
      address: addressI >= 0 ? String(row[addressI] ?? "").trim() : "",
      division: divisionI >= 0 ? String(row[divisionI] ?? "").trim() : "",
      project: projectI >= 0 ? String(row[projectI] ?? "").trim() : "",
      category: categoryI >= 0 ? String(row[categoryI] ?? "").trim() : "",
      publicData,
      identifiers,
      dataType: "excelRecord",
      sourceFile: fileName,
      sourceRowNumber: r + 1,
      importKey: `${fileName.trim().toLowerCase()}__row_${r + 1}`
    });
  }

  return records;
}

function countValues(records, getter) {
  const counts = new Map();

  records.forEach(record => {
    const value = String(getter(record) || "").trim();
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  });

  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function renderBreakdown(title, entries) {
  return `
    <div class="sam-excel-breakdown">
      <h3>${esc(title)}</h3>
      ${
        entries.length
          ? entries.slice(0, 8).map(([name, count]) => `
              <div class="sam-excel-breakdown-item">
                <span>${esc(name)}</span><strong>${count}</strong>
              </div>
            `).join("")
          : `<div class="sam-excel-muted">දත්ත නොමැත</div>`
      }
    </div>
  `;
}

function recordSearchText(record, identifiers = {}) {
  return [
    record.name,
    record.title,
    record.address,
    record.division,
    record.project,
    record.category,
    ...Object.values(record.publicData || {}),
    ...Object.values(identifiers || {})
  ].join(" ").toLowerCase();
}

function renderRecords(panel, records, idMap, search = "") {
  const body = panel.querySelector("#excel-records-body");
  const count = panel.querySelector("#excel-filter-count");

  if (!body) return;

  const q = search.trim().toLowerCase();

  const filtered = records.filter(record =>
    !q || recordSearchText(
      record,
      idMap[record.id]?.identifiers
    ).includes(q)
  );

  if (count) {
    count.textContent =
      `පෙන්වන වාර්තා: ${filtered.length} / ${records.length}`;
  }

  const rows = filtered.slice(0, 200).map((record, i) => {
    const ids = idMap[record.id]?.identifiers || {};

    const privateText = Object.entries(ids)
      .map(([key, value]) => `${key}: ${value}`)
      .join(" | ");

    return `
      <tr>
        <td>${i + 1}</td>
        <td>${esc(record.name || record.title || "-")}</td>
        <td>${esc(privateText || "-")}</td>
        <td>${esc(record.address || "-")}</td>
        <td>${esc(record.division || "-")}</td>
        <td>${esc(record.project || "-")}</td>
      </tr>
    `;
  }).join("");

  body.innerHTML = filtered.length
    ? rows
    : `<tr><td colspan="6">ගැළපෙන වාර්තා හමු නොවීය.</td></tr>`;

  const head = panel.querySelector("#excel-records-head");

  if (head) {
    head.innerHTML = `
      <tr>
        <th>#</th>
        <th>නම</th>
        <th>ID / දුරකථන අංක</th>
        <th>ලිපිනය</th>
        <th>වසම</th>
        <th>ව්‍යාපෘතිය</th>
      </tr>
    `;
  }

  if (filtered.length > 200) {
    body.innerHTML += `
      <tr><td colspan="6">
        පළමු වාර්තා 200 පමණක් පෙන්වයි. Excel Export මඟින් සියල්ල ලබාගත හැක.
      </td></tr>
    `;
  }
}

function renderDashboard(panel, records, idMap) {
  const divisions = new Set(
    records.map(r => String(r.division || "").trim()).filter(Boolean)
  );

  const projects = new Set(
    records.map(r => String(r.project || "").trim()).filter(Boolean)
  );

  const categories = new Set(
    records.map(r => String(r.category || "").trim()).filter(Boolean)
  );

  panel.querySelector("#excel-stats").innerHTML = `
    <div class="sam-excel-stat">
      <span>Excel වාර්තා එකතුව</span><strong>${records.length}</strong>
    </div>
    <div class="sam-excel-stat">
      <span>වසම් ගණන</span><strong>${divisions.size}</strong>
    </div>
    <div class="sam-excel-stat">
      <span>ව්‍යාපෘති ගණන</span><strong>${projects.size}</strong>
    </div>
    <div class="sam-excel-stat">
      <span>කාණ්ඩ ගණන</span><strong>${categories.size}</strong>
    </div>
  `;

  panel.querySelector("#excel-breakdowns").innerHTML =
    renderBreakdown("වසම් අනුව වාර්තා", countValues(records, r => r.division)) +
    renderBreakdown("ව්‍යාපෘති අනුව වාර්තා", countValues(records, r => r.project)) +
    renderBreakdown("කාණ්ඩ අනුව වාර්තා", countValues(records, r => r.category));

  renderRecords(panel, records, idMap);
}

function createLayout(panel, subjectTitle, isMainAdmin) {
  panel.innerHTML = `
    <section class="sam-excel-wrap">

      <div class="sam-excel-heading">
        <h2>📊 Excel දත්ත කළමනාකරණය</h2>
        <p>${esc(subjectTitle)} - Import / Export සහ දත්ත විශ්ලේෂණය</p>
      </div>

      <div class="sam-excel-actions">
        <button class="sam-excel-btn" id="excel-import-button" type="button">
          📥 Excel / CSV Import
        </button>

        <button class="sam-excel-btn blue" id="excel-export-button" type="button">
          📤 Excel Export
        </button>

        <button class="sam-excel-btn secondary" id="excel-refresh-button" type="button">
          🔄 යාවත්කාලීන කරන්න
        </button>

        <button class="sam-excel-btn secondary" id="excel-template-button" type="button">
          📄 Template
        </button>

        ${isMainAdmin ? `
          <button class="sam-excel-btn warning" id="excel-secure-old-button" type="button">
            🔐 පැරණි Public දත්තවල ID / Phone ආරක්ෂා කරන්න
          </button>
        ` : ""}
      </div>

      <input
        type="file"
        id="excel-file-input"
        class="sam-excel-file"
        accept=".xlsx,.xls,.csv"
      >

      <div id="excel-message" class="sam-excel-message"></div>

      <p class="sam-excel-muted">
        Excel ගොනුවේ සියලු සාමාන්‍ය තොරතුරු මහජනතාවට පෙන්වයි.
        ID අංක සහ දුරකථන අංක පමණක් නිලධාරීන්ට පෙන්වන ආරක්ෂිත දත්ත ලෙස සුරකියි.
      </p>

      <h3 class="sam-excel-section-title">දත්ත සාරාංශය</h3>
      <div class="sam-excel-stats" id="excel-stats"></div>

      <h3 class="sam-excel-section-title">දත්ත විශ්ලේෂණය</h3>
      <div class="sam-excel-breakdowns" id="excel-breakdowns"></div>

      <h3 class="sam-excel-section-title">Excel වාර්තා</h3>

      <input
        type="search"
        id="excel-record-search"
        class="sam-excel-search"
        placeholder="නම, ID, දුරකථන, ලිපිනය, වසම අනුව සොයන්න..."
      >

      <p class="sam-excel-muted" id="excel-filter-count"></p>

      <div class="sam-excel-table-wrap">
        <table class="sam-excel-table">
          <thead id="excel-records-head"></thead>
          <tbody id="excel-records-body">
            <tr><td>දත්ත ලබාගනිමින්...</td></tr>
          </tbody>
        </table>
      </div>

    </section>
  `;
}

function downloadWorkbook(XLSX, rows, fileName, sheetName = "Data") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    wb,
    ws,
    String(sheetName).slice(0, 31) || "Data"
  );

  XLSX.writeFile(wb, fileName);
}

function publicRecordFrom(record, subjectKey, user) {
  return {
    subjectKey,
    serial: record.serial || "",
    name: record.name || "",
    title: record.title || "",
    address: record.address || "",
    division: record.division || "",
    project: record.project || "",
    category: record.category || "",
    dataType: "excelRecord",
    sourceFile: record.sourceFile || "",
    sourceRowNumber: Number(record.sourceRowNumber || 0),
    importKey: record.importKey || "",
    publicData: record.publicData || {},
    createdBy: user?.uid || "",
    createdByEmail: user?.email || "",
    createdAt: serverTimestamp()
  };
}

async function readPublicRecords(db, subjectKey) {
  const q = query(
    collection(db, "publicSubjectRecords"),
    where("subjectKey", "==", subjectKey)
  );

  const snap = await getDocs(q);

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

async function readPrivateIds(db, subjectKey) {
  const q = query(
    collection(db, "privateExcelIds"),
    where("subjectKey", "==", subjectKey)
  );

  const snap = await getDocs(q);

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

function makeIdMap(privateDocs) {
  const map = {};

  privateDocs.forEach(item => {
    if (item.sourceRecordId) {
      map[item.sourceRecordId] = item;
    }
  });

  return map;
}

function exportRows(records, idMap) {
  return records.map((record, index) => {
    const row = {
      "අනු අංකය": record.serial || index + 1,
      "නම": record.name || record.title || "",
      "ලිපිනය": record.address || "",
      "වසම": record.division || "",
      "ව්‍යාපෘතිය": record.project || "",
      "කාණ්ඩය": record.category || "",
      ...(record.publicData || {})
    };

    Object.assign(
      row,
      idMap[record.id]?.identifiers || {}
    );

    return row;
  });
}

/* Main Admin only: old public data cleanup. */
async function secureExistingPublicRecords(db, user, subjectKey, panel) {
  if (user.uid !== MAIN_ADMIN_UID) {
    throw new Error("මෙම කාර්යය Main Admin සඳහා පමණයි.");
  }

  const records = await readPublicRecords(db, subjectKey);
  let secured = 0;

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const publicData = { ...(record.publicData || {}) };
    const identifiers = {};

    for (const [key, value] of Object.entries(publicData)) {
      if (isPrivateHeader(key)) {
        identifiers[key] = String(value);
        delete publicData[key];
      }
    }

    const existingIds = await getDocs(query(
      collection(db, "privateExcelIds"),
      where("subjectKey", "==", subjectKey),
      where("sourceRecordId", "==", record.id)
    ));

    const previous = existingIds.empty
      ? {}
      : existingIds.docs[0].data().identifiers || {};

    const combined = { ...previous, ...identifiers };

    if (Object.keys(combined).length) {
      await setDoc(
        doc(db, "privateExcelIds", `${subjectKey}_${record.id}`),
        {
          subjectKey,
          sourceRecordId: record.id,
          identifiers: combined,
          createdBy: user.uid,
          createdAt: serverTimestamp()
        }
      );
    }

    const update = { publicData };

    [
      "nic",
      "phone",
      "mobile",
      "telephone",
      "contactNumber",
      "idNumber",
      "nationalId",
      "publicIdPreview"
    ].forEach(field => {
      if (record[field] !== undefined) {
        update[field] = deleteField();
      }
    });

    await updateDoc(
      doc(db, "publicSubjectRecords", record.id),
      update
    );

    secured++;

    message(
      panel,
      `පැරණි දත්ත ආරක්ෂා කරමින්... ${i + 1} / ${records.length}`,
      "info"
    );
  }

  message(
    panel,
    `පැරණි දත්ත පරීක්ෂාව අවසන්.\nපරීක්ෂා කළ වාර්තා: ${secured}\nID / Phone දත්ත වෙනම Private collection එකට යොමු කළා.`,
    "success"
  );
}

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

  const isMainAdmin = user.uid === MAIN_ADMIN_UID;
  const isOfficer = user.uid === OFFICER_UID;

  if (!isMainAdmin && !isOfficer) {
    console.warn("Unauthorized user for Excel dashboard.");
    return;
  }

  injectStyles();

  let panel = document.getElementById("universal-excel-dashboard");

  if (!panel) {
    panel = document.createElement("div");
    panel.id = "universal-excel-dashboard";
  }

  workArea.appendChild(panel);
  panel.dataset.subjectKey = subjectKey;

  createLayout(panel, subjectTitle || subjectKey, isMainAdmin);

  let currentRecords = [];
  let currentIdMap = {};

  const refreshDashboard = async () => {
    try {
      hideMessage(panel);

      const refreshBtn = panel.querySelector("#excel-refresh-button");
      if (refreshBtn) refreshBtn.disabled = true;

      currentRecords = await readPublicRecords(db, subjectKey);

      const privateDocs = await readPrivateIds(db, subjectKey);
      currentIdMap = makeIdMap(privateDocs);

      renderDashboard(panel, currentRecords, currentIdMap);

      if (refreshBtn) refreshBtn.disabled = false;

      return currentRecords;

    } catch (error) {
      console.error("Excel dashboard refresh error:", error);

      message(
        panel,
        "දත්ත ලබාගැනීමේදී දෝෂයක්: " + error.message,
        "error"
      );

      const refreshBtn = panel.querySelector("#excel-refresh-button");
      if (refreshBtn) refreshBtn.disabled = false;

      return [];
    }
  };

  const fileInput = panel.querySelector("#excel-file-input");
  const importBtn = panel.querySelector("#excel-import-button");
  const exportBtn = panel.querySelector("#excel-export-button");
  const refreshBtn = panel.querySelector("#excel-refresh-button");
  const templateBtn = panel.querySelector("#excel-template-button");
  const searchInput = panel.querySelector("#excel-record-search");

  importBtn.addEventListener("click", () => fileInput.click());

  refreshBtn.addEventListener("click", refreshDashboard);

  searchInput.addEventListener("input", () => {
    renderRecords(
      panel,
      currentRecords,
      currentIdMap,
      searchInput.value
    );
  });

  const secureOldBtn = panel.querySelector("#excel-secure-old-button");

  if (secureOldBtn) {
    secureOldBtn.addEventListener("click", async () => {
      const ok = confirm(
        "මෙම විෂයයේ පැරණි Public Excel දත්ත පරීක්ෂා කර ID / Phone අංක Private දත්තවලට වෙන් කරනවා. ඉදිරියට යන්නද?"
      );

      if (!ok) return;

      secureOldBtn.disabled = true;

      try {
        await secureExistingPublicRecords(
          db,
          user,
          subjectKey,
          panel
        );

        await refreshDashboard();

      } catch (error) {
        console.error(error);
        message(
          panel,
          "පැරණි දත්ත ආරක්ෂා කිරීමේ දෝෂයක්: " + error.message,
          "error"
        );
      } finally {
        secureOldBtn.disabled = false;
      }
    });
  }

  exportBtn.addEventListener("click", async () => {
    exportBtn.disabled = true;

    try {
      const XLSX = await loadExcelLibrary();

      const records = await readPublicRecords(db, subjectKey);
      const privateDocs = await readPrivateIds(db, subjectKey);
      const idMap = makeIdMap(privateDocs);

      if (!records.length) {
        message(panel, "Export කිරීමට Excel වාර්තා නැහැ.", "warning");
        return;
      }

      downloadWorkbook(
        XLSX,
        exportRows(records, idMap),
        `${safeFileName(subjectTitle || subjectKey)}_Export.xlsx`,
        "Samurdhi Data"
      );

      message(
        panel,
        `Excel Export සාර්ථකයි.\nවාර්තා: ${records.length}\nID සහ Phone අංක ඇතුළත් කළා.`,
        "success"
      );

    } catch (error) {
      console.error(error);
      message(panel, "Excel Export දෝෂයක්: " + error.message, "error");
    } finally {
      exportBtn.disabled = false;
    }
  });

  templateBtn.addEventListener("click", async () => {
    try {
      const XLSX = await loadExcelLibrary();

      downloadWorkbook(
        XLSX,
        [{
          "අනු අංකය": "1",
          "නම": "උදාහරණ නම",
          "ලිපිනය": "උදාහරණ ලිපිනය",
          "වසම": "උදාහරණ වසම",
          "ජා.හැ.අංක": "",
          "දුරකථන අංකය": "",
          "ව්‍යාපෘතිය": "",
          "කාණ්ඩය": ""
        }],
        `${safeFileName(subjectTitle || subjectKey)}_Template.xlsx`,
        "Template"
      );

      message(panel, "Template Excel ගොනුව සකස් කළා.", "success");

    } catch (error) {
      message(panel, error.message, "error");
    }
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    importBtn.disabled = true;

    try {
      const XLSX = await loadExcelLibrary();

      const workbook = XLSX.read(
        await file.arrayBuffer(),
        {
          type: "array",
          raw: false,
          cellDates: false
        }
      );

      const firstSheet = workbook.SheetNames[0];

      if (!firstSheet) {
        throw new Error("Excel ගොනුවේ Sheet එකක් නැහැ.");
      }

      const parsed = mapExcelRows(
        getMatrixRows(XLSX, workbook.Sheets[firstSheet]),
        file.name
      );

      if (!parsed.length) {
        throw new Error("ඇතුළත් කිරීමට දත්ත පේළි නැහැ.");
      }

      message(
        panel,
        `දත්ත පේළි ${parsed.length}ක් හමු වුණා. Duplicate පරීක්ෂා කරමින්...`,
        "info"
      );

      const existing = await readPublicRecords(db, subjectKey);

      const existingKeys = new Set(
        existing.map(r => r.importKey).filter(Boolean)
      );

      const existingIds = await readPrivateIds(db, subjectKey);

      const existingIdValues = new Set(
        existingIds
          .flatMap(item => Object.values(item.identifiers || {}).map(normId))
          .filter(Boolean)
      );

      let saved = 0;
      let duplicate = 0;
      let privateCount = 0;
      let noPrivate = 0;

      for (const record of parsed) {
        if (existingKeys.has(record.importKey)) {
          duplicate++;
          continue;
        }

        const values = Object.values(record.identifiers || {})
          .map(normId)
          .filter(Boolean);

        if (values.some(value => existingIdValues.has(value))) {
          duplicate++;
          continue;
        }

        const publicPayload = publicRecordFrom(
          record,
          subjectKey,
          user
        );

        const publicRef = await addDoc(
          collection(db, "publicSubjectRecords"),
          publicPayload
        );

        if (values.length) {
          await setDoc(
            doc(db, "privateExcelIds", `${subjectKey}_${publicRef.id}`),
            {
              subjectKey,
              sourceRecordId: publicRef.id,
              identifiers: record.identifiers,
              createdBy: user.uid,
              createdAt: serverTimestamp()
            }
          );

          privateCount++;
          values.forEach(value => existingIdValues.add(value));

        } else {
          noPrivate++;
        }

        existingKeys.add(record.importKey);
        saved++;
      }

      await refreshDashboard();

      message(
        panel,
        `Excel Import සාර්ථකයි!\n` +
        `අලුතින් ඇතුළත් කළ වාර්තා: ${saved}\n` +
        `Duplicate නිසා මඟහැරුණු වාර්තා: ${duplicate}\n` +
        `ID / Phone සහිත වාර්තා: ${privateCount}\n` +
        `ID / Phone නොමැති වාර්තා: ${noPrivate}\n\n` +
        `අනෙකුත් සියලුම Excel තොරතුරු Public දත්ත ලෙස සුරැකුවා.`,
        "success"
      );

    } catch (error) {
      console.error("Excel import error:", error);

      message(
        panel,
        "Import කිරීමේදී දෝෂයක්: " + error.message,
        "error"
      );

    } finally {
      importBtn.disabled = false;
      fileInput.value = "";
    }
  });

  await refreshDashboard();
}
