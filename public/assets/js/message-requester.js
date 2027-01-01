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
if (profileName) profileName.textContent = user?.fullName || "Requester";

const avatar = document.querySelector(".avatar");
if (avatar) {
  const name = user?.fullName || "Requester";
  applyRequesterAvatar(avatar, user?.photo || user?.profile_photo_url, name);
}

const conversationList = document.querySelector("#conversation-list");
const messageList = document.querySelector("#message-list");
const messageInput = document.querySelector("#message-input");
const sendButton = document.querySelector("#send-button");

conversationList.innerHTML = '<div class="conversation-empty"><p>No conversations yet.</p></div>';
document.querySelector(".chat-header").hidden = true;
messageList.hidden = true;
document.querySelector(".message-form").hidden = true;
document.querySelector("#chat-avatar").hidden = true;
document.querySelector(".available-label")?.remove();
messageInput.disabled = true;
sendButton.disabled = true;

apiRequest("/api/auth/profile").then((result) => {
  const account = result.profile || result.user || result;
  if (account.full_name || account.fullName) {
    profileName.textContent = account.full_name || account.fullName;
  }
}).catch(() => {
  // The session user remains available for the header if profile loading fails.
});

document.querySelector("#logout-button")?.addEventListener("click", () => {
  clearSession();
  window.location.assign("login.html");
});

document.querySelector(".menu-button")?.addEventListener("click", () =>
  document.querySelector(".sidebar")?.classList.toggle("open")
);
