import { getSession, getUnreadConversationCount, getUnreadNotificationCount, getLoggedInUser, apiRequest } from "./store.js";

function applyRequesterAvatar(element, photo, name) {
  if (!element) return;
  const initials = String(name || "Requester").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  element.textContent = initials;
  element.style.backgroundImage = "";
  if (!photo) return;
  const image = new Image();
  image.onload = () => {
    element.textContent = "";
    element.style.backgroundImage = `url("${photo}")`;
    element.style.backgroundSize = "cover";
    element.style.backgroundPosition = "center";
  };
  image.onerror = () => {
    element.textContent = initials;
    element.style.backgroundImage = "";
  };
  image.src = photo;
}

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
import { populateLocationSelect } from "./locations.js";

const session = getSession();
if (!session) {
  window.location.replace("/pages/log%20in%20.html");
} else {
  const loggedInUser = getLoggedInUser();
  document.querySelector("#profile-name").textContent = loggedInUser?.fullName || session.name || "User";
  const fullNameInput = document.querySelector("#full-name");
  if (fullNameInput) fullNameInput.value = session.name || "User";
  const avatar = document.querySelector(".avatar");
  applyRequesterAvatar(avatar, loggedInUser?.photo || loggedInUser?.profile_photo_url, loggedInUser?.fullName || session.name);
}


// Load the latest requester profile from the backend.
if (session) {
  apiRequest("/api/auth/profile")
    .then((result) => {
      const user = result.user;
      if (!user) return;

      const fullName = user.full_name || "User";
      const profileName = document.querySelector("#profile-name");
      const avatar = document.querySelector(".avatar");

      if (profileName) {
        profileName.textContent = fullName;
      }

      if (avatar) applyRequesterAvatar(avatar, user.profile_photo_url, fullName);
    })
    .catch((error) => {
      console.error("Could not load requester profile:", error);
    });
}
const profileForm = document.querySelector("#profile-form");
if (profileForm) {
  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fullName = form.elements.fullName.value.trim();
    if (fullName) {
      document.querySelector(".profile-card h2").textContent = fullName;
      document.querySelector("#profile-name").textContent = fullName;
    }
  });
}

const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
menuButton?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
});
document.addEventListener("click", (event) => {
  if (window.innerWidth > 767 || !sidebar?.classList.contains("open")) return;
  if (!sidebar.contains(event.target) && !menuButton?.contains(event.target)) {
    sidebar.classList.remove("open");
  }
});

const messageBadge = document.querySelector("[data-message-nav] .nav-badge");
if (messageBadge) {
  const unread = getUnreadConversationCount();
  messageBadge.textContent = String(unread);
  messageBadge.hidden = unread === 0;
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
updateNotificationBadges();

const locationFilter = document.querySelector("#location-filter");
if (locationFilter) {
  populateLocationSelect(locationFilter, { includeAll: true });
}

const nameFilter = document.querySelector("#donor-name-search");
const bloodFilter = document.querySelector("#blood-filter");
const availableFilter = document.querySelector(".available-check input");
const donorGrid = document.querySelector(".donor-grid");
const resultsHeading = document.querySelector(".donor-results h2");

function filterDonors() {
  if (!donorGrid || !resultsHeading) return;
  const nameQuery = nameFilter?.value.trim().toLowerCase() || "";
  const bloodQuery = bloodFilter?.value || "All blood types";
  const locationQuery = locationFilter?.value || "All locations";
  let visibleCount = 0;

  donorGrid.querySelectorAll(".donor-card").forEach((card) => {
    const name = card.querySelector("h3")?.textContent.trim().toLowerCase() || "";
    const blood = card.querySelector(".blood-badge")?.textContent.trim() || "";
    const locationText = card.querySelector(".donor-location")?.textContent || "";
    const location = locationText.split("â€¢")[0].trim();
    const matchesName = !nameQuery || name.includes(nameQuery);
    const matchesBlood = bloodQuery === "All blood types" || blood === bloodQuery;
    const matchesLocation = locationQuery === "All locations" || location === locationQuery;
    const matchesAvailable = !availableFilter?.checked || card.querySelector(".available-label");
    const visible = matchesName && matchesBlood && matchesLocation && Boolean(matchesAvailable);
    card.hidden = !visible;
    if (visible) visibleCount += 1;
  });

  resultsHeading.textContent = visibleCount === 0
    ? "No donors found"
    : `${visibleCount} donor${visibleCount === 1 ? "" : "s"} found`;
}

nameFilter?.addEventListener("input", filterDonors);
bloodFilter?.addEventListener("change", filterDonors);
locationFilter?.addEventListener("change", filterDonors);
availableFilter?.addEventListener("change", filterDonors);
filterDonors();

document.querySelectorAll(".donor-card").forEach((card) => {
  const button = card.querySelector(".message-button");
  if (!button) return;
  button.addEventListener("click", () => {
    const name = card.querySelector("h3")?.textContent.trim() || "Blood Donor";
    const slug = card.dataset.donorId || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const bloodType = card.querySelector(".blood-badge")?.textContent.trim() || "";
    const location = card.querySelector(".donor-location")?.textContent.split("â€¢")[0].trim() || "";
    const params = new URLSearchParams({
      donor: slug,
      name,
      bloodType,
      location
    });
    window.location.assign(`messages.html?${params.toString()}`);
  });
});




