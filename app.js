
import { db } from "./firebase-config.js";

import {
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// =====================================
// SAMURDHI KAMBURUPITIYA PUBLIC WEBSITE
// FIREBASE DATA CONNECTION
// =====================================

const newsContainer = document.getElementById("news-list");
const downloadsContainer = document.getElementById("downloads-list");

// =====================================
// SAFE TEXT
// =====================================

function addText(parent, tag, value, className = "") {
  const element = document.createElement(tag);
  element.textContent = value || "";

  if (className) {
    element.className = className;
  }

  parent.appendChild(element);
  return element;
}

// =====================================
// DATE DISPLAY
// =====================================

function formatDate(value) {
  if (!value) return "";

  if (typeof value === "string") {
    return value;
  }

  if (value.toDate) {
    return value.toDate().toLocaleDateString("si-LK");
  }

  return "";
}

// =====================================
// NEWS DISPLAY
// =====================================

function renderNews(snapshot) {
  if (!newsContainer) return;

  newsContainer.replaceChildren();

  if (snapshot.empty) {
    addText(
      newsContainer,
      "p",
      "දැනට පුවත් කිසිවක් පළ කර නැත."
    );
    return;
  }

  const newsItems = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  newsItems.sort((a, b) => {
    return String(b.date || "").localeCompare(
      String(a.date || "")
    );
  });

  newsItems.forEach(item => {
    const card = document.createElement("article");
    card.className = "news-card";

    addText(
      card,
      "h3",
      item.title || "මාතෘකාවක් නැත"
    );

    if (item.category) {
      addText(card, "p", item.category);
    }

    if (item.date) {
      addText(
        card,
        "p",
        "දිනය: " + formatDate(item.date)
      );
    }

    if (item.excerpt) {
      addText(card, "p", item.excerpt);
    }

    if (item.content) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");

      summary.textContent = "වැඩිදුර කියවන්න";

      const content = document.createElement("p");
      content.textContent = item.content;

      details.append(summary, content);
      card.appendChild(details);
    }

    newsContainer.appendChild(card);
  });
}

// =====================================
// DOWNLOADS DISPLAY
// =====================================

function isValidWebUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

function renderDownloads(snapshot) {
  if (!downloadsContainer) return;

  downloadsContainer.replaceChildren();

  if (snapshot.empty) {
    addText(
      downloadsContainer,
      "p",
      "දැනට බාගත කිරීමට ලේඛන කිසිවක් නැත."
    );
    return;
  }

  snapshot.forEach(documentItem => {
    const item = documentItem.data();

    const card = document.createElement("div");
    card.className = "download-item";

    const title = item.name || item.title || "ලේඛනය";

    addText(card, "h3", title);

    if (item.type) {
      addText(card, "p", "වර්ගය: " + item.type);
    }

    if (item.size) {
      addText(card, "p", "ප්‍රමාණය: " + item.size);
    }

    if (item.date) {
      addText(
        card,
        "p",
        "දිනය: " + formatDate(item.date)
      );
    }

    const downloadUrl = item.url;

    if (downloadUrl && isValidWebUrl(downloadUrl)) {
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.textContent = "බාගත කරන්න";
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      card.appendChild(link);
    } else {
      addText(
        card,
        "p",
        "බාගත කිරීමේ සබැඳිය තවම ඇතුළත් කර නැත."
      );
    }

    downloadsContainer.appendChild(card);
  });
}

// =====================================
// FIRESTORE NEWS CONNECTION
// =====================================

if (newsContainer) {
  onSnapshot(
    collection(db, "news"),

    snapshot => {
      renderNews(snapshot);
    },

    error => {
      console.error("News loading error:", error);

      newsContainer.textContent =
        "පුවත් ලබාගැනීමේදී දෝෂයක් ඇතිවිය. පසුව නැවත උත්සාහ කරන්න.";
    }
  );
}

// =====================================
// FIRESTORE DOWNLOADS CONNECTION
// =====================================

if (downloadsContainer) {
  onSnapshot(
    collection(db, "downloads"),

    snapshot => {
      renderDownloads(snapshot);
    },

    error => {
      console.error("Downloads loading error:", error);

      downloadsContainer.textContent =
        "ලේඛන ලබාගැනීමේදී දෝෂයක් ඇතිවිය. පසුව නැවත උත්සාහ කරන්න.";
    }
  );
}

console.log("Samurdhi Public Website Firebase connection started.");
