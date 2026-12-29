import {
  getSession,
  clearSession,
  getLoggedInUser,
  getUnreadConversationCount,
  getUnreadNotificationCount,
  getAccountSettings,
  saveAccountSettings,
  changeLoggedInPassword,
  getScopedRequests,
  getScopedNotifications,
  getConversations,
  deleteLoggedInAccount
} from "./store.js";

const session = getSession();
if (!session) window.location.replace("login.html");

const escapeHtml = (value) => {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML;
};

const user = getLoggedInUser();
const profileName = document.querySelector("#profile-name");
const topAvatar = document.querySelector("#top-avatar");
if (user) {
  if (profileName) profileName.textContent = user.fullName || session?.name || "Sokha Rith";
  if (topAvatar) {
    const name = user.fullName || session?.name || "Sokha Rith";
    topAvatar.textContent = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    if (user.photo) {
      topAvatar.textContent = "";
      topAvatar.style.backgroundImage = `url("${user.photo}")`;
      topAvatar.style.backgroundSize = "cover";
      topAvatar.style.backgroundPosition = "center";
    }
  }
}

function showToast(message, type = "success") {
  const toast = document.querySelector("#settings-toast");
  toast.textContent = message;
  toast.dataset.type = type;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 2600);
}

function logout() {
  clearSession();
  window.location.assign("login.html");
}

document.querySelector("#logout-button")?.addEventListener("click", () => {
  if (window.confirm("Log out of this device?")) logout();
});
document.querySelector("#menu-logout")?.addEventListener("click", logout);

const profileMenuButton = document.querySelector("#profile-menu-button");
const profileMenu = document.querySelector("#profile-menu");
profileMenuButton?.addEventListener("click", () => {
  const opening = profileMenu.hidden;
  profileMenu.hidden = !opening;
  profileMenuButton.setAttribute("aria-expanded", String(opening));
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".profile-menu-wrap")) {
    profileMenu.hidden = true;
    profileMenuButton?.setAttribute("aria-expanded", "false");
  }
});
document.querySelector(".menu-button")?.addEventListener("click", () =>
  document.querySelector(".sidebar")?.classList.toggle("open")
);

const messageBadge = document.querySelector("[data-message-nav] .nav-badge");
if (messageBadge) {
  const count = getUnreadConversationCount();
  messageBadge.textContent = String(count);
  messageBadge.hidden = count === 0;
}
const notificationCount = getUnreadNotificationCount();
const notificationBadge = document.querySelector("[data-notification-nav] .nav-badge");
const bellBadge = document.querySelector(".bell-button b");
if (notificationBadge) {
  notificationBadge.textContent = String(notificationCount);
  notificationBadge.hidden = notificationCount === 0;
}
if (bellBadge) {
  bellBadge.textContent = String(notificationCount);
  bellBadge.hidden = notificationCount === 0;
}

const validTabs = ["notifications", "privacy", "password", "account"];
function selectTab(tab) {
  const selected = validTabs.includes(tab) ? tab : "notifications";
  document.querySelectorAll(".settings-tab").forEach((button) => {
    const active = button.dataset.tab === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".settings-section").forEach((section) => {
    section.hidden = section.dataset.section !== selected;
  });
  if (window.location.hash !== `#${selected}`) history.replaceState(null, "", `#${selected}`);
}

document.querySelectorAll(".settings-tab").forEach((button) => {
  button.addEventListener("click", () => selectTab(button.dataset.tab));
});
window.addEventListener("hashchange", () => selectTab(window.location.hash.slice(1)));

const settings = getAccountSettings();

function toggleRow(id, label, checked, options = {}) {
  const disabled = options.disabled ? "disabled" : "";
  return `<div class="settings-row ${options.disabled ? "disabled" : ""}">
    <div><label id="${escapeHtml(id)}-label" for="${escapeHtml(id)}">${escapeHtml(label)}</label>${options.note ? `<small>${escapeHtml(options.note)}</small>` : ""}</div>
    ${options.comingSoon ? '<span class="coming-soon">Coming soon</span>' : ""}
    <button id="${escapeHtml(id)}" class="settings-toggle" type="button" role="switch" aria-checked="${checked}" aria-labelledby="${escapeHtml(id)}-label" ${disabled}><span></span></button>
  </div>`;
}

function renderNotifications() {
  settings.emailAlerts = false;
  saveAccountSettings({ emailAlerts: false });
  const section = document.querySelector("#notifications-section");
  section.innerHTML = `<h2>Notifications</h2><p class="settings-section-subtitle">Choose which updates you receive.</p>
    ${toggleRow("new-message", "New message from a donor", settings.newMessage)}
    ${toggleRow("request-status", "Request status updates", settings.requestStatus)}
    ${toggleRow("donor-matched", "Donor matched to my request", settings.donorMatched)}
    ${toggleRow("email-alerts", "Email alerts", false, { disabled: true, comingSoon: true })}
    ${toggleRow("sms-alerts", "SMS alerts", settings.smsAlerts, { disabled: true, comingSoon: true })}
    ${toggleRow("reminders", "Reminders before my required date", settings.reminders)}
    <span id="save-confirmation" class="save-confirmation" aria-live="polite"></span>`;

  const map = {
    "new-message": "newMessage",
    "request-status": "requestStatus",
    "donor-matched": "donorMatched",
    "email-alerts": "emailAlerts",
    "sms-alerts": "smsAlerts",
    "reminders": "reminders"
  };
  Object.entries(map).forEach(([elementId, settingKey]) => {
    const button = document.querySelector(`#${elementId}`);
    if (!button || button.disabled) return;
    button.addEventListener("click", () => {
      const next = button.getAttribute("aria-checked") !== "true";
      button.setAttribute("aria-checked", String(next));
      settings[settingKey] = next;
      saveAccountSettings({ [settingKey]: next });
      const confirmation = document.querySelector("#save-confirmation");
      confirmation.textContent = "Saved";
      clearTimeout(confirmSavedTimer);
      confirmSavedTimer = setTimeout(() => { confirmation.textContent = ""; }, 1600);
    });
  });
}

let confirmSavedTimer = null;

function renderPrivacy() {
  const section = document.querySelector("#privacy-section");
  section.innerHTML = `<h2>Privacy</h2><p class="settings-section-subtitle">Control what other users can see.</p>
    ${toggleRow("phone-after-match", "Show my phone number to donors only after a match is confirmed", settings.phoneAfterMatch)}
    ${toggleRow("show-city", "Show my city to donors", settings.showCity)}
    <div class="privacy-note"><strong>Donor visibility</strong><p>Donors can see your compatible blood type and, based on these settings, your city or phone number after a confirmed match.<!-- The backend must enforce these privacy settings; local settings are not sufficient. --></p></div>`;

  const phoneButton = document.querySelector("#phone-after-match");
  phoneButton?.addEventListener("click", () => {
    const next = phoneButton.getAttribute("aria-checked") !== "true";
    phoneButton.setAttribute("aria-checked", String(next));
    settings.phoneAfterMatch = next;
    saveAccountSettings({ phoneAfterMatch: next });
    showToast("Saved");
  });
  const cityButton = document.querySelector("#show-city");
  cityButton?.addEventListener("click", () => {
    const next = cityButton.getAttribute("aria-checked") !== "true";
    cityButton.setAttribute("aria-checked", String(next));
    settings.showCity = next;
    saveAccountSettings({ showCity: next });
    showToast("Saved");
  });
}

function eyeButton(inputId) {
  return `<button class="password-eye" type="button" data-eye-for="${escapeHtml(inputId)}" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M2.06 12.35a1 1 0 0 1 0-.7C3.5 8 7.3 5 12 5s8.5 3 9.94 6.65a1 1 0 0 1 0 .7C20.5 16 16.7 19 12 19s-8.5-3-9.94-6.65z"/><circle cx="12" cy="12" r="3"/></svg></button>`;
}

function renderPassword() {
  const section = document.querySelector("#password-section");
  section.innerHTML = `<h2>Password</h2><p class="settings-section-subtitle">Change the password used to sign in.</p>
    <form id="password-form" novalidate>
      <div class="password-field"><label for="current-password">Current password</label><div class="password-input"><input id="current-password" type="password" autocomplete="current-password" /><span>${eyeButton("current-password")}</span></div></div>
      <div class="password-field"><label for="new-password">New password</label><div class="password-input"><input id="new-password" type="password" autocomplete="new-password" /><span>${eyeButton("new-password")}</span></div></div>
      <div class="strength-bar" aria-label="Password strength"><span id="strength-fill"></span></div>
      <div class="password-checklist"><span id="check-length">8+ characters</span><span id="check-letter">A letter</span><span id="check-number">A number</span></div>
      <div class="password-field"><label for="confirm-password">Confirm new password</label><div class="password-input"><input id="confirm-password" type="password" autocomplete="new-password" /><span>${eyeButton("confirm-password")}</span></div></div>
      <p id="password-error" class="settings-error" aria-live="polite"></p>
      <button class="settings-primary" type="submit">Update password</button>
    </form>`;

  document.querySelectorAll("[data-eye-for]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.querySelector(`#${button.dataset.eyeFor}`);
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      button.setAttribute("aria-pressed", String(!showing));
      button.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      input.focus();
    });
  });

  const newPassword = document.querySelector("#new-password");
  newPassword.addEventListener("input", () => {
    const value = newPassword.value;
    const checks = [value.length >= 8, /[A-Za-z]/.test(value), /[0-9]/.test(value)];
    document.querySelector("#check-length").classList.toggle("met", checks[0]);
    document.querySelector("#check-letter").classList.toggle("met", checks[1]);
    document.querySelector("#check-number").classList.toggle("met", checks[2]);
    const score = checks.filter(Boolean).length;
    document.querySelector("#strength-fill").style.width = `${score * 33.333}%`;
  });

  document.querySelector("#password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = document.querySelector("#current-password").value;
    const newPassword = document.querySelector("#new-password").value;
    const confirmPassword = document.querySelector("#confirm-password").value;
    const error = document.querySelector("#password-error");
    error.textContent = "";

    if (!current) {
      error.textContent = "Enter your current password.";
      document.querySelector("#current-password").focus();
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      error.textContent = "Use at least 8 characters with a letter and a number.";
      document.querySelector("#new-password").focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      error.textContent = "Passwords do not match.";
      document.querySelector("#confirm-password").focus();
      return;
    }

    const result = await changeLoggedInPassword(current, newPassword);
    if (!result.ok) {
      error.textContent = result.message;
      return;
    }
    showToast("Password updated");
    event.currentTarget.reset();
    document.querySelector("#strength-fill").style.width = "0";
    ["check-length", "check-letter", "check-number"].forEach((id) =>
      document.querySelector(`#${id}`).classList.remove("met")
    );
  });
}

function renderAccount() {
  const section = document.querySelector("#account-section");
  const email = escapeHtml(user?.email || "");
  section.innerHTML = `<h2>Account</h2><p class="settings-section-subtitle">Manage your account and data.</p>
    <div class="account-email-row"><div><label>Account email</label><strong>${email}</strong></div><a href="profile.html">Edit in My Profile</a></div>
    <div class="account-actions">
      <button id="download-data" type="button" class="settings-secondary">Download my data</button>
      <button id="logout-device" type="button" class="settings-secondary">Log out of this device</button>
    </div>
    <div class="danger-zone"><div><h3>Danger zone</h3><p>Permanently delete this account and its data.</p></div><button id="open-delete-modal" type="button" class="settings-danger">Delete my account</button></div>`;

  document.querySelector("#download-data").addEventListener("click", () => {
    const data = {
      profile: user,
      requests: getScopedRequests(),
      notifications: getScopedNotifications(),
      messages: getConversations()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bloodlink-my-data.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Data downloaded");
  });
  document.querySelector("#logout-device").addEventListener("click", () => {
    if (window.confirm("Log out of this device?")) logout();
  });
  document.querySelector("#open-delete-modal").addEventListener("click", openDeleteModal);
}

const deleteModal = document.querySelector("#delete-account-modal");
const deleteConfirmText = document.querySelector("#delete-confirm-text");
const deleteConfirmPassword = document.querySelector("#delete-confirm-password");
const deleteError = document.querySelector("#delete-error");

function openDeleteModal() {
  deleteModal.hidden = false;
  deleteConfirmText.value = "";
  deleteConfirmPassword.value = "";
  deleteError.textContent = "";
  deleteConfirmText.focus();
}

function closeDeleteModal() {
  deleteModal.hidden = true;
}

document.querySelector("#delete-modal-close")?.addEventListener("click", closeDeleteModal);
document.querySelector("#delete-cancel")?.addEventListener("click", closeDeleteModal);
deleteModal?.addEventListener("click", (event) => {
  if (event.target === deleteModal) closeDeleteModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !deleteModal.hidden) closeDeleteModal();
});

document.querySelector("#delete-confirm")?.addEventListener("click", async () => {
  deleteError.textContent = "";
  if (deleteConfirmText.value !== "DELETE") {
    deleteError.textContent = 'Type DELETE to continue.';
    deleteConfirmText.focus();
    return;
  }
  if (!deleteConfirmPassword.value) {
    deleteError.textContent = "Enter your password.";
    deleteConfirmPassword.focus();
    return;
  }
  const result = await deleteLoggedInAccount(deleteConfirmPassword.value);
  if (!result.ok) {
    deleteError.textContent = result.message;
    return;
  }
  sessionStorage.setItem("bloodlink_account_deleted", "Account deleted");
  window.location.assign("login.html");
});

renderNotifications();
renderPrivacy();
renderPassword();
renderAccount();
selectTab(window.location.hash.slice(1));
