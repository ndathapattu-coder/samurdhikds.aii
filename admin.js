
import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";


// =====================================
// ADMIN SECURITY
// =====================================

const ADMIN_UID = "FAjdCLTXxPhUVcFI9g4hvtW39mR2";
const ADMIN_EMAIL = "ndathapattu@gmail.com";

const OFFICER_UID = "kveRSr0Z3RO0JFouP5xXAhofNf83";
const OFFICER_EMAIL = "samurdhikambu@gmail.com";

let currentRole = null;

const message = document.getElementById("admin-message");
const logoutButton = document.getElementById("logout-button");


// =====================================
// COLLECTION SETTINGS
// =====================================

const collections = {
  news: {
    title: "පුවත්",
    list: "admin-news-list",
    fields: [
      { name: "title", label: "පුවත් මාතෘකාව", required: true },
      { name: "category", label: "වර්ගය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "excerpt", label: "කෙටි විස්තරය" },
      { name: "content", label: "සම්පූර්ණ විස්තරය", type: "textarea" }
    ]
  },

  staff: {
    title: "නිලධාරීන්",
    list: "admin-staff-list",
    fields: [
      { name: "name", label: "නම", required: true },
      { name: "designation", label: "තනතුර" },
      { name: "phone", label: "දුරකථන අංකය" },
      { name: "email", label: "Email" },
      { name: "photo", label: "ඡායාරූප URL", type: "url" }
    ]
  },

  downloads: {
    title: "බාගත කිරීම්",
    list: "admin-downloads-list",
    fields: [
      { name: "name", label: "ලේඛනයේ නම", required: true },
      { name: "type", label: "ලේඛන වර්ගය" },
      { name: "size", label: "ගොනුවේ ප්‍රමාණය" },
      { name: "date", label: "දිනය", type: "date" },
      { name: "url", label: "බාගත කිරීමේ URL", type: "url", required: true }
    ]
  },

  gallery: {
    title: "ඡායාරූප ගැලරිය",
    list: "admin-gallery-list",
    fields: [
      { name: "caption", label: "ඡායාරූප විස්තරය", required: true },
      { name: "image", label: "ඡායාරූප URL", type: "url", required: true }
    ]
  }
};


// =====================================
// SAVED DATA
// =====================================

const savedData = {
  news: [],
  staff: [],
  downloads: [],
  gallery: []
};


// =====================================
// HTML SECURITY
// =====================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}


// =====================================
// SHOW MESSAGE
// =====================================

function showMessage(text, error = false) {
  if (!message) return;

  message.textContent = text;
  message.style.color = error ? "#c62828" : "#087a43";
}


// =====================================
// CREATE ADMIN FORMS
// =====================================

function createForms() {

  Object.entries(collections).forEach(([key, config]) => {

    const container = document.getElementById(config.list);

    if (!container) {
      console.error("Admin container not found:", config.list);
      return;
    }

    const fieldsHTML = config.fields.map(field => {

      const required = field.required ? "required" : "";
      const type = field.type || "text";

      if (type === "textarea") {
        return `
          <label>${escapeHTML(field.label)}</label>
          <textarea name="${field.name}" ${required}></textarea>
        `;
      }

      return `
        <label>${escapeHTML(field.label)}</label>
        <input
          type="${type}"
          name="${field.name}"
          ${required}
        >
      `;

    }).join("");

    container.innerHTML = `
      <form class="admin-form" data-collection="${key}">

        <input type="hidden" name="editId">

        ${fieldsHTML}

        <button type="submit" class="save-button">
          Save
        </button>

        <button
          type="button"
          class="cancel-button"
          data-action="cancel"
          data-collection="${key}"
        >
          Cancel
        </button>

      </form>

      <div class="admin-items" id="${key}-items">
        දත්ත ලබාගනිමින් පවතී...
      </div>
    `;

  });

}


// =====================================
// LOAD FIRESTORE DATA
// =====================================

async function loadData() {

  try {

    for (const key of Object.keys(collections)) {

      const snapshot = await getDocs(collection(db, key));

      savedData[key] = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderItems(key);

    }

    showMessage("සියලුම දත්ත සාර්ථකව ලබාගත්තා.");

  } catch (error) {

    console.error("Data loading error:", error);

    showMessage(
      "දත්ත ලබාගැනීමට නොහැකි වුණා. Firebase Rules පරීක්ෂා කරන්න.",
      true
    );

  }

}


// =====================================
// GET DISPLAY VALUE
// =====================================

function getDisplayValue(key, item) {

  if (key === "news") return item.title;

  if (key === "staff") return item.name;

  if (key === "downloads") return item.name || item.title;

  if (key === "gallery") return item.caption || item.title;

  return "";

}


// =====================================
// DISPLAY DATA
// =====================================

function renderItems(key) {

  const container = document.getElementById(key + "-items");

  if (!container) return;

  if (!savedData[key].length) {
    container.innerHTML = "<p>දැනට දත්ත ඇතුළත් කර නැත.</p>";
    return;
  }

  container.innerHTML = savedData[key].map(item => {

    const description =
      item.excerpt ||
      item.designation ||
      item.position ||
      item.type ||
      item.url ||
      item.image ||
      "";

    const deleteButton = currentRole === "superadmin"
      ? `
        <button
          type="button"
          data-action="delete"
          data-collection="${key}"
          data-id="${escapeHTML(item.id)}"
        >
          Delete
        </button>
      `
      : "";

    return `
      <div class="admin-item">

        <h3>${escapeHTML(getDisplayValue(key, item))}</h3>

        <p>${escapeHTML(description)}</p>

        <button
          type="button"
          data-action="edit"
          data-collection="${key}"
          data-id="${escapeHTML(item.id)}"
        >
          Edit
        </button>

        ${deleteButton}

      </div>
    `;

  }).join("");

}


// =====================================
// SAVE DATA
// =====================================

document.addEventListener("submit", async event => {

  const form = event.target.closest(".admin-form");

  if (!form) return;

  event.preventDefault();

  if (!currentRole) {
    showMessage("Login අවසරය පරීක්ෂා කරන්න.", true);
    return;
  }

  const key = form.dataset.collection;
  const config = collections[key];

  if (!config) return;

  const editId = form.elements.editId.value;

  const data = {};

  config.fields.forEach(field => {
    data[field.name] = form.elements[field.name].value.trim();
  });

  // Staff compatibility
  if (key === "staff") {
    data.position = data.designation;
  }

  // Downloads compatibility
  if (key === "downloads") {
    data.title = data.name;
  }

  // Gallery compatibility
  if (key === "gallery") {
    data.title = data.caption;
    data.imageUrl = data.image;
  }

  try {

    if (editId) {

      await updateDoc(doc(db, key, editId), {
        ...data,
        updatedAt: serverTimestamp()
      });

      showMessage("දත්ත සාර්ථකව සංස්කරණය කළා.");

    } else {

      await addDoc(collection(db, key), {
        ...data,
        createdAt: serverTimestamp()
      });

      showMessage("නව දත්ත සාර්ථකව එකතු කළා.");

    }

    form.reset();
    form.elements.editId.value = "";

    await loadData();

  } catch (error) {

    console.error("Save error:", error);

    showMessage(
      "දත්ත Save කිරීමට නොහැකි වුණා. Firebase Rules පරීක්ෂා කරන්න.",
      true
    );

  }

});


// =====================================
// EDIT / DELETE / CANCEL
// =====================================

document.addEventListener("click", async event => {

  const button = event.target.closest("button[data-action]");

  if (!button) return;

  const action = button.dataset.action;
  const key = button.dataset.collection;

  if (!collections[key]) return;

  if (action === "cancel") {

    const form = document.querySelector(
      `.admin-form[data-collection="${key}"]`
    );

    if (!form) return;

    form.reset();
    form.elements.editId.value = "";

    showMessage("සංස්කරණය අවලංගු කළා.");

    return;
  }

  const id = button.dataset.id;

  const item = savedData[key].find(data => data.id === id);

  if (!item) return;

  if (action === "edit") {

    const form = document.querySelector(
      `.admin-form[data-collection="${key}"]`
    );

    if (!form) return;

    form.elements.editId.value = id;

    collections[key].fields.forEach(field => {

      let value = item[field.name] ?? "";

      if (key === "staff" && field.name === "designation") {
        value = item.designation || item.position || "";
      }

      if (key === "downloads" && field.name === "name") {
        value = item.name || item.title || "";
      }

      if (key === "gallery" && field.name === "caption") {
        value = item.caption || item.title || "";
      }

      if (key === "gallery" && field.name === "image") {
        value = item.image || item.imageUrl || "";
      }

      form.elements[field.name].value = value;

    });

    form.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    showMessage("දත්ත සංස්කරණය කරන්න.");

    return;
  }


  // DELETE - SUPER ADMIN ONLY

  if (action === "delete") {

    if (currentRole !== "superadmin") {
      showMessage("Delete කිරීමට Super Admin අවසර අවශ්‍යයි.", true);
      return;
    }

    const confirmed = window.confirm(
      "මෙම දත්ත මකා දැමීමට ඔබට විශ්වාසද?"
    );

    if (!confirmed) return;

    try {

      await deleteDoc(doc(db, key, id));

      showMessage("දත්ත සාර්ථකව මකා දැමුවා.");

      await loadData();

    } catch (error) {

      console.error("Delete error:", error);

      showMessage(
        "දත්ත මකා දැමීමට නොහැකි වුණා. Firebase Rules පරීක්ෂා කරන්න.",
        true
      );

    }

  }

});


// =====================================
// LOGOUT
// =====================================

if (logoutButton) {

  logoutButton.addEventListener("click", async () => {

    try {

      await signOut(auth);

      window.location.replace("login.html");

    } catch (error) {

      console.error("Logout error:", error);

      showMessage("Logout කිරීමට නොහැකි වුණා.", true);

    }

  });

}


// =====================================
// SECURE ADMIN AUTHENTICATION CHECK
// =====================================

onAuthStateChanged(auth, async user => {

  if (!user) {

    currentRole = null;

    window.location.replace("login.html");

    return;
  }

  const isSuperAdmin =
    user.uid === ADMIN_UID &&
    user.email?.toLowerCase() === ADMIN_EMAIL;

  const isOfficer =
    user.uid === OFFICER_UID &&
    user.email?.toLowerCase() === OFFICER_EMAIL;

  if (!isSuperAdmin && !isOfficer) {

    currentRole = null;

    alert("මෙම Account එකට Admin අවසර නැත.");

    try {
      await signOut(auth);
    } catch (error) {
      console.error("Unauthorized logout error:", error);
    }

    window.location.replace("login.html");

    return;
  }

  currentRole = isSuperAdmin ? "superadmin" : "officer";

  if (isSuperAdmin) {
    showMessage("Super Admin ලෙස පිවිස ඇත. සියලුම අවසර ලබාදී ඇත.");
  } else {
    showMessage("Officer ලෙස පිවිස ඇත. Add / Edit අවසර ලබාදී ඇත.");
  }

  createForms();

  await loadData();

});
