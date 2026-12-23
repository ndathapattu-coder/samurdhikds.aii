
import { db } from "./firebase-config.js";

import {
  collection,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// =====================================
// SAMURDHI KAMBURUPITIYA PUBLIC WEBSITE
// COMPLETE FIREBASE CONNECTION
// =====================================

const newsContainer = document.getElementById("news-list");
const staffContainer = document.getElementById("staff-list");
const galleryContainer = document.getElementById("gallery-list");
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
// VALIDATE WEB URL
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

// =====================================
// SAFE IMAGE
// =====================================

function addImage(parent, url, alt, className = "") {
  if (!url || !isValidWebUrl(url)) return null;

  const image = document.createElement("img");

  image.src = url;
  image.alt = alt || "Samurdhi image";
  image.loading = "lazy";
  image.referrerPolicy = "no-referrer";

  if (className) {
    image.className = className;
  }

  image.addEventListener("error", () => {
    image.remove();
  });

  parent.appendChild(image);

  return image;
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
// EMPTY MESSAGE
// =====================================

function showEmpty(container, message) {
  if (!container) return;

  container.replaceChildren();
  addText(container, "p", message);
}

// =====================================
// NEWS DISPLAY
// =====================================

function renderNews(snapshot) {
  if (!newsContainer) return;

  newsContainer.replaceChildren();

  if (snapshot.empty) {
    showEmpty(
      newsContainer,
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
// STAFF DISPLAY
// =====================================

function renderStaff(snapshot) {
  if (!staffContainer) return;

  staffContainer.replaceChildren();

  if (snapshot.empty) {
    showEmpty(
      staffContainer,
      "නිලධාරීන්ගේ තොරතුරු තවම ඇතුළත් කර නැත."
    );
    return;
  }

  snapshot.forEach(documentItem => {
    const item = documentItem.data();

    const card = document.createElement("article");
    card.className = "staff-card";

    const photo = item.photo || item.imageUrl || "";

    if (photo) {
      addImage(
        card,
        photo,
        item.name || "නිලධාරියාගේ ඡායාරූපය",
        "staff-photo"
      );
    }

    addText(
      card,
      "h3",
      item.name || "නම සඳහන් කර නැත"
    );

    const designation = item.designation || item.position;

    if (designation) {
      addText(card, "p", designation);
    }

    if (item.phone) {
      const phone = document.createElement("a");
      phone.href = "tel:" + String(item.phone).replace(/[^\d+]/g, "");
      phone.textContent = "දුරකථන: " + item.phone;
      card.appendChild(phone);
    }

    if (item.email) {
      const email = document.createElement("a");
      email.href = "mailto:" + item.email;
      email.textContent = item.email;
      card.appendChild(email);
    }

    staffContainer.appendChild(card);
  });
}

// =====================================
// GALLERY DISPLAY
// =====================================

function renderGallery(snapshot) {
  if (!galleryContainer) return;

  galleryContainer.replaceChildren();

  if (snapshot.empty) {
    showEmpty(
      galleryContainer,
      "දැනට ඡායාරූප කිසිවක් ඇතුළත් කර නැත."
    );
    return;
  }

  snapshot.forEach(documentItem => {
    const item = documentItem.data();

    const card = document.createElement("article");
    card.className = "gallery-card";

    const imageUrl = item.image || item.imageUrl || "";

    if (imageUrl) {
      addImage(
        card,
        imageUrl,
        item.caption || item.title || "ගැලරි ඡායාරූපය",
        "gallery-photo"
      );
    } else {
      addText(
        card,
        "p",
        "ඡායාරූප සබැඳියක් ඇතුළත් කර නැත."
      );
    }

    const caption = item.caption || item.title;

    if (caption) {
      addText(card, "h3", caption);
    }

    galleryContainer.appendChild(card);
  });
}

// =====================================
// DOWNLOADS DISPLAY
// =====================================

function renderDownloads(snapshot) {
  if (!downloadsContainer) return;

  downloadsContainer.replaceChildren();

  if (snapshot.empty) {
    showEmpty(
      downloadsContainer,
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
// FIRESTORE LIVE CONNECTION
// =====================================

function connectCollection(name, container, renderFunction, errorMessage) {
  if (!container) return;

  onSnapshot(
    collection(db, name),

    snapshot => {
      renderFunction(snapshot);
    },

    error => {
      console.error(name + " loading error:", error);

      container.textContent = errorMessage;
    }
  );
}

// NEWS
connectCollection(
  "news",
  newsContainer,
  renderNews,
  "පුවත් ලබාගැනීමේදී දෝෂයක් ඇතිවිය. පසුව නැවත උත්සාහ කරන්න."
);

// STAFF
connectCollection(
  "staff",
  staffContainer,
  renderStaff,
  "නිලධාරීන්ගේ තොරතුරු ලබාගැනීමේදී දෝෂයක් ඇතිවිය."
);

// GALLERY
connectCollection(
  "gallery",
  galleryContainer,
  renderGallery,
  "ඡායාරූප ලබාගැනීමේදී දෝෂයක් ඇතිවිය."
);

// DOWNLOADS
connectCollection(
  "downloads",
  downloadsContainer,
  renderDownloads,
  "ලේඛන ලබාගැනීමේදී දෝෂයක් ඇතිවිය. පසුව නැවත උත්සාහ කරන්න."
);

console.log(
  "Samurdhi Public Website: All four Firebase connections started."
);

