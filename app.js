
/* =========================================================
   SAMURDHI DEVELOPMENT DEPARTMENT
   KAMBURUPITIYA - MAIN APPLICATION
   Firebase Authentication + Firestore + Storage
   ========================================================= */

import { auth, db, storage } from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-storage.js";

/* =========================================================
   GLOBAL DATA
   ========================================================= */

const collections = {
  news: [],
  staff: [],
  downloads: [],
  gallery: []
};

const collectionNames = {
  news: "news",
  staff: "staff",
  downloads: "downloads",
  gallery: "gallery"
};

let activeFormType = "";
let editingDocumentId = null;

/* =========================================================
   COMMON FUNCTIONS
   ========================================================= */

const getElement = (id) => document.getElementById(id);

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function showMessage(message) {
  alert(message);
}

function openModal(id) {
  const modal = getElement(id);
  if (!modal) return;

  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = getElement(id);
  if (!modal) return;

  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
}

function showEmpty(container, message) {
  if (container) {
    container.innerHTML =
      `<p class="loading-placeholder">${escapeHTML(message)}</p>`;
  }
}

/* =========================================================
   FIREBASE DATA CONNECTION
   ========================================================= */

function loadCollection(type) {
  const containerIds = {
    news: "news-container",
    staff: "staff-container",
    downloads: "downloads-list",
    gallery: "gallery-container"
  };

  const container = getElement(containerIds[type]);

  if (container) {
    showEmpty(container, "දත්ත ලබාගනිමින් පවතී...");
  }

  const dataQuery = query(
    collection(db, collectionNames[type]),
    orderBy("createdAt", "desc")
  );

  onSnapshot(
    dataQuery,
    snapshot => {
      collections[type] = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderAll();
      renderAdminTables();
    },
    error => {
      console.error(`Firebase ${type} error:`, error);

      if (container) {
        showEmpty(
          container,
          "දත්ත ලබාගැනීමට නොහැකියි. Firebase Firestore Rules පරීක්ෂා කරන්න."
        );
      }
    }
  );
}

function renderAll() {
  renderNews();
  renderStaff();
  renderDownloads();
  renderGallery();
}

/* =========================================================
   NEWS
   ========================================================= */

function renderNews(filter = "all") {
  const container = getElement("news-container");
  if (!container) return;

  const items = collections.news.filter(item =>
    filter === "all" || item.category === filter
  );

  if (!items.length) {
    showEmpty(container, "දැනට පුවත් කිසිවක් නොමැත.");
    return;
  }

  container.innerHTML = items.map(item => `
    <article class="news-card">
      <div class="news-img-holder">
        ${item.image
          ? `<img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}">`
          : `<span class="news-placeholder-icon">📰</span>`
        }
        <span class="news-badge">
          ${escapeHTML(item.category || "announcement")}
        </span>
      </div>

      <div class="news-content">
        <div class="news-date">${escapeHTML(item.date || "")}</div>
        <h3 class="news-title">${escapeHTML(item.title)}</h3>
        <p class="news-excerpt">${escapeHTML(item.excerpt || "")}</p>

        <button type="button"
          class="news-readmore"
          onclick="showNewsDetail('${escapeHTML(item.id)}')">
          වැඩිදුර කියවන්න →
        </button>
      </div>
    </article>
  `).join("");
}

window.showNewsDetail = function(id) {
  const item = collections.news.find(news => news.id === id);
  if (!item) return;

  const container = getElement("branch-modal-content");

  container.innerHTML = `
    <div class="modal-header-section">
      <h2 class="modal-header-title">${escapeHTML(item.title)}</h2>
    </div>
    <div class="modal-body-content">
      <p>දිනය: ${escapeHTML(item.date || "")}</p>
      ${item.image
        ? `<img src="${escapeHTML(item.image)}" alt="" style="width:100%;border-radius:10px;">`
        : ""
      }
      <p>${escapeHTML(item.content || item.excerpt || "")}</p>
    </div>
  `;

  openModal("branch-modal");
};

/* =========================================================
   STAFF
   ========================================================= */

function renderStaff() {
  const container = getElement("staff-container");
  if (!container) return;

  if (!collections.staff.length) {
    showEmpty(container, "නිලධාරී තොරතුරු ඉදිරියේදී එක් කරනු ලැබේ.");
    return;
  }

  container.innerHTML = collections.staff.map(item => `
    <article class="staff-card">
      <img
        src="${escapeHTML(item.photo || "assets/default-profile.png")}"
        alt="${escapeHTML(item.name)}"
        onerror="this.style.display='none'">

      <div class="staff-content">
        <h3>${escapeHTML(item.name)}</h3>
        <p>${escapeHTML(item.designation)}</p>
        ${item.phone
          ? `<p>දුරකථන: ${escapeHTML(item.phone)}</p>`
          : ""
        }
        ${item.email
          ? `<p><a href="mailto:${escapeHTML(item.email)}">${escapeHTML(item.email)}</a></p>`
          : ""
        }
      </div>
    </article>
  `).join("");
}

/* =========================================================
   DOWNLOADS
   ========================================================= */

function renderDownloads() {
  const container = getElement("downloads-list");
  if (!container) return;

  if (!collections.downloads.length) {
    container.innerHTML =
      `<tr><td colspan="5">දැනට බාගත කිරීම් නොමැත.</td></tr>`;
    return;
  }

  container.innerHTML = collections.downloads.map(item => `
    <tr>
      <td>${escapeHTML(item.name)}</td>
      <td>${escapeHTML(item.type || "PDF")}</td>
      <td>${escapeHTML(item.size || "-")}</td>
      <td>${escapeHTML(item.date || "")}</td>
      <td>
        ${item.fileUrl
          ? `<a class="btn-download"
               href="${escapeHTML(item.fileUrl)}"
               target="_blank"
               rel="noopener"
               download>බාගත කරන්න</a>`
          : "ගොනුවක් නැත"
        }
      </td>
    </tr>
  `).join("");
}

/* =========================================================
   GALLERY
   ========================================================= */

function renderGallery() {
  const container = getElement("gallery-container");
  if (!container) return;

  if (!collections.gallery.length) {
    showEmpty(container, "ඡායාරූප ඉදිරියේදී එක් කරනු ලැබේ.");
    return;
  }

  container.innerHTML = collections.gallery.map(item => `
    <div class="gallery-item">
      <img
        src="${escapeHTML(item.image || "")}"
        alt="${escapeHTML(item.caption || "")}"
        onclick="openGalleryImage('${escapeHTML(item.id)}')">

      <p>${escapeHTML(item.caption || "")}</p>
    </div>
  `).join("");
}

window.openGalleryImage = function(id) {
  const item = collections.gallery.find(photo => photo.id === id);
  if (!item) return;

  getElement("lightbox-image").src = item.image || "";
  getElement("lightbox-caption").textContent = item.caption || "";

  openModal("lightbox-modal");
};

/* =========================================================
   ADMIN LOGIN - FIREBASE AUTHENTICATION
   ========================================================= */

function setupAdminLogin() {
  const loginForm = getElement("admin-login-form");
  if (!loginForm) return;

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = getElement("admin-username").value.trim();
    const password = getElement("admin-password").value;
    const errorMessage = getElement("login-error");
    const loginButton = getElement("admin-login-btn");

    errorMessage.classList.add("hide");
    loginButton.disabled = true;
    loginButton.textContent = "පිවිසෙමින්...";

    try {
      await signInWithEmailAndPassword(auth, email, password);
      loginForm.reset();
    } catch (error) {
      console.error("Login error:", error);

      errorMessage.textContent =
        "පිවිසුම අසාර්ථකයි. Email සහ Password පරීක්ෂා කරන්න.";
      errorMessage.classList.remove("hide");
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "පිවිසෙන්න";
    }
  });

  const logoutButton = getElement("admin-logout-btn");

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      try {
        await signOut(auth);
        closeModal("admin-modal");
      } catch (error) {
        console.error(error);
        showMessage("Logout කිරීමේදී ගැටලුවක් ඇතිවිය.");
      }
    });
  }

  onAuthStateChanged(auth, user => {
    const loginView = getElement("admin-login-view");
    const dashboard = getElement("admin-dashboard-view");

    if (user) {
      loginView?.classList.add("hide");
      dashboard?.classList.remove("hide");
    } else {
      loginView?.classList.remove("hide");
      dashboard?.classList.add("hide");
    }
  });
}

/* =========================================================
   ADMIN PANEL OPENING
   ========================================================= */

function setupAdminPanel() {
  document.querySelectorAll(".admin-link-trigger").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      openModal("admin-modal");
    });
  });

  document.querySelectorAll(".admin-tab-btn").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab-btn").forEach(tab =>
        tab.classList.remove("active")
      );

      document.querySelectorAll(".admin-tab-content").forEach(panel =>
        panel.classList.remove("active")
      );

      button.classList.add("active");

      const target = getElement(button.dataset.target);
      target?.classList.add("active");
    });
  });

  const addButtons = {
    "btn-add-news-modal": "news",
    "btn-add-staff-modal": "staff",
    "btn-add-download-modal": "downloads",
    "btn-add-gallery-modal": "gallery"
  };

  Object.entries(addButtons).forEach(([buttonId, type]) => {
    getElement(buttonId)?.addEventListener("click", () => {
      openAdminForm(type);
    });
  });

  getElement("admin-universal-form")?.addEventListener(
    "submit",
    saveAdminForm
  );

  getElement("btn-cancel-admin-form")?.addEventListener("click", () => {
    closeModal("admin-form-modal");
  });

  getElement("admin-form-close-btn")?.addEventListener("click", () => {
    closeModal("admin-form-modal");
  });
}

/* =========================================================
   ADMIN FORM
   ========================================================= */

const formFields = {
  news: [
    ["title", "පුවත් මාතෘකාව", "text", true],
    ["category", "වර්ගය", "select", true],
    ["date", "දිනය", "date", true],
    ["excerpt", "කෙටි විස්තරය", "textarea", true],
    ["content", "සම්පූර්ණ විස්තරය", "textarea", true],
    ["image", "ඡායාරූපය", "file", false]
  ],

  staff: [
    ["name", "නිලධාරියාගේ නම", "text", true],
    ["designation", "තනතුර", "text", true],
    ["phone", "දුරකථනය", "text", false],
    ["email", "Email", "email", false],
    ["photo", "ඡායාරූපය", "file", false]
  ],

  downloads: [
    ["name", "ලේඛනයේ නම", "text", true],
    ["type", "ගොනු වර්ගය (PDF/DOC)", "text", true],
    ["size", "ගොනුවේ ප්‍රමාණය", "text", false],
    ["date", "දිනය", "date", false],
    ["file", "බාගත කිරීමට ගොනුව", "file", true]
  ],

  gallery: [
    ["caption", "ඡායාරූප විස්තරය", "text", true],
    ["image", "ඡායාරූපය", "file", true]
  ]
};

function openAdminForm(type, id = null) {
  if (!auth.currentUser) {
    showMessage("පළමුව Admin Login වන්න.");
    return;
  }

  activeFormType = type;
  editingDocumentId = id;

  const item = id
    ? collections[type].find(entry => entry.id === id)
    : {};

  const title = getElement("admin-form-title");
  const fieldsContainer = getElement("dynamic-form-fields");

  title.textContent = id
    ? "තොරතුරු සංස්කරණය කරන්න"
    : "නව තොරතුරු එක් කරන්න";

  fieldsContainer.innerHTML = formFields[type].map(
    ([name, label, inputType, required]) => {
      let field = "";

      if (inputType === "select") {
        field = `
          <select id="field-${name}" ${required ? "required" : ""}>
            <option value="announcement">නිවේදන</option>
            <option value="project">ව්‍යාපෘති</option>
            <option value="circular">චක්‍රලේඛ</option>
            <option value="notice">දැනුම්දීම්</option>
          </select>`;
      } else if (inputType === "textarea") {
        field = `
          <textarea id="field-${name}" rows="4"
            ${required ? "required" : ""}>${escapeHTML(item?.[name] || "")}</textarea>`;
      } else if (inputType === "file") {
        field = `
          <input id="field-${name}" type="file"
            accept="${name === "file" ? ".pdf,.doc,.docx" : "image/*"}"
            ${required && !id ? "required" : ""}>
          <small>${item?.[name] ? "දැනට ගොනුවක් ඇත. අලුත් එකක් තෝරන්නේ නම් එය වෙනස් වේ." : ""}</small>`;
      } else {
        field = `
          <input id="field-${name}" type="${inputType}"
            value="${escapeHTML(item?.[name] || "")}"
            ${required ? "required" : ""}>`;
      }

      return `
        <div class="form-group">
          <label for="field-${name}">${label}</label>
          ${field}
        </div>`;
    }
  ).join("");

  openModal("admin-form-modal");
}

/* =========================================================
   FILE UPLOAD
   ========================================================= */

async function uploadFile(file, folder) {
  if (!file) return null;

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = `${folder}/${Date.now()}_${safeName}`;
  const fileRef = ref(storage, filePath);

  await uploadBytes(fileRef, file);

  return await getDownloadURL(fileRef);
}

/* =========================================================
   SAVE ADMIN DATA
   ========================================================= */

async function saveAdminForm(event) {
  event.preventDefault();

  if (!auth.currentUser) {
    showMessage("පළමුව Admin Login වන්න.");
    return;
  }

  const form = getElement("admin-universal-form");
  const submitButton = form.querySelector('button[type="submit"]');

  submitButton.disabled = true;
  submitButton.textContent = "සුරකිමින්...";

  try {
    const data = {};

    for (const [name] of formFields[activeFormType]) {
      const input = getElement(`field-${name}`);

      if (!input) continue;

      if (input.type === "file") {
        const file = input.files[0];

        if (file) {
          const folder = activeFormType === "downloads"
            ? "documents"
            : "images";

          const url = await uploadFile(file, folder);

          if (activeFormType === "staff") data.photo = url;
          if (activeFormType === "gallery") data.image = url;
          if (activeFormType === "news") data.image = url;
          if (activeFormType === "downloads") data.fileUrl = url;
        }
      } else {
        data[name] = input.value.trim();
      }
    }

    if (activeFormType === "downloads" && !data.fileUrl && !editingDocumentId) {
      throw new Error("බාගත කිරීමට ගොනුවක් තෝරන්න.");
    }

    const collectionRef = collection(db, collectionNames[activeFormType]);

    if (editingDocumentId) {
      const existing = collections[activeFormType].find(
        item => item.id === editingDocumentId
      );

      if (existing) {
        ["photo", "image", "fileUrl"].forEach(key => {
          if (!data[key] && existing[key]) {
            data[key] = existing[key];
          }
        });
      }

      await updateDoc(
        doc(db, collectionNames[activeFormType], editingDocumentId),
        data
      );
    } else {
      data.createdAt = new Date().toISOString();
      await addDoc(collectionRef, data);
    }

    form.reset();
    closeModal("admin-form-modal");
    showMessage("දත්ත සාර්ථකව සුරැකුණා.");

  } catch (error) {
    console.error("Save error:", error);
    showMessage(error.message || "දත්ත සුරැකීම අසාර්ථකයි. Firebase Rules පරීක්ෂා කරන්න.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "සුරකින්න";
  }
}

/* =========================================================
   ADMIN TABLES
   ========================================================= */

function renderAdminTables() {
  const tableIds = {
    news: "admin-news-table-body",
    staff: "admin-staff-table-body",
    downloads: "admin-downloads-table-body",
    gallery: "admin-gallery-table-body"
  };

  Object.entries(tableIds).forEach(([type, tableId]) => {
    const table = getElement(tableId);
    if (!table) return;

    table.innerHTML = collections[type].map(item => {
      const name = item.title || item.name || item.caption || "තොරතුරු";

      return `
        <tr>
          <td>${escapeHTML(name)}</td>
          <td class="admin-actions-cell">
            <button type="button"
              onclick="editAdminItem('${type}','${escapeHTML(item.id)}')">
              සංස්කරණය
            </button>
            <button type="button"
              onclick="deleteAdminItem('${type}','${escapeHTML(item.id)}')">
              මකන්න
            </button>
          </td>
        </tr>`;
    }).join("");
  });
}

window.editAdminItem = function(type, id) {
  openAdminForm(type, id);
};

window.deleteAdminItem = async function(type, id) {
  if (!auth.currentUser) {
    showMessage("පළමුව Admin Login වන්න.");
    return;
  }

  if (!confirm("මෙම තොරතුර මකා දැමීමට අවශ්‍යද?")) return;

  try {
    await deleteDoc(doc(db, collectionNames[type], id));
    showMessage("තොරතුර මකා දැමුවා.");
  } catch (error) {
    console.error(error);
    showMessage("මකා දැමීමට නොහැකියි. Firebase Rules පරීක්ෂා කරන්න.");
  }
};

/* =========================================================
   MOBILE NAVIGATION
   ========================================================= */

function setupNavigation() {
  const toggle = document.querySelector(".mobile-nav-toggle");
  const navigation = getElement("primary-navigation");

  if (!toggle || !navigation) return;

  toggle.addEventListener("click", () => {
    const opened = toggle.getAttribute("aria-expanded") === "true";

    toggle.setAttribute("aria-expanded", String(!opened));
    navigation.classList.toggle("active");
  });

  navigation.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", "false");
      navigation.classList.remove("active");
    });
  });
}

/* =========================================================
   DARK / LIGHT THEME
   ========================================================= */

function setupTheme() {
  const button = getElement("theme-toggle");
  const label = getElement("theme-text");

  const savedTheme = localStorage.getItem("theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
  }

  function updateLabel() {
    if (label) {
      label.textContent = document.body.classList.contains("dark-mode")
        ? "අඳුරු මාදිලිය"
        : "ආලෝක මාදිලිය";
    }
  }

  updateLabel();

  button?.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    localStorage.setItem(
      "theme",
      document.body.classList.contains("dark-mode") ? "dark" : "light"
    );

    updateLabel();
  });
}

/* =========================================================
   HERO SLIDER
   ========================================================= */

function setupHeroSlider() {
  const slides = [...document.querySelectorAll(".hero-slide")];
  const dots = [...document.querySelectorAll(".slider-dot")];

  if (!slides.length) return;

  let current = 0;
  let timer;

  function showSlide(index) {
    current = (index + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      slide.classList.toggle("active", i === current);
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle("active", i === current);
    });
  }

  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => showSlide(current + 1), 5000);
  }

  getElement("next-arrow")?.addEventListener("click", () => {
    showSlide(current + 1);
    startTimer();
  });

  getElement("prev-arrow")?.addEventListener("click", () => {
    showSlide(current - 1);
    startTimer();
  });

  document.querySelectorAll(".next-arrow").forEach(button => {
    button.addEventListener("click", () => {
      showSlide(current + 1);
      startTimer();
    });
  });

  document.querySelectorAll(".prev-arrow").forEach(button => {
    button.addEventListener("click", () => {
      showSlide(current - 1);
      startTimer();
    });
  });

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => {
      showSlide(index);
      startTimer();
    });
  });

  showSlide(0);
  startTimer();
}

/* =========================================================
   SCROLL ANIMATIONS
   ========================================================= */

function setupScrollAnimations() {
  const elements = document.querySelectorAll(".animate-on-scroll");

  if (!("IntersectionObserver" in window)) {
    elements.forEach(element => element.classList.add("active"));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("active");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  elements.forEach(element => observer.observe(element));
}

/* =========================================================
   MODAL CLOSE BUTTONS
   ========================================================= */

function setupModalClosing() {
  document.querySelectorAll(".modal").forEach(modal => {
    modal.querySelector(".modal-overlay")?.addEventListener("click", () => {
      closeModal(modal.id);
    });

    modal.querySelector(".modal-close")?.addEventListener("click", () => {
      closeModal(modal.id);
    });

    modal.querySelector(".lightbox-close")?.addEventListener("click", () => {
      closeModal(modal.id);
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal.active").forEach(modal => {
        closeModal(modal.id);
      });
    }
  });
}

/* =========================================================
   NEWS FILTERS
   ========================================================= */

function setupNewsFilters() {
  document.querySelectorAll(".tab-btn").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(item =>
        item.classList.remove("active")
      );

      button.classList.add("active");
      renderNews(button.dataset.filter || "all");
    });
  });
}

/* =========================================================
   CONTACT FORM
   ========================================================= */

function setupContactForm() {
  const form = getElement("contact-form");
  if (!form) return;

  form.addEventListener("submit", event => {
    event.preventDefault();

    const name = getElement("contact-name").value.trim();
    const email = getElement("contact-email").value.trim();
    const message = getElement("contact-message").value.trim();

    const subject = encodeURIComponent("වෙබ් අඩවිය හරහා ලැබුණු පණිවිඩයක්");
    const body = encodeURIComponent(
      `නම: ${name}\nEmail: ${email}\n\nපණිවිඩය:\n${message}`
    );

    window.location.href =
      `mailto:samurdhikambu@gmail.com?subject=${subject}&body=${body}`;

    getElement("contact-success")?.classList.remove("hide");
  });
}

/* =========================================================
   INITIALIZE WEBSITE
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  setupNavigation();
  setupTheme();
  setupHeroSlider();
  setupScrollAnimations();
  setupModalClosing();
  setupNewsFilters();
  setupContactForm();
  setupAdminLogin();
  setupAdminPanel();

  const year = getElement("current-year");
  if (year) year.textContent = new Date().getFullYear();

  loadCollection("news");
  loadCollection("staff");
  loadCollection("downloads");
  loadCollection("gallery");
});
