
/* =====================================================
   SAMURDHI KAMBURUPITIYA
   SUBJECT EXCEL DATA DASHBOARD
   Public data: publicSubjectRecords
   Private data: privateExcelIds
===================================================== */

import {
  collection, getDocs, addDoc, setDoc, updateDoc,
  deleteDoc, doc, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const MAIN_ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";

const XLSX_URL =
  "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";

let xlsxPromise;

function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);

  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = XLSX_URL;
      script.onload = () => window.XLSX
        ? resolve(window.XLSX)
        : reject(new Error("Excel පහසුකම ලබාගත නොහැක."));
      script.onerror = () => reject(new Error("Excel library එක load වුණේ නැහැ."));
      document.head.appendChild(script);
    });
  }
  return xlsxPromise;
}

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;",
  '"': "&quot;", "'": "&#039;"
}[c]));

const normalize = value => String(value ?? "")
  .toLowerCase().replace(/\s+/g, "").replace(/[._\-:/\\]/g, "");

const normalizeValue = value => String(value ?? "")
  .trim().toUpperCase().replace(/\s+/g, "").replace(/-/g, "");

const safeName = value => String(value || "Subject")
  .replace(/[^\w\u0D80-\u0DFF-]+/g, "_");

function isStaff(user) {
  return user && (
    user.uid === MAIN_ADMIN_UID ||
    user.uid === OFFICER_UID
  );
}

function isPrivateHeader(header) {
  const h = normalize(header);

  const idWords = [
    "nic", "nicnumber", "nationalidentity",
    "identitycard", "identitynumber", "idnumber",
    "idno", "personalid", "ජාහැ", "ජාතිකහැඳුනුම්",
    "හැඳුනුම්පත්අංක", "හැදුනුම්පත්අංක",
    "පුද්ගලිකහැඳුනුම්", "සමෘද්ධිඅංක"
  ];

  const phoneWords = [
    "phone", "phonenumber", "mobile", "mobilenumber",
    "telephone", "contactnumber", "contactno",
    "telno", "phoneno", "දුරකථන", "දුරකථනඅංක",
    "ජංගමදුරකථන", "ජංගමඅංක", "දුරකථනඅංකය"
  ];

  return [...idWords, ...phoneWords]
    .some(word => h.includes(normalize(word)));
}

function notify(panel, message, type = "info") {
  const el = panel.querySelector("#excel-message");
  if (!el) return;

  el.textContent = message;
  el.className = `sam-excel-message ${type}`;
  el.style.display = "block";
}

function hideNotify(panel) {
  const el = panel.querySelector("#excel-message");
  if (el) el.style.display = "none";
}

function addStyles() {
  if (document.getElementById("sam-excel-styles")) return;

  const style = document.createElement("style");
  style.id = "sam-excel-styles";
  style.textContent = `
    .sam-excel-wrap{
      margin:22px 0;padding:20px;
      border:1px solid #dce9e1;border-radius:16px;
      background:#f8fcf9;color:#183b2b
    }
    .sam-excel-wrap h2,.sam-excel-wrap h3{color:#075c37}
    .sam-excel-actions{
      display:flex;gap:9px;flex-wrap:wrap;margin:14px 0
    }
    .sam-excel-btn{
      border:0;border-radius:9px;padding:10px 14px;
      background:#087b48;color:white;font-weight:700;cursor:pointer
    }
    .sam-excel-btn.blue{background:#1769aa}
    .sam-excel-btn.red{background:#b52e2e}
    .sam-excel-btn.secondary{
      background:#e5f2e9;color:#075c37;border:1px solid #cde5d5
    }
    .sam-excel-btn:disabled{opacity:.5;cursor:not-allowed}
    .sam-excel-message{
      display:none;padding:12px;margin:12px 0;
      border-radius:9px;white-space:pre-line
    }
    .sam-excel-message.info{background:#edf5ff;color:#174f80}
    .sam-excel-message.success{background:#e9f8ef;color:#126139}
    .sam-excel-message.error{background:#fff0ef;color:#a52b24}
    .sam-excel-message.warning{background:#fff8e7;color:#79530a}
    .sam-excel-stats{
      display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));
      gap:10px;margin:15px 0
    }
    .sam-excel-stat{
      background:white;border:1px solid #e0eee5;
      border-radius:10px;padding:14px
    }
    .sam-excel-stat span{
      display:block;font-size:12px;color:#687c70
    }
    .sam-excel-stat strong{font-size:24px;color:#087b48}
    .sam-excel-search{
      width:100%;max-width:440px;padding:11px;
      border:1px solid #cbded1;border-radius:9px;box-sizing:border-box
    }
    .sam-excel-table-wrap{
      overflow:auto;background:white;border:1px solid #e0eae3;
      border-radius:10px;margin-top:12px
    }
    .sam-excel-table{
      width:100%;min-width:850px;border-collapse:collapse;font-size:13px
    }
    .sam-excel-table th,.sam-excel-table td{
      padding:10px;border-bottom:1px solid #edf1ee;text-align:left;
      vertical-align:top
    }
    .sam-excel-table th{
      background:#eaf6ee;color:#075c37;white-space:nowrap
    }
    .sam-excel-table td button{margin:2px}
    .sam-excel-muted{font-size:13px;color:#687c70;line-height:1.6}
    .sam-excel-file{display:none}
    @media(max-width:600px){
      .sam-excel-wrap{padding:12px}
      .sam-excel-btn{flex:1 1 100%}
    }
  `;
  document.head.appendChild(style);
}

function findHeader(headers, names) {
  const normalized = headers.map(normalize);

  for (const name of names) {
    const index = normalized.indexOf(normalize(name));
    if (index >= 0) return index;
  }

  return -1;
}

function parseExcelRows(matrix, fileName) {
  let headerIndex = -1;
  let best = 0;

  for (let i = 0; i < Math.min(matrix.length, 20); i++) {
    const count = (matrix[i] || []).filter(v =>
      String(v ?? "").trim() !== ""
    ).length;

    if (count > best && count >= 2) {
      best = count;
      headerIndex = i;
    }
  }

  if (headerIndex < 0) {
    throw new Error("Excel ගොනුවේ Column Headings සොයාගත නොහැක.");
  }

  const headers = matrix[headerIndex].map((v, i) =>
    String(v ?? "").trim() || `Column_${i + 1}`
  );

  const nameIndex = findHeader(headers, [
    "නම", "සම්පූර්ණ නම", "නාමය",
    "name", "full name", "beneficiary name"
  ]);

  const addressIndex = findHeader(headers, ["ලිපිනය", "address"]);

  const divisionIndex = findHeader(headers, [
    "වසම", "ග්‍රාම නිලධාරී වසම", "division", "gn division"
  ]);

  const projectIndex = findHeader(headers, ["ව්‍යාපෘතිය", "project"]);
  const serialIndex = findHeader(headers, ["අනු අංකය", "serial", "no"]);
  const categoryIndex = findHeader(headers, ["කාණ්ඩය", "category", "type"]);

  const records = [];

  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const publicData = {};
    const privateData = {};
    let hasValue = false;

    headers.forEach((header, i) => {
      const value = String(row[i] ?? "").trim();
      if (!value) return;

      hasValue = true;

      if (isPrivateHeader(header)) {
        privateData[header] = value;
      } else {
        publicData[header] = value;
      }
    });

    if (!hasValue) continue;

    const get = index => index >= 0
      ? String(row[index] ?? "").trim()
      : "";

    const name = get(nameIndex);
    const serial = get(serialIndex);

    records.push({
      serial,
      name,
      title: name || serial || `වාර්තාව ${r + 1}`,
      address: get(addressIndex),
      division: get(divisionIndex),
      project: get(projectIndex),
      category: get(categoryIndex),
      publicData,
      privateData,
      sourceFile: fileName,
      sourceRowNumber: r + 1,
      importKey: `${fileName.toLowerCase()}__row_${r + 1}`
    });
  }

  return records;
}

async function readPublic(db, subjectKey) {
  const q = query(
    collection(db, "publicSubjectRecords"),
    where("subjectKey", "==", subjectKey)
  );

  const snap = await getDocs(q);
  return snap.docs.map(item => ({ id: item.id, ...item.data() }));
}

async function readPrivate(db, subjectKey) {
  const q = query(
    collection(db, "privateExcelIds"),
    where("subjectKey", "==", subjectKey)
  );

  const snap = await getDocs(q);
  return snap.docs.map(item => ({ id: item.id, ...item.data() }));
}

function privateMap(records) {
  const map = {};

  records.forEach(item => {
    if (item.sourceRecordId) map[item.sourceRecordId] = item;
  });

  return map;
}

function getPrivateValues(item) {
  return item?.identifiers || item?.idData || {};
}

function getPublicPayload(record, subjectKey, user, isUpdate = false) {
  const cleanData = {};

  Object.entries(record.publicData || {}).forEach(([key, value]) => {
    if (!isPrivateHeader(key) && value !== "") {
      cleanData[key] = value;
    }
  });

  const payload = {
    subjectKey,
    serial: record.serial || "",
    name: record.name || "",
    title: record.title || record.name || "",
    address: record.address || "",
    division: record.division || "",
    project: record.project || "",
    category: record.category || "",
    publicData: cleanData,
    publicLabels: Object.keys(cleanData),
    dataType: "excelRecord",
    sourceFile: record.sourceFile || "",
    sourceRowNumber: Number(record.sourceRowNumber || 0),
    importKey: record.importKey || "",
    createdBy: user.uid,
    createdByEmail: user.email || ""
  };

  if (isUpdate) {
    payload.updatedAt = serverTimestamp();
  } else {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

function makeLayout(panel, subjectTitle) {
  panel.innerHTML = `
    <section class="sam-excel-wrap">
      <h2>📊 Excel දත්ත කළමනාකරණය</h2>

      <p class="sam-excel-muted">
        ${escapeHTML(subjectTitle)} - Excel / CSV දත්ත ඇතුළත් කිරීම,
        සංස්කරණය සහ මකා දැමීම.
      </p>

      <div class="sam-excel-actions">
        <button class="sam-excel-btn" id="excel-import" type="button">
          📥 Excel / CSV Import
        </button>
        <button class="sam-excel-btn blue" id="excel-export" type="button">
          📤 Excel Export
        </button>
        <button class="sam-excel-btn secondary" id="excel-template" type="button">
          📄 Template
        </button>
        <button class="sam-excel-btn secondary" id="excel-add" type="button">
          ＋ නව වාර්තාවක්
        </button>
        <button class="sam-excel-btn secondary" id="excel-refresh" type="button">
          🔄 Refresh
        </button>
      </div>

      <input type="file" id="excel-file" class="sam-excel-file"
        accept=".xlsx,.xls,.csv">

      <div id="excel-message" class="sam-excel-message"></div>
      <div class="sam-excel-stats" id="excel-stats"></div>

      <h3>දත්ත සෙවීම</h3>

      <input id="excel-search" class="sam-excel-search" type="search"
        placeholder="ඕනෑම තීරුවක දත්ත අනුව සොයන්න...">

      <p class="sam-excel-muted" id="excel-count"></p>

      <div class="sam-excel-table-wrap">
        <table class="sam-excel-table">
          <thead id="excel-head"></thead>
          <tbody id="excel-body">
            <tr><td>දත්ත ලබාගනිමින්...</td></tr>
          </tbody>
        </table>
      </div>

      <p class="sam-excel-muted">
        ID සහ දුරකථන අංක නිලධාරීන්ට පමණක් පෙන්වයි.
        මහජන වෙබ් අඩවියට එම තොරතුරු යවන්නේ නැත.
      </p>
    </section>
  `;
}

function getPublicColumns(records) {
  const columns = [];

  records.forEach(record => {
    Object.keys(record.publicData || {}).forEach(key => {
      if (!isPrivateHeader(key) && !columns.includes(key)) {
        columns.push(key);
      }
    });
  });

  return columns;
}

function getRecordValue(record, key) {
  const data = record.publicData || {};

  if (Object.prototype.hasOwnProperty.call(data, key)) {
    return data[key] ?? "";
  }

  const standard = {
    "නම": record.name || record.title || "",
    "ලිපිනය": record.address || "",
    "වසම": record.division || "",
    "ව්‍යාපෘතිය": record.project || "",
    "කාණ්ඩය": record.category || "",
    "අනු අංකය": record.serial || ""
  };

  return standard[key] ?? "";
}

function renderRecords(panel, records, privateRecords, search = "") {
  const body = panel.querySelector("#excel-body");
  const head = panel.querySelector("#excel-head");
  const count = panel.querySelector("#excel-count");
  const pMap = privateMap(privateRecords);
  const columns = getPublicColumns(records);
  const q = search.trim().toLowerCase();

  const filtered = records.filter(record => {
    const privateValues = getPrivateValues(pMap[record.id]);

    const text = [
      record.name,
      record.title,
      record.address,
      record.division,
      record.project,
      record.category,
      ...Object.values(record.publicData || {}),
      ...Object.values(privateValues)
    ].join(" ").toLowerCase();

    return !q || text.includes(q);
  });

  count.textContent =
    `පෙන්වන වාර්තා: ${filtered.length} / ${records.length}`;

  head.innerHTML = `
    <tr>
      <th>#</th>
      ${columns.map(key => `<th>${escapeHTML(key)}</th>`).join("")}
      <th>පුද්ගලික ID / දුරකථන</th>
      <th>ක්‍රියා</th>
    </tr>
  `;

  if (!filtered.length) {
    body.innerHTML = `
      <tr><td colspan="${columns.length + 3}">වාර්තා නොමැත.</td></tr>
    `;
    return;
  }

  body.innerHTML = filtered.slice(0, 300).map((record, index) => {
    const privateData = getPrivateValues(pMap[record.id]);

    const privateText = Object.entries(privateData)
      .map(([key, value]) => `${key}: ${value}`)
      .join(" | ");

    return `
      <tr>
        <td>${index + 1}</td>

        ${columns.map(key => `
          <td>${escapeHTML(getRecordValue(record, key) || "-")}</td>
        `).join("")}

        <td>${escapeHTML(privateText || "-")}</td>

        <td>
          <button class="sam-excel-btn secondary"
            data-edit="${escapeHTML(record.id)}" type="button">
            Edit
          </button>

          <button class="sam-excel-btn red"
            data-delete="${escapeHTML(record.id)}" type="button">
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join("");

  if (filtered.length > 300) {
    body.innerHTML += `
      <tr>
        <td colspan="${columns.length + 3}">
          පළමු වාර්තා 300 පමණක් පෙන්වයි.
        </td>
      </tr>
    `;
  }
}

function askValue(label, current = "") {
  return prompt(label, current ?? "");
}

async function saveRecord(
  db, user, subjectKey, record,
  existingId = null, existingPrivateId = null
) {
  const publicPayload = getPublicPayload(
    record, subjectKey, user, Boolean(existingId)
  );

  const privateData = {};

  Object.entries(record.privateData || {}).forEach(([key, value]) => {
    if (isPrivateHeader(key) && value !== "") {
      privateData[key] = value;
    }
  });

  if (existingId) {
    await updateDoc(
      doc(db, "publicSubjectRecords", existingId),
      publicPayload
    );

    if (Object.keys(privateData).length) {
      const privateId = existingPrivateId || `${subjectKey}_${existingId}`;

      await setDoc(doc(db, "privateExcelIds", privateId), {
        subjectKey,
        sourceRecordId: existingId,
        identifiers: privateData,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      }, { merge: true });
    } else if (existingPrivateId) {
      await deleteDoc(doc(db, "privateExcelIds", existingPrivateId));
    }

    return existingId;
  }

  const publicRef = await addDoc(
    collection(db, "publicSubjectRecords"),
    publicPayload
  );

  try {
    if (Object.keys(privateData).length) {
      await setDoc(
        doc(db, "privateExcelIds", `${subjectKey}_${publicRef.id}`),
        {
          subjectKey,
          sourceRecordId: publicRef.id,
          identifiers: privateData,
          createdAt: serverTimestamp(),
          createdBy: user.uid
        }
      );
    }
  } catch (error) {
    await deleteDoc(publicRef);
    throw error;
  }

  return publicRef.id;
}

async function editRecord(db, user, subjectKey, record, privateRecord) {
  const publicData = { ...(record.publicData || {}) };
  const columns = Object.keys(publicData);

  if (!columns.length) {
    columns.push("නම", "ලිපිනය", "වසම", "ව්‍යාපෘතිය", "කාණ්ඩය");
    publicData["නම"] = record.name || record.title || "";
    publicData["ලිපිනය"] = record.address || "";
    publicData["වසම"] = record.division || "";
    publicData["ව්‍යාපෘතිය"] = record.project || "";
    publicData["කාණ්ඩය"] = record.category || "";
  }

  for (const key of columns) {
    if (isPrivateHeader(key)) continue;

    const updated = askValue(key, publicData[key] ?? "");
    if (updated === null) return null;

    publicData[key] = updated;
  }

  const oldPrivate = getPrivateValues(privateRecord);
  const privateData = {};

  for (const [key, value] of Object.entries(oldPrivate)) {
    const updated = askValue(key, value);
    if (updated === null) return null;
    privateData[key] = updated;
  }

  const get = names => {
    const key = Object.keys(publicData).find(k =>
      names.some(name => normalize(k) === normalize(name))
    );
    return key ? publicData[key] : "";
  };

  return saveRecord(db, user, subjectKey, {
    ...record,
    name: get(["නම", "සම්පූර්ණ නම", "නාමය", "name"]) || record.name,
    title: get(["නම", "සම්පූර්ණ නම", "නාමය", "name"]) || record.title,
    address: get(["ලිපිනය", "address"]) || record.address,
    division: get(["වසම", "ග්‍රාම නිලධාරී වසම", "division"]) || record.division,
    project: get(["ව්‍යාපෘතිය", "project"]) || record.project,
    category: get(["කාණ්ඩය", "category"]) || record.category,
    publicData,
    privateData
  }, record.id, privateRecord?.id || null);
}

async function addManualRecord(db, user, subjectKey) {
  const name = askValue("නම");

  if (name === null || !name.trim()) return;

  const address = askValue("ලිපිනය") ?? "";
  const division = askValue("වසම") ?? "";
  const project = askValue("ව්‍යාපෘතිය") ?? "";
  const category = askValue("කාණ්ඩය") ?? "";
  const nic = askValue("ජාතික හැඳුනුම්පත් අංකය (තිබේ නම්)") ?? "";
  const phone = askValue("දුරකථන අංකය (තිබේ නම්)") ?? "";

  const privateData = {};

  if (nic.trim()) privateData["ජා.හැ.අංකය"] = nic.trim();
  if (phone.trim()) privateData["දුරකථන අංකය"] = phone.trim();

  await saveRecord(db, user, subjectKey, {
    name,
    title: name,
    address,
    division,
    project,
    category,
    publicData: {
      "නම": name,
      "ලිපිනය": address,
      "වසම": division,
      "ව්‍යාපෘතිය": project,
      "කාණ්ඩය": category
    },
    privateData,
    sourceFile: "Manual Entry",
    importKey: `manual_${Date.now()}`
  });
}

async function deleteRecord(db, record, privateRecord) {
  if (!confirm("මෙම වාර්තාව සම්පූර්ණයෙන්ම මකා දමන්නද?")) {
    return false;
  }

  if (privateRecord) {
    await deleteDoc(doc(db, "privateExcelIds", privateRecord.id));
  }

  await deleteDoc(doc(db, "publicSubjectRecords", record.id));
  return true;
}

function exportData(XLSX, records, privateRecords, fileName) {
  const pMap = privateMap(privateRecords);

  const rows = records.map((record, index) => ({
    "අනු අංකය": record.serial || index + 1,
    ...(record.publicData || {}),
    ...getPrivateValues(pMap[record.id])
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(wb, ws, "Samurdhi Data");
  XLSX.writeFile(wb, fileName);
}

/* =====================================================
   MAIN INITIALIZER - used by admin.js
===================================================== */

export async function initSubjectExcelDashboard({
  db, user, subjectKey, subjectTitle
}) {
  if (!db || !user || !subjectKey || !isStaff(user)) return;

  const workArea = document.getElementById("admin-work-area");

  if (!workArea) {
    console.error("admin-work-area element was not found.");
    return;
  }

  addStyles();

  let panel = document.getElementById("universal-excel-dashboard");

  if (!panel) {
    panel = document.createElement("div");
    panel.id = "universal-excel-dashboard";
  }

  workArea.appendChild(panel);
  panel.dataset.subjectKey = subjectKey;

  makeLayout(panel, subjectTitle || subjectKey);

  let records = [];
  let privateRecords = [];

  const refresh = async () => {
    hideNotify(panel);

    const refreshButton = panel.querySelector("#excel-refresh");
    if (refreshButton) refreshButton.disabled = true;

    try {
      records = await readPublic(db, subjectKey);
      privateRecords = await readPrivate(db, subjectKey);

      renderRecords(
        panel,
        records,
        privateRecords,
        panel.querySelector("#excel-search").value
      );

      panel.querySelector("#excel-stats").innerHTML = `
        <div class="sam-excel-stat">
          <span>මුළු වාර්තා</span>
          <strong>${records.length}</strong>
        </div>

        <div class="sam-excel-stat">
          <span>වසම් ගණන</span>
          <strong>${new Set(records.map(r => r.division).filter(Boolean)).size}</strong>
        </div>

        <div class="sam-excel-stat">
          <span>ව්‍යාපෘති ගණන</span>
          <strong>${new Set(records.map(r => r.project).filter(Boolean)).size}</strong>
        </div>

        <div class="sam-excel-stat">
          <span>රහස්‍ය වාර්තා</span>
          <strong>${privateRecords.length}</strong>
        </div>
      `;
    } catch (error) {
      notify(panel, "දත්ත ලබාගැනීමේ දෝෂය: " + error.message, "error");
    } finally {
      if (refreshButton) refreshButton.disabled = false;
    }
  };

  panel.querySelector("#excel-refresh")
    .addEventListener("click", refresh);

  panel.querySelector("#excel-search")
    .addEventListener("input", event => {
      renderRecords(panel, records, privateRecords, event.target.value);
    });

  panel.querySelector("#excel-add")
    .addEventListener("click", async () => {
      try {
        await addManualRecord(db, user, subjectKey);
        await refresh();
        notify(panel, "නව වාර්තාව ඇතුළත් කළා.", "success");
      } catch (error) {
        notify(panel, "වාර්තාව ඇතුළත් කිරීම අසාර්ථකයි: " + error.message, "error");
      }
    });

  panel.querySelector("#excel-body")
    .addEventListener("click", async event => {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");

      if (editButton) {
        const record = records.find(r => r.id === editButton.dataset.edit);
        if (!record) return;

        const pRecord = privateRecords.find(
          p => p.sourceRecordId === record.id
        );

        try {
          const result = await editRecord(
            db, user, subjectKey, record, pRecord
          );

          if (result) {
            await refresh();
            notify(panel, "වාර්තාව යාවත්කාලීන කළා.", "success");
          }
        } catch (error) {
          notify(panel, "සංස්කරණය අසාර්ථකයි: " + error.message, "error");
        }
      }

      if (deleteButton) {
        const record = records.find(r => r.id === deleteButton.dataset.delete);
        if (!record) return;

        const pRecord = privateRecords.find(
          p => p.sourceRecordId === record.id
        );

        try {
          const deleted = await deleteRecord(db, record, pRecord);

          if (deleted) {
            await refresh();
            notify(panel, "වාර්තාව මකා දැමුවා.", "success");
          }
        } catch (error) {
          notify(panel, "මකා දැමීම අසාර්ථකයි: " + error.message, "error");
        }
      }
    });

  panel.querySelector("#excel-import")
    .addEventListener("click", () => {
      panel.querySelector("#excel-file").click();
    });

  panel.querySelector("#excel-file")
    .addEventListener("change", async event => {
      const file = event.target.files?.[0];
      if (!file) return;

      const button = panel.querySelector("#excel-import");
      button.disabled = true;

      try {
        const XLSX = await loadXLSX();

        const workbook = XLSX.read(await file.arrayBuffer(), {
          type: "array",
          raw: false
        });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        if (!sheet) {
          throw new Error("Excel Sheet එකක් හමු වුණේ නැහැ.");
        }

        const matrix = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: "",
          raw: false,
          blankrows: false
        });

        const parsed = parseExcelRows(matrix, file.name);

        if (!parsed.length) {
          throw new Error("ඇතුළත් කිරීමට දත්ත නැහැ.");
        }

        const existing = await readPublic(db, subjectKey);

        const existingKeys = new Set(
          existing.map(r => r.importKey).filter(Boolean)
        );

        const existingPrivate = await readPrivate(db, subjectKey);

        const existingPrivateValues = new Set(
          existingPrivate.flatMap(item =>
            Object.values(getPrivateValues(item)).map(normalizeValue)
          ).filter(Boolean)
        );

        let saved = 0;
        let duplicates = 0;

        for (let i = 0; i < parsed.length; i++) {
          const record = parsed[i];

          if (existingKeys.has(record.importKey)) {
            duplicates++;
            continue;
          }

          const privateValues = Object.values(record.privateData)
            .map(normalizeValue)
            .filter(Boolean);

          if (privateValues.some(value =>
            existingPrivateValues.has(value)
          )) {
            duplicates++;
            continue;
          }

          notify(
            panel,
            `දත්ත ඇතුළත් කරමින්... ${i + 1} / ${parsed.length}`,
            "info"
          );

          await saveRecord(db, user, subjectKey, record);

          privateValues.forEach(value =>
            existingPrivateValues.add(value)
          );

          existingKeys.add(record.importKey);
          saved++;
        }

        await refresh();

        notify(
          panel,
          `Excel Import අවසන්!\nඅලුතින් ඇතුළත් කළ වාර්තා: ${saved}\nDuplicate වාර්තා: ${duplicates}`,
          "success"
        );
      } catch (error) {
        console.error(error);
        notify(panel, "Excel Import දෝෂය: " + error.message, "error");
      } finally {
        button.disabled = false;
        event.target.value = "";
      }
    });

  panel.querySelector("#excel-export")
    .addEventListener("click", async () => {
      try {
        const XLSX = await loadXLSX();
        const allPublic = await readPublic(db, subjectKey);
        const allPrivate = await readPrivate(db, subjectKey);

        if (!allPublic.length) {
          notify(panel, "Export කිරීමට වාර්තා නැහැ.", "warning");
          return;
        }

        exportData(
          XLSX,
          allPublic,
          allPrivate,
          `${safeName(subjectTitle || subjectKey)}_Export.xlsx`
        );

        notify(panel, "සම්පූර්ණ Excel Export එක සකස් කළා.", "success");
      } catch (error) {
        notify(panel, "Export දෝෂය: " + error.message, "error");
      }
    });

  panel.querySelector("#excel-template")
    .addEventListener("click", async () => {
      try {
        const XLSX = await loadXLSX();

        const rows = [{
          "අනු අංකය": "1",
          "නම": "උදාහරණ නම",
          "ලිපිනය": "උදාහරණ ලිපිනය",
          "වසම": "උදාහරණ වසම",
          "ව්‍යාපෘතිය": "",
          "කාණ්ඩය": "",
          "ජා.හැ.අංකය": "",
          "දුරකථන අංකය": ""
        }];

        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(wb, ws, "Template");

        XLSX.writeFile(
          wb,
          `${safeName(subjectTitle)}_Template.xlsx`
        );

        notify(panel, "Template එක සකස් කළා.", "success");
      } catch (error) {
        notify(panel, error.message, "error");
      }
    });

  await refresh();
}
