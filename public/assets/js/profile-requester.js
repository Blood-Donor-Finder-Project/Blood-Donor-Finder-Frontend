import {
  getSession,
  clearSession,
  getLoggedInUser,
  getUnreadConversationCount,
  getUnreadNotificationCount,
  apiRequest
} from "./store.js";
const session = getSession();
if (!session) window.location.replace("login.html");

async function loadNotificationBadge() {
  try {
    const result = await apiRequest("/api/notifications/unread-count");
    const count = Math.max(0, Number(result.unread_count) || 0);
    document.querySelectorAll("[data-notification-nav] .nav-badge, .bell-button b").forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  } catch {
    document.querySelectorAll("[data-notification-nav] .nav-badge, .bell-button b").forEach((badge) => {
      badge.hidden = true;
    });
  }
}

loadNotificationBadge();

let bloodRequests = [];

let user = getLoggedInUser();

if (!user) {
  user = {
    fullName: "",
    email: "",
    phone: "",
    bloodType: "",
    city: "",
    district: "",
    dateOfBirth: "",
    gender: "",
    address: "",
    preferredHospital: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    photo: "",
    memberSince: "",
    lastUpdated: ""
  };
}

async function loadProfile() {
  try {
    const result = await apiRequest("/api/auth/profile");
    const requestsResult = await apiRequest("/api/blood-requests/my-requests");
    bloodRequests = requestsResult.requests || [];
    const backendUser = result.user;
    const profile = backendUser.profile || {};

    user = {
      ...user,
      id: backendUser.id,
      fullName: backendUser.full_name || "",
      email: backendUser.email || "",
      phone: profile.phone || "",
      bloodType: profile.blood_group || "",
      city: profile.province || "",
      district: profile.district || "",
      address: profile.address || "",
      dateOfBirth: profile.date_of_birth || "",
      gender: profile.gender || "",
      photo: backendUser.profile_photo_url || "",
      memberSince: backendUser.created_at || "",
      lastUpdated: new Date().toISOString()
    };

    renderSummary();
    renderCards();
    updateNotificationBadges();

  } catch (error) {
    console.error("Load profile error:", error);
    showToast(error.message || "Unable to load your profile.", "error");
  }
}


const provinces = [
  "Banteay Meanchey", "Battambang", "Kampong Cham", "Kampong Chhnang", "Kampong Speu",
  "Kampong Thom", "Kampot", "Kandal", "Kep", "Koh Kong", "Kratie", "Mondulkiri",
  "Oddar Meanchey", "Pailin", "Phnom Penh", "Preah Vihear", "Preah Sihanouk", "Pursat",
  "Ratanak Kiri", "Siem Reap", "Stung Treng", "Svay Rieng", "Takeo", "Tboung Khmum",
  "Sihanoukville"
];

let editingCard = null;
let unsavedChanges = false;
let pendingPhoto = null;
let pendingPhotoFile = null;
let toastTimer = null;

const escapeText = (value) => {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML;
};
const escapeAttribute = (value) => escapeText(value).replace(/"/g, "&quot;");
const initials = (name) => String(name || "U").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function formatPhone(value) {
  if (!value) return "";
  const trimmed = String(value).trim();
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("855")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
  if (!digits) return trimmed.startsWith("+855") ? "+855" : "";
  if (digits.length === 9) return `+855 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  if (digits.length === 8) return `+855 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  return `+855 ${digits}`;
}

function normalizePhoneValue(value) {
  if (!value) return "";
  let digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("855")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
  return digits ? `+855 ${digits}` : "";
}

function showToast(message, type = "success") {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.className = `profile-toast ${type}`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
}

function setTopBarIdentity() {
  const name = user.fullName || "Requester";
  document.querySelector("#profile-name").textContent = name;
  const topAvatar = document.querySelector("#top-avatar");
  applyAvatar(topAvatar, user.photo, name);
}

function applyAvatar(element, photo, name) {
  if (!element) return;
  const fallback = initials(name);
  element.textContent = fallback;
  element.style.backgroundImage = "";

  if (!photo) return;

  const image = new Image();
  image.onload = () => {
    element.textContent = "";
    element.style.backgroundImage = `url("${escapeAttribute(photo)}")`;
    element.style.backgroundSize = "cover";
    element.style.backgroundPosition = "center";
  };
  image.onerror = () => {
    element.textContent = fallback;
    element.style.backgroundImage = "";
  };
  image.src = photo;
}

function updateSessionPhoto(photo) {
  [localStorage, sessionStorage].forEach((storage) => {
    const raw = storage.getItem("bloodlink_session");
    if (!raw) return;
    try {
      const session = JSON.parse(raw);
      session.user = {
        ...session.user,
        photo,
        profile_photo_url: photo
      };
      storage.setItem("bloodlink_session", JSON.stringify(session));
    } catch {
      // Leave storage unchanged if the session is malformed.
    }
  });
}

function completenessItems() {
  return [
    { key: "name", label: "Name", done: Boolean(user.fullName?.trim()), card: "personal", field: "edit-full-name" },
    { key: "email", label: "Email", done: Boolean(user.email?.trim()), card: "contact", field: "edit-email" },
    { key: "phone", label: "Phone", done: Boolean(user.phone?.trim()), card: "contact", field: "edit-phone" },
    { key: "city", label: "City", done: Boolean(user.city?.trim()), card: "contact", field: "edit-city" },
    { key: "photo", label: "Photo", done: Boolean(user.photo), card: null, field: null },
    { key: "dateOfBirth", label: "Date of birth", done: Boolean(user.dateOfBirth?.trim()), card: "personal", field: "edit-date-of-birth" },
    { key: "address", label: "Street address", done: Boolean(user.address?.trim()), card: "contact", field: "edit-address" }
  ];
}

function renderSummary() {
 document.querySelector("#summary-name").textContent = user.fullName || "Requester";
  document.querySelector("#summary-role").textContent = `Requester • ${user.city || "Location not set"}`;

  const verification = document.querySelector("#email-verification");
  verification.textContent = user.emailVerified === false ? "Email not verified" : "Verified email";
  verification.className = `verification-label ${user.emailVerified === false ? "unverified" : ""}`;

  document.querySelector("#member-since").textContent = formatDate(user.memberSince || user.createdAt);
  document.querySelector("#last-updated").textContent = formatTime(user.lastUpdated);

  const summaryAvatar = document.querySelector("#summary-avatar");
  const removeButton = document.querySelector("#remove-photo");
  applyAvatar(summaryAvatar, user.photo, user.fullName);
  removeButton.hidden = !user.photo;

  document.querySelector("#stat-made").textContent =
    String(bloodRequests.length);

  document.querySelector("#stat-open").textContent =
    String(
      bloodRequests.filter((request) =>
        ["pending", "approved"].includes(request.status)
      ).length
    );

  document.querySelector("#stat-fulfilled").textContent =
    String(
      bloodRequests.filter((request) => request.status === "fulfilled").length
    );
  const items = completenessItems();
  const percent = Math.round(items.filter((item) => item.done).length / items.length * 100);
  document.querySelector("#completeness-percent").textContent = `${percent}%`;
  document.querySelector("#progress-bar").style.width = `${percent}%`;
  const progress = document.querySelector(".progress-track");
  progress.setAttribute("aria-valuenow", String(percent));

  const checklist = document.querySelector("#completeness-checklist");
  const hint = document.querySelector("#completeness-hint");
  if (percent === 100) {
    checklist.innerHTML = '<div class="complete-message" role="status"><span class="complete-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m20 6-11 11-5-5"/></svg></span><span>Your profile is complete</span></div>';
    hint.hidden = true;
  } else {
    checklist.innerHTML = items.map((item) => item.done
      ? `<span class="checklist-item done"><span class="checklist-mark" aria-hidden="true">✓</span>${item.label}</span>`
      : item.key === "photo"
        ? '<span class="checklist-item missing"><button type="button" class="checklist-add-photo" data-photo-add><span class="checklist-mark" aria-hidden="true"></span><span>Photo</span><b>Add</b></button></span>'
        : `<span class="checklist-item missing"><button type="button" class="checklist-add" data-card="${item.card}" data-field="${item.field}"><span class="checklist-mark" aria-hidden="true"></span><span>${item.label}</span><b>Add</b></button></span>`).join("");
    hint.hidden = true;
  }
  bindCompletenessLinks();
  setTopBarIdentity();
  document.querySelector("#profile-menu")?.setAttribute("aria-label", "Profile menu");
}

function bindCompletenessLinks() {
  document.querySelectorAll("[data-card]").forEach((button) => {
    button.addEventListener("click", () => openCard(button.dataset.card, button.dataset.field));
  });
  document.querySelector("[data-photo-add]")?.addEventListener("click", openPhotoModal);
}

function icon(name) {
  const icons = {
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.32 1.78.6 2.63a2 2 0 0 1-.45 2.11L8 9.72a16 16 0 0 0 6 6l1.26-1.26a2 2 0 0 1 2.11-.45c.85.28 1.73.48 2.63.6A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    blood: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-7-11a4 4 0 0 1 7-2.7A4 4 0 0 1 19 10c0 6.4-7 11-7 11z"/></svg>',
    hospital: '<svg viewBox="0 0 24 24"><path d="M3 21V5l9-3 9 3v16M9 21v-6h6v6M12 7v5M9.5 9.5h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
  };
  return icons[name] || "";
}

function fieldRow(label, value, iconName, card, fieldId) {
  if (!String(value || "").trim()) {
    return `<div class="profile-value-row"><span class="profile-value-icon">${icon(iconName)}</span><div><span>${escapeText(label)}</span><div class="empty-value">Not added yet <button type="button" class="empty-add" data-card="${card}" data-field="${fieldId}">+ Add</button></div></div></div>`;
  }
  const display = label === "Phone" ? formatPhone(value) : value;
  const emailClass = label === "Email" ? ' class="email-value"' : "";
  return `<div class="profile-value-row"><span class="profile-value-icon">${icon(iconName)}</span><div><span>${escapeText(label)}</span><strong${emailClass}>${escapeText(display)}</strong></div></div>`;
}

function inputField({ id, label, value = "", type = "text", iconName = "person" }) {
  return `<div class="profile-edit-field"><label for="${id}">${escapeText(label)}</label><div class="profile-input-wrap">${icon(iconName)}<input id="${id}" name="${id}" type="${type}" value="${escapeAttribute(value)}" /></div><p id="${id}-error" class="profile-error" aria-live="polite"></p></div>`;
}

function cardHeader(title, cardName, iconName, hideEdit = false) {
  return `<header><div class="card-title"><span class="card-title-icon">${icon(iconName)}</span><h2>${title}</h2></div>${hideEdit ? "" : editingCard === cardName ? '<span class="unsaved-label">Unsaved changes</span>' : `<button class="card-edit" type="button" data-edit="${cardName}" aria-label="Edit ${title}"><svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/></svg>Edit</button>`}</header>`;
}

function renderCards() {
  const cards = document.querySelector("#profile-cards");
  cards.innerHTML = `
    <article class="information-card ${editingCard === "personal" ? "editing" : ""}" data-card-container="personal">
      ${cardHeader("Personal Information", "personal", "person")}
      <div class="card-body">${editingCard === "personal" ? `
        <form class="card-edit-form" data-form="personal" novalidate>
          ${inputField({ id: "edit-full-name", label: "Full name", value: user.fullName })}
          ${inputField({ id: "edit-date-of-birth", label: "Date of birth", value: user.dateOfBirth, type: "date", iconName: "calendar" })}
          <div class="profile-edit-field"><label for="edit-gender">Gender</label><div class="profile-input-wrap">${icon("person")}<select id="edit-gender" name="edit-gender"><option value="">Select gender</option>${["Female", "Male", "Other", "Prefer not to say"].map((gender) => `<option${user.gender === gender ? " selected" : ""}>${gender}</option>`).join("")}</select></div><p class="profile-error" aria-live="polite"></p></div>
          ${actions("personal")}
        </form>` : `
        ${fieldRow("Full name", user.fullName, "person", "personal", "edit-full-name")}
        ${fieldRow("Date of birth", user.dateOfBirth ? formatDate(user.dateOfBirth) : "", "calendar", "personal", "edit-date-of-birth")}
        ${fieldRow("Gender", user.gender, "person", "personal", "edit-gender")}`}
      </div>
    </article>

    <article class="information-card ${editingCard === "contact" ? "editing" : ""}" data-card-container="contact">
      ${cardHeader("Contact Details", "contact", "mail")}
      <div class="card-body">${editingCard === "contact" ? `
        <form class="card-edit-form" data-form="contact" novalidate>
          ${inputField({ id: "edit-email", label: "Email", value: user.email, type: "email", iconName: "mail" })}
          ${inputField({ id: "edit-phone", label: "Phone", value: normalizePhoneValue(user.phone), type: "tel", iconName: "phone" })}
          ${inputField({ id: "edit-address", label: "Street address (optional)", value: user.address, iconName: "pin" })}
          <div class="profile-edit-field"><label for="edit-city">City/Province</label><div class="profile-input-wrap">${icon("pin")}<select id="edit-city" name="edit-city">${provinces.map((province) => `<option${user.city === province ? " selected" : ""}>${province}</option>`).join("")}</select></div><p class="profile-error" aria-live="polite"></p></div>
          ${actions("contact")}
        </form>` : `
        ${fieldRow("Email", user.email, "mail", "contact", "edit-email")}
        ${fieldRow("Phone", user.phone, "phone", "contact", "edit-phone")}
        ${fieldRow("Street address (optional)", user.address, "pin", "contact", "edit-address")}
        ${fieldRow("City/Province", user.city, "pin", "contact", "edit-city")}`}
      </div>
    </article>

  `;
  bindCardActions();
  bindEmptyActions();
}

function actions(cardName) {
  return `<div class="card-actions"><span class="form-unsaved ${unsavedChanges ? "visible" : ""}">Unsaved changes</span><button class="secondary-profile-button" type="button" data-cancel="${cardName}">Cancel</button><button class="primary-profile-button" type="submit" data-save="${cardName}">Save</button></div>`;
}

function bindEmptyActions() {
  document.querySelectorAll(".empty-add").forEach((button) => button.addEventListener("click", () => openCard(button.dataset.card, button.dataset.field)));
}

function openCard(cardName, fieldId) {
  editingCard = cardName;
  unsavedChanges = false;
  renderCards();
  document.querySelector(`#${fieldId}`)?.focus();
  document.querySelector(`[data-card-container="${cardName}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function bindCardActions() {
  document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => openCard(button.dataset.edit)));
  document.querySelectorAll("[data-cancel]").forEach((button) => button.addEventListener("click", () => {
    if (unsavedChanges && !window.confirm("Discard your unsaved changes?")) return;
    editingCard = null;
    unsavedChanges = false;
    renderCards();
  }));
  document.querySelectorAll(".card-edit-form").forEach((form) => {
    form.addEventListener("input", () => {
      unsavedChanges = true;
      document.querySelectorAll(".card-actions .form-unsaved").forEach((label) => label.classList.add("visible"));
      document.querySelectorAll(".unsaved-label").forEach((label) => label.classList.add("visible"));
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveCard(form.dataset.form);
    });
  });
  document.querySelectorAll(".card-edit-form input, .card-edit-form select").forEach((input) => {
    input.addEventListener("blur", () => validateField(input));
  });
}

function setError(id, message) {
  const input = document.querySelector(`#${id}`);
  const error = document.querySelector(`#${id}-error`);
  if (error) error.textContent = message;
  if (input) {
    input.setAttribute("aria-invalid", message ? "true" : "false");
    input.classList.toggle("profile-input-invalid", Boolean(message));
    input.classList.toggle("profile-input-valid", !message && input.value.trim() !== "");
  }
}

function validateField(input) {
  if (!input) return true;
  const id = input.id;
  if (id === "edit-full-name") {
    const message = input.value.trim() ? "" : "Full name is required.";
    setError(id, message);
    return !message;
  }
  if (id === "edit-email") {
    const email = input.value.trim();
    const message = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? ""
      : "Enter a valid email address.";

    setError(id, message);
    return !message;
  }
  if (id === "edit-phone") {
    let digits = input.value.replace(/\D/g, "");
    if (digits.startsWith("855")) digits = digits.slice(3);
    else if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
    const message = /^\+?855[\s\d-]+$/.test(input.value.trim()) && digits.length >= 8 && digits.length <= 15 ? "" : "Enter a valid phone number beginning with +855.";
    setError(id, message);
    return !message;
  }
  if (id === "edit-address") {
    const message = input.value.trim().length <= 150 ? "" : "Address must be 150 characters or fewer.";
    setError(id, message);
    return !message;
  }
  if (id === "edit-date-of-birth") {
    let message = "";
    if (input.value) {
      const birth = new Date(`${input.value}T00:00:00`);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const beforeBirthday = today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
      if (beforeBirthday) age--;
      if (Number.isNaN(age) || age < 16) message = "You must be at least 16 years old.";
    }
    setError(id, message);
    return !message;
  }
  return true;
}

async function saveCard(cardName) {
  const form = document.querySelector(`[data-form="${cardName}"]`);
  const button = form.querySelector(`[data-save="${cardName}"]`);

  const inputs = Array.from(form.querySelectorAll("input, select"));
  let valid = true;

  inputs.forEach((input) => {
    if (input.id && !validateField(input)) valid = false;
  });

  if (!valid) {
    form.querySelector(".profile-input-invalid")?.focus();
    showToast("Please correct the highlighted fields.", "error");
    return;
  }

  let patch = {};

  if (cardName === "personal") {
    patch = {
      full_name: document.querySelector("#edit-full-name").value.trim(),
      date_of_birth: document.querySelector("#edit-date-of-birth").value || null,
      gender: document.querySelector("#edit-gender").value || null
    };
  } else if (cardName === "contact") {
    patch = {
      email: document.querySelector("#edit-email").value.trim(),
      phone: normalizePhoneValue(
        document.querySelector("#edit-phone").value
      ),
      address: document.querySelector("#edit-address").value.trim() || null,
      province: document.querySelector("#edit-city").value
    };
  }

  const original = button.innerHTML;

  button.disabled = true;
  button.innerHTML =
    '<span class="button-spinner" aria-hidden="true"></span> Saving';

  try {
    // Send profile changes to the backend.
    await apiRequest("/api/auth/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(patch)
    });

    // Retrieve the latest saved profile from the backend.
    const result = await apiRequest("/api/auth/profile");

    user = {
      ...result.user,
      fullName: result.user.full_name,
      dateOfBirth: result.user.profile?.date_of_birth || "",
      gender: result.user.profile?.gender || "",
      phone: result.user.profile?.phone || "",
      address: result.user.profile?.address || "",
      city: result.user.profile?.province || "",
      bloodType: result.user.profile?.blood_group || "",
      photo: result.user.profile_photo_url || ""
    };

    editingCard = null;
    unsavedChanges = false;

    renderSummary();
    renderCards();
    updateNotificationBadges();

    showToast("Profile updated successfully");

  } catch (error) {
    console.error("Profile update error:", error);
    showToast(error.message || "Unable to update profile.", "error");

    button.disabled = false;
    button.innerHTML = original;
  }
}

function updateNotificationBadges() {
  const unread = getUnreadNotificationCount();
  const sidebarBadge = document.querySelector("[data-notification-nav] .nav-badge");
  const bellBadge = document.querySelector(".bell-button b");
  if (sidebarBadge) {
    sidebarBadge.textContent = String(unread);
    sidebarBadge.hidden = unread === 0;
  }
  if (bellBadge) {
    bellBadge.textContent = String(unread);
    bellBadge.hidden = unread === 0;
  }
}

const photoModal = document.querySelector("#photo-modal");
const removeModal = document.querySelector("#remove-modal");
const photoFile = document.querySelector("#photo-file");
const photoDrop = document.querySelector("#photo-drop");
const photoPreview = document.querySelector("#photo-preview");
const photoError = document.querySelector("#photo-error");
const savePhotoButton = document.querySelector("#save-photo");

function openModal(modal) {
  modal.hidden = false;
  document.body.classList.add("modal-open");
  modal.querySelector("input, button")?.focus();
}

function closeModal(modal) {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  if (modal === photoModal) {
    pendingPhoto = null;
    photoFile.value = "";
    photoError.textContent = "";
    savePhotoButton.disabled = true;
  }
}

function openPhotoModal() {
  pendingPhoto = null;
  photoError.textContent = "";
  photoFile.value = "";
  savePhotoButton.disabled = true;
  photoPreview.textContent = "";
  photoPreview.style.backgroundImage = user.photo ? `url("${escapeAttribute(user.photo)}")` : "";
  photoPreview.style.backgroundSize = "cover";
  photoPreview.style.backgroundPosition = "center";
  if (!user.photo) photoPreview.textContent = initials(user.fullName);
  openModal(photoModal);
}

function validateAndLoadPhoto(file) {
  photoError.textContent = "";
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    photoError.textContent = "Please choose a JPG, PNG or WebP image.";
    savePhotoButton.disabled = true;
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    photoError.textContent = "Image is too large. Maximum file size is 2 MB.";
    savePhotoButton.disabled = true;
    return;
  }
  pendingPhotoFile = file;
  const reader = new FileReader();
  reader.onload = () => {
    pendingPhoto = reader.result;
    photoPreview.textContent = "";
    photoPreview.style.backgroundImage = `url("${escapeAttribute(pendingPhoto)}")`;
    photoPreview.style.backgroundSize = "cover";
    photoPreview.style.backgroundPosition = "center";
    savePhotoButton.disabled = false;
  };
  reader.onerror = () => {
    photoError.textContent = "Unable to read this image.";
    savePhotoButton.disabled = true;
  };
  reader.readAsDataURL(file);
}

document.querySelector("#change-photo").addEventListener("click", openPhotoModal);
document.querySelector("#camera-photo").addEventListener("click", openPhotoModal);
photoFile.addEventListener("change", () => validateAndLoadPhoto(photoFile.files[0]));
photoDrop.addEventListener("dragover", (event) => {
  event.preventDefault();
  photoDrop.classList.add("dragging");
});
photoDrop.addEventListener("dragleave", () => photoDrop.classList.remove("dragging"));
photoDrop.addEventListener("drop", (event) => {
  event.preventDefault();
  photoDrop.classList.remove("dragging");
  validateAndLoadPhoto(event.dataTransfer.files[0]);
});
photoModal.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", () => closeModal(photoModal)));

savePhotoButton.addEventListener("click", async () => {
  if (!pendingPhotoFile) return;

  const original = savePhotoButton.innerHTML;

  savePhotoButton.disabled = true;
  savePhotoButton.innerHTML =
    '<span class="button-spinner" aria-hidden="true"></span> Saving';

  try {
    const formData = new FormData();
    formData.append("photo", pendingPhotoFile);

    const result = await apiRequest("/api/auth/profile/photo", {
      method: "POST",
      body: formData
    });

    user.photo = result.profile_photo_url || "";
    updateSessionPhoto(user.photo);

    pendingPhoto = null;
    pendingPhotoFile = null;

    closeModal(photoModal);
    renderSummary();
    renderCards();

    showToast("Profile photo updated successfully");
  } catch (error) {
    console.error("Upload profile photo error:", error);
    showToast(error.message || "Unable to save your photo.", "error");
  } finally {
    savePhotoButton.disabled = false;
    savePhotoButton.innerHTML = original;
  }
});
document.querySelector("#remove-photo").addEventListener("click", () => openModal(removeModal));
document.querySelector("#confirm-remove").addEventListener("click", async () => {
  const button = document.querySelector("#confirm-remove");

  button.disabled = true;
  button.innerHTML =
    '<span class="button-spinner" aria-hidden="true"></span> Removing';

  try {
    await apiRequest("/api/auth/profile/photo", {
      method: "DELETE"
    });

    user.photo = "";
    updateSessionPhoto("");

    closeModal(removeModal);
    setTopBarIdentity();
    renderSummary();
    renderCards();

    showToast("Profile photo removed successfully");
  } catch (error) {
    console.error("Remove profile photo error:", error);
    showToast(error.message || "Unable to remove your photo.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Remove photo";
  }
});

const profileMenuButton = document.querySelector("#profile-menu-button");
const profileMenu = document.querySelector("#profile-menu");
profileMenuButton.addEventListener("click", () => {
  const opening = profileMenu.hidden;
  profileMenu.hidden = !opening;
  profileMenuButton.setAttribute("aria-expanded", String(opening));
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".profile-menu-wrap")) {
    profileMenu.hidden = true;
    profileMenuButton.setAttribute("aria-expanded", "false");
  }
});

function logoutWithConfirm() {
  if (!window.confirm("Log out of this device?")) return;
  clearSession();
  window.location.assign("login.html");
}

document.querySelector("#logout-button").addEventListener("click", logoutWithConfirm);
document.querySelector("#menu-logout").addEventListener("click", logoutWithConfirm);

const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
menuButton?.addEventListener("click", () => sidebar?.classList.toggle("open"));

const messageBadge = document.querySelector("[data-message-nav] .nav-badge");
if (messageBadge) {
  const unread = getUnreadConversationCount();
  messageBadge.textContent = String(unread);
  messageBadge.hidden = unread === 0;
}

window.addEventListener("beforeunload", (event) => {
  if (!unsavedChanges) return;
  event.preventDefault();
  event.returnValue = "";
});

loadProfile();

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!photoModal.hidden) closeModal(photoModal);
    else if (!removeModal.hidden) closeModal(removeModal);
    else if (editingCard) {
      if (unsavedChanges && !window.confirm("Discard your unsaved changes?")) return;
      editingCard = null;
      unsavedChanges = false;
      renderCards();
    }
  }
  if (event.key === "Enter" && editingCard && event.target.matches?.(".card-edit-form input, .card-edit-form select")) {
    event.preventDefault();
    event.target.closest(".card-edit-form")?.requestSubmit();
  }
});
