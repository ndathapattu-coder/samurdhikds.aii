
import { db } from "./firebase-config.js";

import {
  doc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// WEBSITE SETTINGS
const settingsRef = doc(db, "siteSettings", "main");

function safeUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function setLink(element, href, text) {
  if (!element || !href) return;
  element.href = href;
  if (text) element.textContent = text;
}

function applySettings(data) {
  if (!data) return;

  // WEBSITE NAME
  if (data.siteTitle) {
    document.title = data.siteTitle;

    const title = document.querySelector(".portal-title");
    if (title) title.textContent = data.siteTitle;
  }

  // HOME PAGE
  const homeTitle = document.querySelector(".hero-title");
  const homeDescription = document.querySelector(".hero-tagline");

  if (homeTitle && data.homeTitle) {
    homeTitle.textContent = data.homeTitle;
  }

  if (homeDescription && data.homeDescription) {
    homeDescription.textContent = data.homeDescription;
  }

  // SLIDER IMAGES
  ["slider1", "slider2", "slider3"].forEach((field, index) => {
    const slide = document.querySelectorAll(".hero-slide")[index];
    const overlay = slide?.querySelector(".hero-bg-overlay");

    if (overlay && safeUrl(data[field])) {
      overlay.style.backgroundImage =
        "linear-gradient(90deg,rgba(0,45,35,.85),rgba(0,75,55,.45)),url('" +
        data[field].replace(/'/g, "%27") + "')";
    }
  });

  // VISION AND MISSION
  const about = document.querySelectorAll(
    ".vision-mission-section .card p"
  );

  if (about[0] && data.vision) {
    about[0].textContent = data.vision;
  }

  if (about[1] && data.mission) {
    about[1].textContent = data.mission;
  }

  // PHONE
  const topInfo = document.querySelectorAll(".top-info span");

  if (data.phone) {
    if (topInfo[0]) {
      topInfo[0].textContent = "☎ " + data.phone;
    }

    const phoneLink = document.querySelector(
      ".contact-info-card .contact-detail:nth-of-type(2) a"
    );

    setLink(
      phoneLink,
      "tel:" + data.phone.replace(/[^\d+]/g, ""),
      data.phone
    );

    const footerPhone = [
      ...document.querySelectorAll(".footer-links a")
    ].find(a => a.getAttribute("href")?.startsWith("tel:"));

    setLink(
      footerPhone,
      "tel:" + data.phone.replace(/[^\d+]/g, ""),
      data.phone
    );
  }

  // EMAIL
  if (data.email) {
    if (topInfo[1]) {
      topInfo[1].textContent = "✉ " + data.email;
    }

    const emailLink = document.querySelector(
      ".contact-info-card .contact-detail:nth-of-type(3) a"
    );

    setLink(emailLink, "mailto:" + data.email, data.email);

    const footerEmail = [
      ...document.querySelectorAll(".footer-links a")
    ].find(a => a.getAttribute("href")?.startsWith("mailto:"));

    setLink(footerEmail, "mailto:" + data.email, data.email);
  }

  // ADDRESS
  if (data.address) {
    const address = document.querySelector(
      ".contact-info-card .contact-detail p"
    );

    if (address) address.textContent = data.address;
  }

  // GOOGLE MAP
  const map = document.querySelector(".map-card iframe");

  if (map && safeUrl(data.mapUrl)) {
    map.src = data.mapUrl;
  }

  // THEME COLOR
  if (
    data.themeColor &&
    /^#[0-9a-fA-F]{6}$/.test(data.themeColor)
  ) {
    document.documentElement.style.setProperty(
      "--green",
      data.themeColor
    );

    const meta = document.querySelector(
      'meta[name="theme-color"]'
    );

    if (meta) meta.content = data.themeColor;
  }

  // FACEBOOK AND YOUTUBE
  const socialLinks = [
    ["Facebook", data.facebook],
    ["YouTube", data.youtube]
  ].filter(([, url]) => safeUrl(url));

  let socialBlock = document.getElementById(
    "dynamic-social-links"
  );

  if (!socialBlock && socialLinks.length) {
    const footerColumns = document.querySelectorAll(
      ".footer-links"
    );

    const footer = footerColumns[footerColumns.length - 1];

    if (footer) {
      socialBlock = document.createElement("div");
      socialBlock.id = "dynamic-social-links";

      const heading = document.createElement("h4");
      heading.textContent = "සමාජ මාධ්‍ය";

      socialBlock.appendChild(heading);
      footer.appendChild(socialBlock);
    }
  }

  if (socialBlock) {
    socialBlock.querySelectorAll("a").forEach(
      link => link.remove()
    );

    socialLinks.forEach(([name, url]) => {
      const link = document.createElement("a");

      link.href = url;
      link.textContent = name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      socialBlock.appendChild(link);
    });
  }
}

// REAL-TIME FIRESTORE LISTENER
onSnapshot(
  settingsRef,
  snapshot => {
    if (snapshot.exists()) {
      applySettings(snapshot.data());
      console.log("Website settings updated.");
    }
  },
  error => {
    console.error("Website settings error:", error);
  }
);
