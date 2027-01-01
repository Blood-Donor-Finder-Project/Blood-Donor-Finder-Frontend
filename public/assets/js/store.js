// Resolved from this file's location (assets/js/), so it works from any page.
const LOGIN_URL = new URL("../../pages/log%20in%20.html", import.meta.url).href;
const SESSION_KEY = "bloodlink_session";

// Read the login session from browser storage.
export function getSession() {
  const raw =
    localStorage.getItem(SESSION_KEY) ||
    sessionStorage.getItem(SESSION_KEY);

  if (!raw) return null;

  try {
    const session = JSON.parse(raw);

    if (!session.token || !session.user) {
      clearSession();
      return null;
    }

    return {
      ...session,
      name: session.user.full_name || session.user.fullName || ""
    };
  } catch {
    clearSession();
    return null;
  }
}

// Get the logged-in user using the real login response.
export function getLoggedInUser() {
  const session = getSession();

  if (!session?.user) return null;

  return {
    ...session.user,
    fullName:
      session.user.full_name ||
      session.user.fullName ||
      ""
  };
}

// Remove the session from both storage locations.
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

// Reusable authenticated API request.
export async function apiRequest(url, options = {}) {
  const session = getSession();

  if (!session?.token) {
    clearSession();
    window.location.replace(LOGIN_URL);
    throw new Error("Your session has expired. Please sign in again.");
  }

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${session.token}`);

  const response = await fetch(url, {
    ...options,
    headers
  });

  let result = {};

  try {
    result = await response.json();
  } catch {
    result = {};
  }

  if (response.status === 401) {
    clearSession();
    window.location.replace(LOGIN_URL);
    throw new Error(result.message || "Please sign in again.");
  }

  if (!response.ok) {
    throw new Error(result.message || "The request failed.");
  }

  return result;
}

// Temporary display values until unread-count integration.
export function getUnreadConversationCount() {
  return 0;
}

export function getUnreadNotificationCount() {
  return 0;
}