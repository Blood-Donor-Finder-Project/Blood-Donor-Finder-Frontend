const USERS_KEY = "bloodlink_users";
const SESSION_KEY = "bloodlink_session";

async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashPassword(password, salt) {
  return sha256(`${salt}:${password}`);
}

export function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

export async function ensureDemoUser() {
  const users = getUsers();
  if (users.some((user) => user.email === "sokha.rith@example.com")) return users;

  const salt = randomSalt();
  // Production authentication must use bcrypt or Argon2 on a secure backend, never browser hashing.
  const passwordHash = await hashPassword("Demo1234", salt);
  const demoUser = {
    id: "req-demo-001",
    fullName: "Sokha Rith",
    email: "sokha.rith@example.com",
    phone: "",
    bloodType: "O+",
    city: "Phnom Penh",
    dateOfBirth: "",
    gender: "",
    address: "",
    preferredHospital: "",
    photo: "",
    memberSince: "2026-01-01T00:00:00.000Z",
    lastUpdated: "2026-01-01T00:00:00.000Z",
    passwordHash,
    salt,
    role: "requester"
  };

  const updatedUsers = [...users, demoUser];
  localStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));
  return updatedUsers;
}

export function saveSession(user, remember) {
  const session = {
    userId: user.id,
    name: user.fullName,
    loginTime: new Date().toISOString()
  };
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(SESSION_KEY, JSON.stringify(session));

  if (!remember) localStorage.removeItem(SESSION_KEY);
  if (remember) sessionStorage.removeItem(SESSION_KEY);
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export async function createRequesterUser({
  fullName,
  email,
  phone,
  bloodType,
  city,
  password
}) {
  const users = getUsers();
  const normalizedEmail = email.trim().toLowerCase();

  if (users.some((user) => String(user.email).toLowerCase() === normalizedEmail)) {
    return { duplicate: true, user: null };
  }

  const salt = randomSalt();
  // Production authentication must use bcrypt or Argon2 on a secure backend, never browser hashing.
  const passwordHash = await hashPassword(password, salt);
  const user = {
    id: `req-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`,
    fullName: fullName.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    bloodType,
    city,
    passwordHash,
    salt,
    role: "requester",
    createdAt: new Date().toISOString(),
    requests: [],
    notifications: [{
      id: `notif-${Date.now()}`,
      title: "Welcome to BloodLink",
      message: "Welcome to BloodLink",
      read: false,
      createdAt: new Date().toISOString()
    }]
  };

  localStorage.setItem(USERS_KEY, JSON.stringify([...users, user]));
  return { duplicate: false, user };
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

const BLOOD_REQUESTS_KEY = "bloodlink_blood_requests";

export function getBloodRequests() {
  try {
    const saved = JSON.parse(localStorage.getItem(BLOOD_REQUESTS_KEY) || "null");
    return Array.isArray(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveBloodRequests(requests) {
  localStorage.setItem(BLOOD_REQUESTS_KEY, JSON.stringify(requests));
}

const CONVERSATIONS_KEY = "bloodlink_conversations";

export function seedConversations() {
  return [
    {
      id: "chat-dara-chan",
      donorId: "dara-chan",
      donorName: "Dara Chan",
      bloodType: "A+",
      location: "Phnom Penh",
      unread: 2,
      messages: [
        { id: "dara-1", from: "donor", text: "Hello Sokha, I am available to help with the blood request.", time: "9:18 AM" },
        { id: "dara-2", from: "me", text: "Thank you, Dara. Can we arrange a donation this afternoon?", time: "9:20 AM" },
        { id: "dara-3", from: "donor", text: "Yes, that works for me. Please send the hospital details.", time: "9:22 AM" }
      ]
    },
    {
      id: "chat-srey-leak",
      donorId: "srey-leak",
      donorName: "Srey Leak",
      bloodType: "O+",
      location: "Kandal",
      unread: 1,
      messages: [
        { id: "srey-1", from: "donor", text: "Hi, I saw your request. I can check my availability.", time: "Yesterday" },
        { id: "srey-2", from: "me", text: "Thanks Srey. The request is for Royal Phnom Penh.", time: "Yesterday" }
      ]
    },
    {
      id: "chat-nary-vann",
      donorId: "nary-vann",
      donorName: "Nary Vann",
      bloodType: "O-",
      location: "Siem Reap",
      unread: 0,
      messages: [
        { id: "nary-1", from: "me", text: "Hello Nary, are you available this week?", time: "Yesterday" },
        { id: "nary-2", from: "donor", text: "Yes, I should be available. Please tell me the date.", time: "Yesterday" }
      ]
    }
  ];
}

export function getConversations() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONVERSATIONS_KEY) || "null");
    return Array.isArray(saved) ? saved : seedConversations();
  } catch {
    return seedConversations();
  }
}

export function saveConversations(conversations) {
  localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
}

export function getUnreadConversationCount() {
  return getConversations().reduce((total, conversation) => total + (Number(conversation.unread) || 0), 0);
}

export function getLoggedInUser() {
  const session = getSession();
  if (!session) return null;
  const users = getUsers();
  const user = users.find((candidate) => candidate.id === session.userId)
    || users.find((candidate) => candidate.fullName === session.name)
    || users[0]
    || null;
  if (!user) return null;
  return {
    dateOfBirth: "",
    gender: "",
    address: "",
    preferredHospital: "",
    photo: "",
    memberSince: user.createdAt || "2026-01-01T00:00:00.000Z",
    lastUpdated: user.lastUpdated || user.createdAt || "2026-01-01T00:00:00.000Z",
    ...user
  };
}

export function updateLoggedInUser(patch) {
  const session = getSession();
  if (!session) return null;
  const users = getUsers();
  const index = users.findIndex((candidate) => candidate.id === session.userId)
    ?? users.findIndex((candidate) => candidate.fullName === session.name);
  const fallbackIndex = users.findIndex((candidate) => candidate.fullName === session.name);
  const resolvedIndex = index >= 0 ? index : fallbackIndex >= 0 ? fallbackIndex : 0;
  if (resolvedIndex < 0 || !users[resolvedIndex]) return null;

  const updated = {
    ...users[resolvedIndex],
    ...patch,
    lastUpdated: new Date().toISOString()
  };
  users[resolvedIndex] = updated;
  localStorage.setItem(USERS_KEY, JSON.stringify(users));

  if (localStorage.getItem(SESSION_KEY)) {
    const savedSession = JSON.parse(localStorage.getItem(SESSION_KEY));
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      ...savedSession,
      name: updated.fullName,
      photo: updated.photo || ""
    }));
  }
  if (sessionStorage.getItem(SESSION_KEY)) {
    const savedSession = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      ...savedSession,
      name: updated.fullName,
      photo: updated.photo || ""
    }));
  }
  return updated;
}

export async function changeLoggedInPassword(currentPassword, newPassword) {
  const user = getLoggedInUser();
  if (!user) return { ok: false, message: "Unable to find your account." };
  const currentHash = await hashPassword(currentPassword, user.salt);
  if (currentHash !== user.passwordHash) {
    return { ok: false, message: "Current password is incorrect." };
  }
  if (await hashPassword(newPassword, user.salt) === user.passwordHash) {
    return { ok: false, message: "New password must be different from the current password." };
  }
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return { ok: false, message: "Use at least 8 characters with a letter and a number." };
  }
  const salt = randomSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  updateLoggedInUser({ passwordHash, salt });
  return { ok: true, message: "Password changed." };
}

function getUserScopeKey() {
  const session = getSession();
  return session?.userId || session?.name || "anonymous";
}

const REQUESTS_KEY = "bloodlink_requests";
const NOTIFICATIONS_KEY = "bloodlink_notifications";

export function getScopedRequests() {
  const key = getUserScopeKey();
  const normalizeStatus = (request) => {
    const { ward, Ward, ...savedRequest } = request;
    return {
      ...savedRequest,
      status: ["Open", "Fulfilled", "Cancelled"].includes(savedRequest.status) ? savedRequest.status : "Open"
    };
  };
  try {
    const saved = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "{}");
    if (Array.isArray(saved[key])) return saved[key].map(normalizeStatus);
  } catch {}
  return [
    { id: "BL-1024", bloodType: "A+", units: 2, hospital: "Royal Phnom Penh", status: "Open", created: "Dec 25, 2026" },
    { id: "BL-1021", bloodType: "O-", units: 2, hospital: "Calmette Hospital", status: "Open", created: "Dec 23, 2026" },
    { id: "BL-1018", bloodType: "B+", units: 1, hospital: "Khmer-Soviet Friendship", status: "Fulfilled", created: "Dec 21, 2026" }
  ].map(normalizeStatus);
}

export function saveScopedRequests(requests) {
  const key = getUserScopeKey();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "{}") || {}; } catch {}
  saved[key] = requests;
  localStorage.setItem(REQUESTS_KEY, JSON.stringify(saved));
}

export function getScopedNotifications() {
  const key = getUserScopeKey();
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) || "{}");
    if (Array.isArray(saved[key])) return saved[key];
  } catch {}
  const defaults = [
    { id: "notif-1", type: "request_created", title: "Request sent", message: "Your A+ blood request for 2 units at Calmette Hospital was sent to nearby donors.", requestId: "BL-1024", read: false, time: "Just now" },
    { id: "notif-2", type: "donor_matched", title: "Donor matched", message: "A compatible O+ donor accepted your request.", requestId: "BL-1021", read: false, time: "2 hours ago" },
    { id: "notif-3", type: "donor_message", title: "New message from a donor", message: "Dara Chan: Please send the hospital details.", requestId: "", read: false, time: "3 hours ago" },
    { id: "notif-4", type: "status_updated", title: "Status updated", message: "Your request is now Finding Donors.", requestId: "BL-1024", read: true, time: "Yesterday" },
    { id: "notif-5", type: "welcome", title: "Welcome to BloodLink", message: "Your profile is ready. Start by finding a compatible donor.", requestId: "", read: true, time: "Yesterday" },
    { id: "notif-6", type: "request_cancelled", title: "Request cancelled", message: "Your previous blood request was cancelled.", requestId: "BL-1012", read: true, time: "2 days ago" }
  ];
  const saved = {};
  try { Object.assign(saved, JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) || "{}") || {}); } catch {}
  saved[key] = defaults;
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(saved));
  return defaults;
}

export function saveScopedNotifications(notifications) {
  const key = getUserScopeKey();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) || "{}") || {}; } catch {}
  saved[key] = notifications;
  localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(saved));
}

export function getUnreadNotificationCount() {
  return getScopedNotifications().filter((item) => !item.read).length;
}

export function addScopedNotification(notification) {
  const notifications = getScopedNotifications();
  notifications.unshift({
    id: notification.id || `notif-${Date.now()}`,
    read: false,
    time: "Just now",
    ...notification
  });
  saveScopedNotifications(notifications);
  return notifications;
}

const SETTINGS_KEY = "bloodlink_account_settings";

export function getAccountSettings() {
  const key = getUserScopeKey();
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      newMessage: true,
      requestStatus: true,
      donorMatched: true,
      emailAlerts: false,
      smsAlerts: false,
      reminders: true,
      phoneAfterMatch: true,
      showCity: true,
      ...(saved[key] || {})
    };
  } catch {
    return {
      newMessage: true,
      requestStatus: true,
      donorMatched: true,
      emailAlerts: false,
      smsAlerts: false,
      reminders: true,
      phoneAfterMatch: true,
      showCity: true
    };
  }
}

export function saveAccountSettings(patch) {
  const key = getUserScopeKey();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {}; } catch {}
  saved[key] = { ...getAccountSettings(), ...patch };
  // Future API: PUT /api/account/settings with this per-user settings object.
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
  return saved[key];
}

export async function deleteLoggedInAccount(password) {
  const user = getLoggedInUser();
  if (!user) return { ok: false, message: "Unable to find your account." };
  const currentHash = await hashPassword(password, user.salt);
  if (currentHash !== user.passwordHash) {
    return { ok: false, message: "Password is incorrect." };
  }

  const key = getUserScopeKey();
  const removeScopedKey = (storageKey) => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}") || {};
      delete saved[key];
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      localStorage.removeItem(storageKey);
    }
  };

  // Future API: DELETE /api/account after re-authentication on the server.
  removeScopedKey(REQUESTS_KEY);
  removeScopedKey(NOTIFICATIONS_KEY);
  removeScopedKey(SETTINGS_KEY);

  const remainingUsers = getUsers().filter((candidate) => candidate.id !== user.id);
  localStorage.setItem(USERS_KEY, JSON.stringify(remainingUsers));
  clearSession();
  localStorage.removeItem(CONVERSATIONS_KEY);
  sessionStorage.removeItem(CONVERSATIONS_KEY);
  return { ok: true, message: "Account deleted." };
}
