
import {
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

import { db } from "./firebase-config.js";

/* =========================================
   SAMURDHI KAMBURUPITIYA PUBLIC WEBSITE
========================================= */

const PUBLIC_COLLECTIONS = ["news", "staff", "gallery", "downloads"];

const SUBJECT_NAMES = {
  projects: "ව්‍යාපෘති",
  institutions: "ආයතන",
  accounts: "ගිණුම්",
  prajamula: "ප්‍රජාමූල",
  sales: "අලෙවි",
  socialDevelopment: "සමාජ සංවර්ධන",
  banks: "බැංකු"
};

const listeners = [];

const collectionData = {
  news: [],
  staff: [],
  gallery: [],
  downloads: [],
  subjectContent: [],
  excel: []
};

function el(id) {
  return document.getElementById(id);
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[ch]));
}

function safeUrl(value) {
  try {
    const url = new URL(String(value || ""), window.location.href);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.href;
  } catch {
    return "";
  }
}

function normalizeType(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function normalizePrivateField(header) {
  return String(header || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[._\-:/\\]/g, "");
}

/* Public වෙබ් අඩවියේ ID සහ දුරකථන අංක සඟවයි. */
function isPrivateField(header) {
  const h = normalizePrivateField(header);

  const idFields = [
    "id", "idno", "idnumber", "nic", "nicno", "nicnumber",
    "nationalid", "nationalidentity", "identitycard",
    "identitynumber", "personalid", "beneficiaryid",
    "memberid", "householdid", "samurdhiid",
    "ජාහැ", "ජාහැඅංක", "ජාහැඅංකය",
    "ජාතිකහැඳුනුම්පත්අංකය", "හැඳුනුම්පත්අංකය",
    "හැදුනුම්පත්අංකය", "පුද්ගලිකහැඳුනුම්අංකය"
  ];

  const phoneFields = [
    "phone", "phoneno", "phonenumber", "mobile",
    "mobileno", "mobilenumber", "contact",
    "contactno", "contactnumber", "telephone",
    "telno", "whatsapp", "whatsappno",
    "ජංගමදුරකථනඅංකය", "දුරකථනඅංකය",
    "දුරකථනඅංක", "දුරකථනය", "දුරකථන",
    "ජංගමඅංකය"
  ];

  return idFields.includes(h) || phoneFields.includes(h);
}

function formatDate(value) {
  if (!value) return "";

  try {
    const date = value.toDate ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("si-LK");
  } catch {
    return "";
  }
}

function sortNewest(items) {
  return [...items].sort((a, b) => {
    const getTime = value => {
      if (!value) return 0;
      if (value.toDate) return value.toDate().getTime();
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? 0 : date.getTime();
    };

    return getTime(b.createdAt || b.date) -
      getTime(a.createdAt || a.date);
  });
}

function imageHtml(value, alt = "") {
  const url = safeUrl(value);
  if (!url) return "";

  return `
    <img
      src="${safeText(url)}"
      alt="${safeText(alt)}"
      loading="lazy"
      style="width:100%;max-height:240px;object-fit:cover;border-radius:10px;"
      onerror="this.style.display='none'"
    >
  `;
}

function ensureStyle() {
  if (el("public-data-styles")) return;

  const style = document.createElement("style");
  style.id = "public-data-styles";

  style.textContent = `
    .public-records-section {
      padding:25px 0;
      width:100%;
    }

    .public-records-heading {
      color:#075c37;
      font-size:23px;
      margin-bottom:8px;
    }

    .public-records-intro {
      color:#63766a;
      font-size:14px;
      line-height:1.7;
      margin-bottom:20px;
    }

    .public-subject-block {
      margin:22px 0;
      padding:17px;
      background:#f7fbf8;
      border:1px solid #dfebe2;
      border-radius:13px;
    }

    .public-subject-title {
      color:#075c37;
      font-size:19px;
      margin:0 0 15px;
    }

    .public-record-grid,
    .public-content-grid {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(230px,1fr));
      gap:13px;
    }

    .public-record-card {
      background:white;
      border:1px solid #e2ebe4;
      border-radius:11px;
      padding:15px;
      min-width:0;
      overflow-wrap:anywhere;
    }

    .public-record-card h4 {
      color:#075c37;
      margin:0 0 10px;
      font-size:16px;
    }

    .public-record-line {
      font-size:13px;
      line-height:1.7;
      padding:4px 0;
      border-bottom:1px solid #f0f3f0;
      overflow-wrap:anywhere;
    }

    .public-record-label {
      color:#526c5b;
      font-weight:700;
    }

    .public-record-value {
      color:#253b2d;
    }

    .public-record-date {
      font-size:11px;
      color:#839187;
      margin-top:9px;
    }

    .public-content-card {
      border:1px solid #e3ebe5;
      border-radius:12px;
      background:#fff;
      padding:15px;
      overflow:hidden;
    }

    .public-content-card h3 {
      color:#075c37;
      font-size:17px;
      margin:10px 0;
    }

    .public-content-card p {
      color:#4e6255;
      font-size:14px;
      line-height:1.7;
      white-space:pre-line;
      overflow-wrap:anywhere;
    }

    .public-content-link {
      display:inline-block;
      margin-top:10px;
      color:#087b48;
      font-weight:700;
      text-decoration:none;
    }

    .public-empty {
      padding:15px;
      color:#77867b;
      background:#f7faf7;
      border-radius:9px;
    }

    .public-subject-content-type {
      color:#176b42;
      font-size:15px;
      margin:18px 0 10px;
    }

    @media(max-width:600px) {
      .public-records-heading {font-size:20px;}
      .public-subject-block {padding:12px;}
      .public-record-grid,
      .public-content-grid {
        grid-template-columns:1fr;
      }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================
   COMMON CONTENT CARDS
========================================= */

function renderGenericCard(item, type) {
  const title = item.title || item.name || item.heading || "තොරතුරු";

  const description =
    item.content ||
    item.description ||
    item.details ||
    item.message ||
    item.text ||
    "";

  const image = item.imageUrl || item.image || item.photoUrl || "";

  const link = safeUrl(
    item.attachmentUrl ||
    item.linkUrl ||
    item.url ||
    item.fileUrl ||
    ""
  );

  const date = formatDate(item.date || item.createdAt);

  const downloadTypes = ["downloads", "documents"];

  return `
    <article class="public-content-card">
      ${imageHtml(image, title)}
      <h3>${safeText(title)}</h3>

      ${description ? `<p>${safeText(description)}</p>` : ""}

      ${item.officer
        ? `<p>නිලධාරී: ${safeText(item.officer)}</p>`
        : ""
      }

      ${date
        ? `<div class="public-record-date">${safeText(date)}</div>`
        : ""
      }

      ${link
        ? `<a class="public-content-link"
              href="${safeText(link)}"
              target="_blank"
              rel="noopener noreferrer">
              ${downloadTypes.includes(type)
                ? "බාගත කරන්න"
                : "වැඩි විස්තර"}
           </a>`
        : ""
      }
    </article>
  `;
}

function renderCollection(collectionName, documents) {
  const containerIds = {
    news: "news-list",
    staff: "staff-list",
    gallery: "gallery-list",
    downloads: "downloads-list"
  };

  const container = el(containerIds[collectionName]);
  if (!container) return;

  if (!documents.length) {
    container.innerHTML =
      `<div class="public-empty">දැනට තොරතුරු ඇතුළත් කර නැත.</div>`;
    return;
  }

  container.innerHTML = `
    <div class="public-content-grid">
      ${documents.map(item =>
        renderGenericCard(item, collectionName)
      ).join("")}
    </div>
  `;
}

/* =========================================
   SUBJECT CONTENT
========================================= */

function getSubjectContentType(item) {
  return normalizeType(
    item.contentType ||
    item.type ||
    item.category ||
    ""
  );
}

function getSubjectContentTitle(item) {
  return item.subjectTitle ||
    SUBJECT_NAMES[item.subjectKey] ||
    item.subjectKey ||
    "වෙනත් විෂය";
}

function getSubjectContentGroups() {
  const groups = {};

  collectionData.subjectContent.forEach(item => {
    const key = item.subjectKey || "other";

    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  return groups;
}

function renderSubjectContentCard(item, type) {
  return renderGenericCard(item, type);
}

function renderSubjectContentSection() {
  let section = el("public-subject-content");

  if (!section) {
    section = document.createElement("section");
    section.id = "public-subject-content";
    section.className = "public-records-section";

    const excelSection = el("public-excel-records");
    const anchor =
      excelSection ||
      el("downloads-list")?.closest("section") ||
      document.querySelector("main") ||
      document.body;

    if (anchor.parentNode) {
      anchor.parentNode.insertBefore(section, anchor.nextSibling);
    } else {
      document.body.appendChild(section);
    }
  }

  const groups = getSubjectContentGroups();
  const subjectKeys = Object.keys(groups);

  if (!subjectKeys.length) {
    section.innerHTML = "";
    return;
  }

  const typeNames = {
    news: "පුවත්",
    announcements: "නිවේදන",
    announcement: "නිවේදන",
    gallery: "ඡායාරූප ගැලරිය",
    documents: "ලේඛන සහ බාගත කිරීම්",
    document: "ලේඛන සහ බාගත කිරීම්",
    downloads: "ලේඛන සහ බාගත කිරීම්"
  };

  let html = `
    <div class="public-records-heading">
      විෂය අනුව තොරතුරු
    </div>
    <p class="public-records-intro">
      සමෘද්ධි විෂය අංශ මඟින් පළ කරන පුවත්,
      නිවේදන, ඡායාරූප සහ ලේඛන.
    </p>
  `;

  subjectKeys.forEach(key => {
    const items = sortNewest(groups[key]);
    const groupedTypes = {};

    items.forEach(item => {
      const type = getSubjectContentType(item) || "news";

      if (!groupedTypes[type]) groupedTypes[type] = [];
      groupedTypes[type].push(item);
    });

    html += `
      <div class="public-subject-block">
        <h3 class="public-subject-title">
          ${safeText(getSubjectContentTitle(items[0]))}
        </h3>
    `;

    Object.entries(groupedTypes).forEach(([type, records]) => {
      const heading = typeNames[type] || "වෙනත් තොරතුරු";

      html += `
        <h4 class="public-subject-content-type">
          ${safeText(heading)}
        </h4>
        <div class="public-content-grid">
          ${records.map(item =>
            renderSubjectContentCard(item, type)
          ).join("")}
        </div>
      `;
    });

    html += `</div>`;
  });

  section.innerHTML = html;
}

/* =========================================
   MERGE SUBJECT CONTENT INTO COMMON SECTIONS
========================================= */

function commonContentType(type) {
  const normalized = normalizeType(type);

  if (["news", "newsitem", "පුවත්"].includes(normalized)) {
    return "news";
  }

  if (["announcement", "announcements", "notice", "notices", "නිවේදන"].includes(normalized)) {
    return "announcements";
  }

  if (["gallery", "photo", "photos", "image", "images", "ඡායාරූප"].includes(normalized)) {
    return "gallery";
  }

  if (["document", "documents", "download", "downloads", "file", "files", "ලේඛන"].includes(normalized)) {
    return "downloads";
  }

  return "";
}

function renderCommonAnnouncements() {
  let container = el("announcements-list");

  if (!container) {
    const newsContainer = el("news-list");
    if (!newsContainer) return;

    const section = document.createElement("section");
    section.id = "subject-announcements-section";
    section.className = "public-records-section";
    section.innerHTML = `
      <h2 class="public-records-heading">නිවේදන</h2>
      <div id="announcements-list"></div>
    `;

    const parent = newsContainer.closest("section") || newsContainer;
    parent.parentNode.insertBefore(section, parent.nextSibling);

    container = el("announcements-list");
  }

  const records = sortNewest(
    collectionData.subjectContent.filter(item =>
      commonContentType(getSubjectContentType(item)) === "announcements"
    )
  );

  container.innerHTML = records.length
    ? `<div class="public-content-grid">
        ${records.map(item =>
          renderGenericCard(item, "announcements")
        ).join("")}
       </div>`
    : `<div class="public-empty">දැනට නිවේදන නැත.</div>`;
}

function renderMergedCommonContent() {
  const types = ["news", "gallery", "downloads"];

  types.forEach(type => {
    const subjectItems = collectionData.subjectContent.filter(item =>
      commonContentType(getSubjectContentType(item)) === type
    );

    const allItems = sortNewest([
      ...collectionData[type],
      ...subjectItems
    ]);

    renderCollection(type, allItems);
  });

  renderCollection("staff", sortNewest(collectionData.staff));

  renderCommonAnnouncements();
  renderSubjectContentSection();
}

/* =========================================
   PUBLIC EXCEL DATA
========================================= */

function ensureExcelSection() {
  let section = el("public-excel-records");

  if (section) return section;

  section = document.createElement("section");
  section.id = "public-excel-records";
  section.className = "public-records-section";

  const staffSection = el("staff-list");
  const downloadsSection = el("downloads-list");

  const anchor =
    staffSection?.closest("section") ||
    downloadsSection?.closest("section") ||
    document.querySelector("main") ||
    document.body;

  if (anchor.parentNode) {
    anchor.parentNode.insertBefore(section, anchor.nextSibling);
  } else {
    document.body.appendChild(section);
  }

  return section;
}

function publicExcelFieldRows(data) {
  if (!data || typeof data !== "object") return "";

  return Object.entries(data)
    .filter(([key, value]) =>
      !isPrivateField(key) &&
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ""
    )
    .map(([key, value]) => `
      <div class="public-record-line">
        <span class="public-record-label">${safeText(key)}:</span>
        <span class="public-record-value">${safeText(value)}</span>
      </div>
    `)
    .join("");
}

function renderExcelRecord(record) {
  const title =
    record.name ||
    record.title ||
    record.serial ||
    "වාර්තාව";

  const ordinaryFields = publicExcelFieldRows(record.publicData);

  const knownFields = [
    ["ලිපිනය", record.address],
    ["වසම", record.division],
    ["ව්‍යාපෘතිය", record.project],
    ["කාණ්ඩය", record.category]
  ]
    .filter(([, value]) => value && String(value).trim())
    .map(([label, value]) => `
      <div class="public-record-line">
        <span class="public-record-label">${safeText(label)}:</span>
        <span class="public-record-value">${safeText(value)}</span>
      </div>
    `)
    .join("");

  return `
    <article class="public-record-card">
      <h4>${safeText(title)}</h4>
      ${knownFields}
      ${ordinaryFields}
    </article>
  `;
}

function renderPublicExcelRecords(documents) {
  const section = ensureExcelSection();
  const grouped = new Map();

  documents.forEach(record => {
    const key = record.subjectKey || "other";

    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(record);
  });

  const groupsHtml = [...grouped.entries()]
    .map(([key, records]) => {
      const title = SUBJECT_NAMES[key] || key;

      return `
        <div class="public-subject-block">
          <h3 class="public-subject-title">${safeText(title)}</h3>
          <div class="public-record-grid">
            ${records.map(renderExcelRecord).join("")}
          </div>
        </div>
      `;
    })
    .join("");

  section.innerHTML = `
    <div class="public-records-heading">
      සමෘද්ධි දත්ත සහ තොරතුරු
    </div>

    <p class="public-records-intro">
      කඹුරුපිටිය ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ
      සමෘද්ධි අංශවල තොරතුරු.
    </p>

    ${
      documents.length
        ? groupsHtml
        : `<div class="public-empty">දැනට Excel දත්ත ඇතුළත් කර නැත.</div>`
    }
  `;
}

/* =========================================
   FIRESTORE LIVE LISTENERS
========================================= */

function listenToCollection(name) {
  const unsubscribe = onSnapshot(
    collection(db, name),
    snapshot => {
      collectionData[name] = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));

      renderMergedCommonContent();
    },
    error => {
      console.error(`${name} loading error:`, error);

      const containerIds = {
        news: "news-list",
        staff: "staff-list",
        gallery: "gallery-list",
        downloads: "downloads-list"
      };

      const container = el(containerIds[name]);

      if (container) {
        container.innerHTML = `
          <div class="public-empty">
            තොරතුරු ලබාගැනීමට නොහැකි විය.
            පසුව නැවත උත්සාහ කරන්න.
          </div>
        `;
      }
    }
  );

  listeners.push(unsubscribe);
}

function listenToSubjectContent() {
  const unsubscribe = onSnapshot(
    collection(db, "subjectContent"),
    snapshot => {
      collectionData.subjectContent = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));

      renderMergedCommonContent();
    },
    error => {
      console.error("Subject content loading error:", error);
      renderSubjectContentSection();
    }
  );

  listeners.push(unsubscribe);
}

function listenToPublicExcelRecords() {
  const unsubscribe = onSnapshot(
    collection(db, "publicSubjectRecords"),
    snapshot => {
      collectionData.excel = snapshot.docs
        .map(d => ({
          id: d.id,
          ...d.data()
        }))
        .filter(record =>
          record.dataType === "excelRecord" ||
          record.publicData
        );

      renderPublicExcelRecords(
        sortNewest(collectionData.excel)
      );
    },
    error => {
      console.error("Public Excel data error:", error);

      const section = ensureExcelSection();

      section.innerHTML = `
        <div class="public-empty">
          Excel දත්ත ලබාගැනීමට නොහැකි විය.
          කරුණාකර පසුව නැවත උත්සාහ කරන්න.
        </div>
      `;
    }
  );

  listeners.push(unsubscribe);
}

/* =========================================
   START PUBLIC WEBSITE
========================================= */

function startPublicWebsite() {
  ensureStyle();

  PUBLIC_COLLECTIONS.forEach(listenToCollection);

  listenToSubjectContent();

  listenToPublicExcelRecords();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startPublicWebsite, {
    once: true
  });
} else {
  startPublicWebsite();
}

window.addEventListener("beforeunload", () => {
  listeners.forEach(unsubscribe => {
    try {
      unsubscribe();
    } catch (error) {
      console.warn(error);
    }
  });
});
