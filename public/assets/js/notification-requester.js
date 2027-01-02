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

let notifications = [];
let activeFilter = "All";

function escapeText(value) {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML;
}

function normalized(notification) {
  return {
    id: notification.id,
    content: notification.content || notification.message || "",
    type: notification.type || "notification",
    createdAt: notification.created_at || notification.createdAt,
    read: Boolean(notification.is_read ?? notification.read)
  };
}

function filteredNotifications() {
  if (activeFilter === "Unread") return notifications.filter((item) => !item.read);
  if (activeFilter === "Requests") return notifications.filter((item) => item.type.includes("request"));
  if (activeFilter === "Messages") return notifications.filter((item) => item.type.includes("message"));
  return notifications;
}

function updateBadges() {
  const unread = notifications.filter((item) => !item.read).length;
  document.querySelectorAll("[data-notification-nav] .nav-badge, .bell-button b").forEach((badge) => {
    badge.textContent = String(unread);
    badge.hidden = unread === 0;
  });
}

function renderNotifications() {
  const list = document.querySelector("#notification-list");
  const visible = filteredNotifications();
  document.querySelector("#notification-result-count").textContent =
    `${visible.length} notification${visible.length === 1 ? "" : "s"}`;
  list.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "notification-empty";
    empty.innerHTML = `<h3>No notifications</h3><p>${activeFilter === "Unread" ? "You are all caught up." : "New updates will appear here."}</p>`;
    list.append(empty);
    updateBadges();
    return;
  }

  visible.forEach((notification) => {
    const row = document.createElement("article");
    row.className = `notification-row ${notification.read ? "" : "unread"}`;
    row.dataset.notificationId = notification.id;

    const date = new Date(notification.createdAt);
    const time = Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
    row.innerHTML = `
      <div class="notification-row-copy">
        <div class="notification-title-line">
          <h3>${escapeText(notification.type.replaceAll("_", " "))}</h3>
          ${notification.read ? "" : '<span class="notification-unread-dot" aria-label="Unread"></span>'}
        </div>
        <p>${escapeText(notification.content)}</p>
      </div>
      <div class="notification-row-actions"><time>${escapeText(time)}</time></div>`;
    list.append(row);
  });
  updateBadges();
}

async function loadNotifications() {
  const list = document.querySelector("#notification-list");
  list.textContent = "Loading notifications...";
  try {
    const result = await apiRequest("/api/notifications");
    if (!Array.isArray(result.notifications)) throw new Error("Invalid notifications response.");
    notifications = result.notifications.map(normalized);
    renderNotifications();
  } catch (error) {
    list.textContent = error.message || "Could not load notifications.";
  }
}

async function markOneRead(id) {
  const notification = notifications.find((item) => String(item.id) === String(id));
  if (!notification || notification.read) return;
  try {
    await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
    notification.read = true;
    renderNotifications();
  } catch (error) {
    document.querySelector("#notification-toast").textContent = error.message || "Could not mark notification as read.";
  }
}

async function openNotification(id) {
  const notification = notifications.find((item) => String(item.id) === String(id));
  if (!notification) return;
  await markOneRead(id);
  if (notification.type.includes("message") || notification.type.includes("contact")) {
    window.location.assign("messages.html");
  } else if (notification.type.includes("request")) {
    window.location.assign("blood-requests.html");
  }
}

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) => {
      item.classList.toggle("active", item === button);
      item.setAttribute("aria-selected", String(item === button));
    });
    renderNotifications();
  });
});

document.querySelector("#notification-list").addEventListener("click", (event) => {
  const row = event.target.closest("[data-notification-id]");
  if (row) openNotification(row.dataset.notificationId);
});

document.querySelector("#mark-all-read").addEventListener("click", async () => {
  const button = document.querySelector("#mark-all-read");
  button.disabled = true;
  try {
    await apiRequest("/api/notifications/read-all", { method: "PATCH" });
    notifications.forEach((item) => { item.read = true; });
    renderNotifications();
  } catch (error) {
    document.querySelector("#notification-toast").textContent = error.message || "Could not mark notifications as read.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#logout-button")?.addEventListener("click", () => {
  clearSession();
  window.location.assign("login.html");
});

document.querySelector(".menu-button")?.addEventListener("click", () =>
  document.querySelector(".sidebar")?.classList.toggle("open")
);

loadNotifications();
