import { apiRequest, clearSession, getLoggedInUser } from "./store.js";

function applyRequesterAvatar(element, photo, name) {
  if (!element) return;
  const initials = String(name || "Requester").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  element.textContent = initials;
  element.style.backgroundImage = "";
  if (!photo) return;
  const image = new Image();
  image.onload = () => { element.textContent = ""; element.style.backgroundImage = `url("${photo}")`; element.style.backgroundSize = "cover"; element.style.backgroundPosition = "center"; };
  image.onerror = () => { element.textContent = initials; element.style.backgroundImage = ""; };
  image.src = photo;
}

const user = getLoggedInUser();
if (!user) window.location.replace("../pages/log%20in%20.html");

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

const profileName = document.querySelector("#profile-name");
const topAvatar = document.querySelector("#top-avatar");
const displayName = user?.fullName || "Requester";
if (profileName) profileName.textContent = displayName;
if (topAvatar) applyRequesterAvatar(topAvatar, user?.photo || user?.profile_photo_url, displayName);

function escapeHtml(value) {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML.replaceAll('"', "&quot;");
}

function unavailable(section, title) {
  section.innerHTML = `<h2>${escapeHtml(title)}</h2><p class="settings-section-subtitle">Not available yet</p>`;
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

unavailable(document.querySelector("#notifications-section"), "Notifications");

function renderPasswordPanel() {
  const section = document.querySelector("#password-section");
  section.innerHTML = `<div class="password-panel-header">
      <span class="password-panel-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
      </span>
      <div><h2>Password</h2><p class="settings-section-subtitle">Change your account password.</p></div>
    </div>
    <div class="password-panel-divider"></div>
    <form id="password-panel-form" class="password-panel-form">
      ${passwordField("current-password", "Current password", "current-password")}
      ${passwordField("new-password", "New password", "new-password")}
      <p class="password-policy">At least 8 characters</p>
      ${passwordField("confirm-password", "Confirm new password", "new-password")}
      <p id="password-match-message" class="password-match-message" aria-live="polite"></p>
      <div class="password-unavailable-note">
        <span>Changing your password is not available yet.</span>
      </div>
      <div class="password-panel-actions">
        <button id="password-update" type="button" disabled>Update password</button>
      </div>
    </form>`;

  section.querySelectorAll("[data-password-eye]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.querySelector(`#${button.dataset.passwordEye}`);
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      button.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      button.setAttribute("aria-pressed", String(!showing));
    });
  });

  section.querySelector("#password-panel-form").addEventListener("submit", (event) => {
    event.preventDefault();
  });

  const newPassword = section.querySelector("#new-password");
  const confirmPassword = section.querySelector("#confirm-password");
  const matchMessage = section.querySelector("#password-match-message");

  function checkPasswordMatch() {
    const mismatch = confirmPassword.value.length > 0 && newPassword.value !== confirmPassword.value;
    matchMessage.textContent = mismatch ? "The two new passwords do not match." : "";
  }

  newPassword.addEventListener("input", checkPasswordMatch);
  confirmPassword.addEventListener("input", checkPasswordMatch);
}

function passwordField(id, label, autocomplete) {
  return `<div class="password-panel-field">
      <label for="${id}">${escapeHtml(label)}</label>
      <div class="password-panel-input">
        <svg class="password-lock-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
        <input id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" />
        <button type="button" data-password-eye="${id}" aria-label="Show password" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.06 12.35a1 1 0 0 1 0-.7C3.5 8 7.3 5 12 5s8.5 3 9.94 6.65a1 1 0 0 1 0 .7C20.5 16 16.7 19 12 19s-8.5-3-9.94-6.65z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
    </div>`;
}

renderPasswordPanel();

async function renderPrivacy() {
  const section = document.querySelector("#privacy-section");
  section.innerHTML = "<h2>Privacy</h2><p>Loading profile details...</p>";

  try {
    const result = await apiRequest("/api/auth/profile");
    const account = result.user || result.profile || result;
    const accountProfile = account.profile || result.profile || {};
    const details = [
      ["Name", account.full_name || account.fullName],
      ["Email", account.email],
      ["Phone", accountProfile.phone || account.phone || account.phone_number],
      ["Address", accountProfile.address || account.address],
      ["Blood group", accountProfile.blood_group || account.blood_group || account.bloodType]
    ];

    const icons = {
      Name: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg>',
      Email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
      Phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.8l-1.3 1.3a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l3 .5a2 2 0 0 1 1.7 2z"/></svg>',
      Address: '<svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/></svg>',
      "Blood group": '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-7-11a4 4 0 0 1 7-2.7A4 4 0 0 1 19 10c0 6.4-7 11-7 11z"/><path d="M12 8v6M9 11h6"/></svg>'
    };

    section.innerHTML = `<div class="privacy-panel-header">
        <div><h2>Privacy</h2><p class="settings-section-subtitle">Your account information.</p></div>
        <a class="privacy-edit-button" href="profile.html">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 4-.8L19 8.2 15.8 5 4.8 16z"/><path d="m14.5 6.3 3.2 3.2"/></svg>
          Edit in My Profile
        </a>
      </div>
      <dl class="privacy-information-grid">
        ${details.map(([label, value]) => {
          const displayValue = value || "Not added";
          const valueClass = label === "Blood group" ? "privacy-value privacy-blood-group" : "privacy-value";
          return `<div class="privacy-information-card">
            <span class="privacy-information-icon">${icons[label]}</span>
            <div class="privacy-information-copy">
              <dt>${escapeHtml(label)}</dt>
              <dd class="${valueClass}">${escapeHtml(displayValue)}</dd>
            </div>
          </div>`;
        }).join("")}
      </dl>
      <div class="privacy-info-note">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></svg>
        <span>Privacy controls are not available yet.</span>
      </div>`;
  } catch (error) {
    section.innerHTML = `<h2>Privacy</h2><p class="settings-error">${escapeHtml(error.message || "Could not load profile details.")}</p>`;
  }
}

async function renderAccount() {
  const section = document.querySelector("#account-section");
  section.innerHTML = "<h2>Account</h2><p>Loading account details...</p>";

  try {
    const result = await apiRequest("/api/auth/profile");
    const account = result.user || result.profile || result;
    const accountProfile = account.profile || result.profile || {};
    const name = account.full_name || account.fullName || displayName;
    const email = account.email || user.email || "Not provided";
    const phone = accountProfile.phone || account.phone || account.phone_number || "Not provided";

    if (profileName) profileName.textContent = name;
    section.innerHTML = `<div class="account-panel-header">
        <span class="account-panel-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg>
        </span>
        <div><h2>Account</h2><p class="settings-section-subtitle">Your account details.</p></div>
      </div>
      <div class="account-panel-divider"></div>
      <form id="account-form" class="account-panel-form">
        <div class="account-field">
          <label for="account-name">Name</label>
          <div class="account-input-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg>
            <input id="account-name" name="full_name" type="text" autocomplete="name" value="${escapeHtml(name)}" required />
          </div>
        </div>
        <div class="account-field">
          <label for="account-email">Email</label>
          <div class="account-input-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
            <input id="account-email" name="email" type="email" autocomplete="email" value="${escapeHtml(email === "Not provided" ? "" : email)}" required />
          </div>
        </div>
        <div class="account-field account-phone-field">
          <label for="account-phone">Phone</label>
          <div class="account-input-wrap">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.8l-1.3 1.3a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l3 .5a2 2 0 0 1 1.7 2z"/></svg>
            <input id="account-phone" name="phone" type="tel" autocomplete="tel" value="${escapeHtml(phone === "Not provided" ? "" : phone)}" />
          </div>
        </div>
        <div class="account-form-footer">
          <p id="account-message" aria-live="polite"></p>
          <button id="account-save" type="submit">Save changes</button>
        </div>
      </form>`;

    document.querySelector("#account-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = document.querySelector("#account-save");
      const message = document.querySelector("#account-message");
      const fullName = document.querySelector("#account-name").value.trim();
      const emailValue = document.querySelector("#account-email").value.trim();
      const phoneValue = document.querySelector("#account-phone").value.trim();

      message.textContent = "";
      if (!fullName || !emailValue) {
        message.textContent = "Name and email are required.";
        message.className = "error";
        return;
      }

      button.disabled = true;
      try {
        await apiRequest("/api/auth/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            email: emailValue,
            phone: phoneValue
          })
        });

        const latest = await apiRequest("/api/auth/profile");
        const latestUser = latest.user || latest;
        const savedName = latestUser.full_name || latestUser.fullName || fullName;

        [localStorage, sessionStorage].forEach((storage) => {
          const raw = storage.getItem("bloodlink_session");
          if (!raw) return;
          try {
            const session = JSON.parse(raw);
            session.user = {
              ...session.user,
              full_name: savedName,
              fullName: savedName
            };
            storage.setItem("bloodlink_session", JSON.stringify(session));
          } catch {
            // Leave storage unchanged if the session is malformed.
          }
        });

        if (profileName) profileName.textContent = savedName;
        const avatar = document.querySelector("#top-avatar");
        if (avatar) {
          avatar.textContent = savedName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
        }
        message.textContent = "Changes saved successfully.";
        message.className = "success";
      } catch (error) {
        message.textContent = error.message || "Could not save changes.";
        message.className = "error";
      } finally {
        button.disabled = false;
      }
    });
  } catch (error) {
    section.innerHTML = `<h2>Account</h2><p class="settings-error">${escapeHtml(error.message || "Could not load account details.")}</p>`;
  }
}

function logout() {
  clearSession();
  window.location.assign("login.html");
}

document.querySelector("#logout-button")?.addEventListener("click", logout);
document.querySelector("#menu-logout")?.addEventListener("click", logout);
document.querySelector("#profile-menu-button")?.addEventListener("click", (event) => {
  const menu = document.querySelector("#profile-menu");
  const opening = menu.hidden;
  menu.hidden = !opening;
  event.currentTarget.setAttribute("aria-expanded", String(opening));
});

document.querySelector(".menu-button")?.addEventListener("click", () =>
  document.querySelector(".sidebar")?.classList.toggle("open")
);

renderAccount();
renderPrivacy();
selectTab(window.location.hash.slice(1));
