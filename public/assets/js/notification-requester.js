import {
  getSession,
  clearSession,
  getLoggedInUser,
  getScopedNotifications,
  saveScopedNotifications,
  getScopedRequests,
  saveScopedRequests,
  addScopedNotification,
  getUnreadNotificationCount,
  getUnreadConversationCount
} from "./store.js";

const session = getSession();
if (!session) window.location.replace("login.html");
const loggedInUser = getLoggedInUser();
if (loggedInUser) {
  document.querySelector("#profile-name").textContent = loggedInUser.fullName || "Sokha Rith";
  const avatar = document.querySelector(".avatar");
  const initials = String(loggedInUser.fullName || "Sokha Rith").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  if (loggedInUser.photo) {
    avatar.textContent = "";
    avatar.style.backgroundImage = `url("${loggedInUser.photo}")`;
    avatar.style.backgroundSize = "cover";
    avatar.style.backgroundPosition = "center";
  } else avatar.textContent = initials;
}

let notifications = getScopedNotifications();
let requests = getScopedRequests();
let activeFilter = "All";
let cancelRequestId = null;
let toastTimer = null;

function escapeText(value) {
  const span = document.createElement("span");
  span.textContent = String(value == null ? "" : value);
  return span.innerHTML;
}

function showToast(message) {
  const toast = document.querySelector("#notification-toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

const sentToast = sessionStorage.getItem("bloodlink_toast");
if (sentToast) {
  sessionStorage.removeItem("bloodlink_toast");
  showToast(sentToast);
}

function updateBadges() {
  const unread = getUnreadNotificationCount();
  const sidebarBadge = document.querySelector("[data-notification-nav] .nav-badge");
  const bellBadge = document.querySelector(".bell-button b");
  if (sidebarBadge) { sidebarBadge.textContent = String(unread); sidebarBadge.hidden = unread === 0; }
  if (bellBadge) { bellBadge.textContent = String(unread); bellBadge.hidden = unread === 0; }
  const messageBadge = document.querySelector("[data-message-nav] .nav-badge");
  const messageUnread = getUnreadConversationCount();
  if (messageBadge) { messageBadge.textContent = String(messageUnread); messageBadge.hidden = messageUnread === 0; }
}

function requestFor(notification) {
  return requests.find((request) => request.id === notification.requestId) || null;
}

function requestStatus(notification) {
  return requestFor(notification)?.status || null;
}

function isRequestType(type) {
  return ["request_created", "donor_matched", "status_updated", "request_cancelled"].includes(type);
}

function iconFor(type) {
  if (type === "request_created") return `<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-7-11a4 4 0 0 1 7-2.7A4 4 0 0 1 19 10c0 6.4-7 11-7 11z"/><path d="M12 8v6M9 11h6"/></svg>`;
  if (type === "donor_message") return `<svg viewBox="0 0 24 24"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/><path d="M8 10h8M8 14h5"/></svg>`;
  if (type === "request_cancelled") return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 8 8 8M16 8l-8 8"/></svg>`;
  if (type === "welcome" || type === "status_updated") return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></svg>`;
  return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg>`;
}

function statusClass(status) {
  return String(status || "Pending").toLowerCase().replace(/\s+/g, "-");
}

function filteredNotifications() {
  if (activeFilter === "Unread") return notifications.filter((item) => !item.read);
  if (activeFilter === "Requests") return notifications.filter((item) => isRequestType(item.type));
  if (activeFilter === "Messages") return notifications.filter((item) => item.type === "donor_message");
  return notifications;
}

function openCancelModal(requestId) {
  const request = requests.find((item) => item.id === requestId);
  if (!request) return;
  // Re-check allowed status before opening confirmation.
  if (!["Pending", "Finding Donors", "Donor accepted"].includes(request.status)) return;
  cancelRequestId = requestId;
  document.querySelector("#cancel-reason").value = "No longer needed";
  document.querySelector("#accepted-note").hidden = request.status !== "Donor accepted";
  document.querySelector("#cancel-request-modal").hidden = false;
  document.body.classList.add("modal-open");
  document.querySelector("#cancel-reason").focus();
}

function closeCancelModal() {
  document.querySelector("#cancel-request-modal").hidden = true;
  document.body.classList.remove("modal-open");
  cancelRequestId = null;
}

function renderNotifications() {
  const list = document.querySelector("#notification-list");
  const visible = filteredNotifications();
  document.querySelector("#notification-result-count").textContent = `${visible.length} notification${visible.length === 1 ? "" : "s"}`;
  list.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "notification-empty";
    empty.innerHTML = `<div class="notification-empty-icon"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></div><h3>No notifications yet</h3><p>${activeFilter === "Unread" ? "You are all caught up." : activeFilter === "Requests" ? "No request updates match this filter." : activeFilter === "Messages" ? "No donor messages match this filter." : "New updates will appear here."}</p>`;
    list.append(empty);
    return;
  }

  visible.forEach((notification) => {
    const row = document.createElement("article");
    row.className = `notification-row ${notification.read ? "" : "unread"}`;
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.setAttribute("aria-label", `${notification.title}. ${notification.message}`);
    row.dataset.notificationId = notification.id;

    const iconClass = notification.type === "donor_message" || notification.type === "request_cancelled" ? "red" : notification.type === "welcome" || notification.type === "status_updated" ? "blue" : notification.type === "donor_matched" ? "green" : "red";
    row.innerHTML = `
      <div class="notification-row-icon ${iconClass}">${iconFor(notification.type)}</div>
      <div class="notification-row-copy">
        <div class="notification-title-line"><h3>${escapeText(notification.title)}</h3>${notification.read ? "" : '<span class="notification-unread-dot" aria-label="Unread"></span>'}</div>
        <p>${escapeText(notification.message)}</p>
        ${requestStatus(notification) ? `<span class="request-status-chip status-${statusClass(requestStatus(notification))}">${escapeText(requestStatus(notification))}</span>` : ""}
      </div>
      <div class="notification-row-actions">
        <time>${escapeText(notification.time)}</time>
        ${notification.type === "donor_message" ? '<button class="notification-action reply-action" type="button" data-reply="true" aria-label="Reply to this donor">Reply</button>' : ""}
        ${requestStatus(notification) && ["Pending", "Finding Donors", "Donor accepted"].includes(requestStatus(notification)) ? `<button class="notification-action cancel-action" type="button" data-cancel-request="${escapeText(notification.requestId)}" aria-label="Cancel this blood request">Cancel request</button>` : ""}
      </div>`;

    row.addEventListener("click", (event) => {
      if (event.target.closest("[data-cancel-request]")) {
        event.stopPropagation();
        openCancelModal(event.target.closest("[data-cancel-request]").dataset.cancelRequest);
        return;
      }
      if (event.target.closest("[data-reply]")) {
        event.stopPropagation();
        window.location.assign("messages.html");
        return;
      }
      markOneRead(notification.id);
    });
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter") markOneRead(notification.id);
    });
    list.append(row);
  });
}

function markOneRead(id) {
  const notification = notifications.find((item) => item.id === id);
  if (!notification) return;
  notification.read = true;
  saveScopedNotifications(notifications);
  renderNotifications();
  updateBadges();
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

document.querySelector("#mark-all-read").addEventListener("click", () => {
  notifications.forEach((item) => { item.read = true; });
  saveScopedNotifications(notifications);
  renderNotifications();
  updateBadges();
});

document.querySelectorAll("[data-close-cancel]").forEach((button) => {
  button.addEventListener("click", closeCancelModal);
});

document.querySelector("#cancel-request-modal").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeCancelModal();
});

document.querySelector("#confirm-cancel-request").addEventListener("click", () => {
  if (!cancelRequestId) return;
  const request = requests.find((item) => item.id === cancelRequestId);
  // Allowed-status check is repeated inside the cancel operation; real backend must also enforce PATCH /api/requests/:id/cancel.
  if (!request || !["Pending", "Finding Donors", "Donor accepted"].includes(request.status)) {
    closeCancelModal();
    return;
  }
  const reason = document.querySelector("#cancel-reason").value;
  request.status = "Cancelled";
  request.cancelReason = reason;
  request.cancelledAt = new Date().toISOString();
  saveScopedRequests(requests);

  addScopedNotification({
    type: "request_cancelled",
    title: "Request cancelled",
    message: `Request ${request.id} was cancelled. Reason: ${reason}.`,
    requestId: request.id
  });
  notifications = getScopedNotifications();
  closeCancelModal();
  renderNotifications();
  updateBadges();
  showToast("Request cancelled");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !document.querySelector("#cancel-request-modal").hidden) closeCancelModal();
});

document.querySelector("#logout-button").addEventListener("click", () => {
  clearSession();
  window.location.assign("login.html");
});

const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
menuButton?.addEventListener("click", () => sidebar?.classList.toggle("open"));

renderNotifications();
updateBadges();
