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

const $ = (selector) => document.querySelector(selector);
const conversationList = $("#conversation-list");
const messageList = $("#message-list");
const messageInput = $("#message-input");
const sendButton = $("#send-button");
const searchInput = $("#conversation-search");

let conversations = [];
let donors = [];
let activeId = null;
let lastRender = "";

$(".chat-header").hidden = true;
messageList.hidden = true;
$(".message-form").hidden = true;
$(".available-label")?.remove();

function postJson(url, body) {
  return apiRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function addRow(title, subtitle, onClick, active = false) {
  const row = document.createElement("button");
  row.type = "button";
  row.className = active ? "conversation-row active" : "conversation-row";
  const avatar = document.createElement("div");
  avatar.className = "conversation-avatar";
  avatar.textContent = title.slice(0, 1).toUpperCase();
  const details = document.createElement("div");
  details.className = "conversation-details";
  const name = document.createElement("strong");
  name.textContent = title;
  const preview = document.createElement("span");
  preview.className = "conversation-preview";
  preview.textContent = subtitle;
  details.append(name, preview);
  row.append(avatar, details);
  row.addEventListener("click", onClick);
  conversationList.append(row);
}

function note(text) {
  const p = document.createElement("p");
  p.className = "conversation-empty";
  p.textContent = text;
  conversationList.append(p);
}

function renderList() {
  const query = searchInput.value.trim().toLowerCase();
  const matches = (name) => String(name).toLowerCase().includes(query);
  conversationList.replaceChildren();

  conversations.filter((c) => matches(c.donor_name)).forEach((c) => {
    const status = c.status === "accepted" ? "Open chat" : "Waiting for donor to accept";
    addRow(c.donor_name, `${c.donor_blood_group} - ${status}`, () => openChat(c),
      c.contact_request_id === activeId);
  });

  const contacted = new Set(conversations.map((c) => c.donor_user_id));
  const others = donors.filter((d) => !contacted.has(d.user_id) && matches(d.full_name));
  if (others.length) note("Available donors (click to send a request)");
  others.forEach((d) => addRow(d.full_name, `${d.blood_group} - ${d.province || ""}`, () => contact(d)));

  if (!conversationList.children.length) note("No conversations yet.");
}

async function contact(donor) {
  if (!donor.donor_id) {
    window.alert("The backend donor search does not return donor_id yet.");
    return;
  }
  if (!window.confirm(`Send a contact request to ${donor.full_name}?`)) return;
  try {
    await postJson("/api/contact-requests", {
      donor_id: donor.donor_id,
      initial_message: "Hello, I need a blood donation."
    });
    await refresh();
  } catch (error) {
    window.alert(error.message);
  }
}

function openChat(c) {
  if (c.status !== "accepted") {
    window.alert("The donor has not accepted your request yet.");
    return;
  }
  activeId = c.contact_request_id;
  lastRender = "";
  $(".chat-header").hidden = false;
  messageList.hidden = false;
  $(".message-form").hidden = false;
  messageList.replaceChildren();
  $("#chat-name").textContent = c.donor_name;
  $("#chat-avatar").textContent = c.donor_name.slice(0, 1).toUpperCase();
  $("#chat-blood").textContent = c.donor_blood_group || "";
  $("#chat-location").textContent = c.donor_province || "";
  $(".messages-card").classList.add("mobile-chat-open");
  renderList();
  loadMessages();
}

async function loadMessages() {
  if (!activeId) return;
  const id = activeId;
  try {
    const { messages } = await apiRequest(`/api/contact-requests/${id}/messages`);
    const key = `${id}:${messages.length}`;
    if (id !== activeId || key === lastRender) return;
    lastRender = key;
    messageList.replaceChildren(...messages.map((m) => {
      const row = document.createElement("div");
      row.className = `message-row ${m.sender_id === user.id ? "mine" : "donor"}`;
      const bubble = document.createElement("div");
      bubble.className = "message-bubble";
      bubble.textContent = m.message_text;
      const time = document.createElement("time");
      time.textContent = new Date(m.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      row.append(bubble, time);
      return row;
    }));
    messageList.scrollTop = messageList.scrollHeight;
    await apiRequest(`/api/contact-requests/${id}/messages/read`, { method: "PATCH" });
  } catch (error) {
    console.error(error);
  }
}

async function refresh() {
  try {
    const result = await apiRequest("/api/contact-requests/sent");
    conversations = result.contact_requests.filter((c) => c.status !== "rejected");
    donors = (await apiRequest("/api/donors/search")).donors;
    renderList();
  } catch (error) {
    conversationList.replaceChildren();
    note(error.message);
  }
}

messageInput.addEventListener("input", () => {
  sendButton.disabled = !messageInput.value.trim();
});
messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("#message-form").requestSubmit();
  }
});
$("#message-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text || !activeId) return;
  sendButton.disabled = true;
  try {
    await postJson(`/api/contact-requests/${activeId}/messages`, { message_text: text });
    messageInput.value = "";
    await loadMessages();
  } catch (error) {
    window.alert(error.message);
    sendButton.disabled = false;
  }
});
searchInput.addEventListener("input", renderList);
$("#chat-back")?.addEventListener("click", () => $(".messages-card").classList.remove("mobile-chat-open"));

refresh();
setInterval(loadMessages, 3000);
setInterval(refresh, 10000);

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
