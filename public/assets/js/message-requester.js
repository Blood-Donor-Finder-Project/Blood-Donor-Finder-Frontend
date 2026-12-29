import {
  getSession,
  clearSession,
  getConversations,
  saveConversations,
  getUnreadConversationCount,
  getLoggedInUser,
  getUnreadNotificationCount
} from "./store.js";

const session = getSession();
if (!session) {
  window.location.replace("login.html");
} else {
  const loggedInUser = getLoggedInUser();
  document.querySelector("#profile-name").textContent = loggedInUser?.fullName || session.name || "Sokha Rith";
  const avatar = document.querySelector(".avatar");
  const initials = String(loggedInUser?.fullName || session.name || "Sokha Rith").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  avatar.textContent = initials;
  if (loggedInUser?.photo) {
    avatar.textContent = "";
    avatar.style.backgroundImage = `url("${loggedInUser.photo}")`;
    avatar.style.backgroundSize = "cover";
    avatar.style.backgroundPosition = "center";
  }
}

let conversations = getConversations();
saveConversations(conversations);

const donorNames = {
  "dara-chan": "Dara Chan",
  "srey-leak": "Srey Leak",
  "chan-sophea": "Chan Sophea",
  "nary-vann": "Nary Vann",
  "sok-piseth": "Sok Piseth",
  "chenda-mao": "Chenda Mao"
};

const donorBloodTypes = {
  "dara-chan": "A+",
  "srey-leak": "O+",
  "chan-sophea": "B+",
  "nary-vann": "O-",
  "sok-piseth": "A-",
  "chenda-mao": "AB+"
};

const donorLocations = {
  "dara-chan": "Phnom Penh",
  "srey-leak": "Kandal",
  "chan-sophea": "Phnom Penh",
  "nary-vann": "Siem Reap",
  "sok-piseth": "Preah Sihanouk",
  "chenda-mao": "Phnom Penh"
};

const params = new URLSearchParams(window.location.search);
const requestedDonor = params.get("donor");
const requestedName = params.get("name");
const requestedBloodType = params.get("bloodType");
const requestedLocation = params.get("location");

if (requestedDonor) {
  let conversation = conversations.find((item) => item.donorId === requestedDonor);
  if (!conversation) {
    conversation = {
      id: `chat-${requestedDonor}`,
      donorId: requestedDonor,
      donorName: requestedName || donorNames[requestedDonor] || "Blood Donor",
      bloodType: requestedBloodType || donorBloodTypes[requestedDonor] || "A+",
      location: requestedLocation || donorLocations[requestedDonor] || "",
      unread: 0,
      messages: []
    };
    conversations.unshift(conversation);
    saveConversations(conversations);
  }
  conversation.donorName = requestedName || conversation.donorName || donorNames[requestedDonor] || "Blood Donor";
  conversation.bloodType = requestedBloodType || conversation.bloodType || donorBloodTypes[requestedDonor] || "A+";
  conversation.location = requestedLocation || conversation.location || donorLocations[requestedDonor] || "";
  conversation.unread = 0;
  saveConversations(conversations);
  if (window.history.replaceState) {
    window.history.replaceState({}, "", "messages.html");
  }
}

let activeConversationId = requestedDonor
  ? conversations.find((item) => item.donorId === requestedDonor)?.id
  : conversations[0]?.id;

const conversationList = document.querySelector("#conversation-list");
const conversationSearch = document.querySelector("#conversation-search");
const messageList = document.querySelector("#message-list");
const messageInput = document.querySelector("#message-input");
const sendButton = document.querySelector("#send-button");
const messageForm = document.querySelector("#message-form");
const messagesCard = document.querySelector(".messages-card");

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function escapeText(value) {
  const span = document.createElement("span");
  span.textContent = String(value);
  return span.innerHTML;
}

function currentConversation() {
  return conversations.find((item) => item.id === activeConversationId) || null;
}

function updateSidebarUnread() {
  const badge = document.querySelector("[data-message-nav] .nav-badge");
  if (!badge) return;
  const unread = getUnreadConversationCount();
  badge.textContent = String(unread);
  badge.hidden = unread === 0;
}

function lastMessage(conversation) {
  return conversation.messages.length ? conversation.messages[conversation.messages.length - 1].text : "Start a conversation";
}

function renderConversationList() {
  const query = conversationSearch.value.trim().toLowerCase();
  const visible = conversations.filter((item) => item.donorName.toLowerCase().includes(query));
  conversationList.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "conversation-empty";
    const text = document.createElement("p");
    text.textContent = conversations.length ? "No conversations match your search." : "No conversations yet. Find a donor to start one.";
    empty.append(text);
    if (!conversations.length) {
      const link = document.createElement("a");
      link.href = "findblood-donors.html";
      link.textContent = "Find a donor";
      empty.append(link);
    }
    conversationList.append(empty);
    return;
  }

  visible.forEach((conversation) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "conversation-row";
    row.dataset.conversationId = conversation.id;
    row.setAttribute("aria-label", `Open conversation with ${conversation.donorName}`);
    if (conversation.id === activeConversationId) row.classList.add("active");

    const avatar = document.createElement("span");
    avatar.className = "conversation-avatar";
    avatar.textContent = initials(conversation.donorName);

    const details = document.createElement("span");
    details.className = "conversation-details";
    const top = document.createElement("span");
    top.className = "conversation-top";
    const name = document.createElement("strong");
    name.textContent = conversation.donorName;
    const blood = document.createElement("small");
    blood.className = "conversation-blood";
    blood.textContent = conversation.bloodType;
    top.append(name, blood);
    const preview = document.createElement("span");
    preview.className = "conversation-preview";
    preview.textContent = lastMessage(conversation);
    details.append(top, preview);

    const meta = document.createElement("span");
    meta.className = "conversation-meta";
    const time = document.createElement("small");
    const latest = conversation.messages[conversation.messages.length - 1];
    time.textContent = latest?.time || "";
    meta.append(time);
    if (conversation.unread > 0) {
      const unread = document.createElement("b");
      unread.textContent = String(conversation.unread);
      meta.append(unread);
    }
    row.append(avatar, details, meta);
    conversationList.append(row);
  });
}

function scrollNewest() {
  messageList.scrollTop = messageList.scrollHeight;
}

function renderMessages() {
  const conversation = currentConversation();
  messageList.replaceChildren();
  if (!conversation) {
    document.querySelector("#chat-name").textContent = "No conversation";
    document.querySelector("#chat-blood").textContent = "";
    document.querySelector("#chat-avatar").textContent = "--";
    return;
  }

  document.querySelector("#chat-name").textContent = conversation.donorName;
  document.querySelector("#chat-blood").textContent = conversation.bloodType;
  document.querySelector("#chat-location").textContent = conversation.location || "";
  document.querySelector("#chat-avatar").textContent = initials(conversation.donorName);

  if (!conversation.messages.length) {
    const empty = document.createElement("div");
    empty.className = "message-empty";
    empty.textContent = "No messages yet. Say hello.";
    messageList.append(empty);
  } else {
    const divider = document.createElement("div");
    divider.className = "day-divider";
    divider.textContent = "Today";
    messageList.append(divider);

    conversation.messages.forEach((message) => {
      const wrap = document.createElement("div");
      wrap.className = `message-row ${message.from === "me" ? "mine" : "donor"}`;
      const bubble = document.createElement("div");
      bubble.className = "message-bubble";
      bubble.textContent = message.text;
      const time = document.createElement("time");
      time.textContent = message.time;
      wrap.append(bubble, time);
      messageList.append(wrap);
    });
  }
  scrollNewest();
}

function selectConversation(id) {
  activeConversationId = id;
  const conversation = currentConversation();
  if (conversation) {
    conversation.unread = 0;
    saveConversations(conversations);
  }
  renderConversationList();
  renderMessages();
  updateSidebarUnread();
  if (requestedDonor && window.innerWidth <= 767) {
    messagesCard.classList.add("mobile-chat-open");
  }

  function updateNotificationBadges() {
    const unread = getUnreadNotificationCount();
    const sidebarBadge = document.querySelector("[data-notification-nav] .nav-badge");
    const bellBadge = document.querySelector(".bell-button b");
    if (sidebarBadge) { sidebarBadge.textContent = String(unread); sidebarBadge.hidden = unread === 0; }
    if (bellBadge) { bellBadge.textContent = String(unread); bellBadge.hidden = unread === 0; }
  }
  updateNotificationBadges();
  messagesCard.classList.add("mobile-chat-open");
  messageInput.focus();
}

conversationList.addEventListener("click", (event) => {
  const row = event.target.closest("[data-conversation-id]");
  if (row) selectConversation(row.dataset.conversationId);
});

conversationSearch.addEventListener("input", renderConversationList);

function nowTime() {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date());
}

messageInput.addEventListener("input", () => {
  sendButton.disabled = messageInput.value.trim().length === 0;
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 88)}px`;
});

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!sendButton.disabled) messageForm.requestSubmit();
  }
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageInput.value.trim();
  const conversation = currentConversation();
  if (!text || !conversation) return;

  conversation.messages.push({
    id: `msg-${Date.now()}`,
    from: "me",
    text,
    time: nowTime()
  });
  conversation.unread = 0;
  saveConversations(conversations);
  messageInput.value = "";
  messageInput.style.height = "auto";
  sendButton.disabled = true;
  renderConversationList();
  renderMessages();

});

document.querySelector("#chat-back").addEventListener("click", () => {
  messagesCard.classList.remove("mobile-chat-open");
});

document.querySelector("#logout-button").addEventListener("click", () => {
  clearSession();
  window.location.assign("login.html");
});

const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
menuButton?.addEventListener("click", () => sidebar?.classList.toggle("open"));
document.addEventListener("click", (event) => {
  if (window.innerWidth > 767 || !sidebar?.classList.contains("open")) return;
  if (!sidebar.contains(event.target) && !menuButton?.contains(event.target)) sidebar.classList.remove("open");
});

renderConversationList();
renderMessages();
updateSidebarUnread();
