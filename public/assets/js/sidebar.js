const nav = document.querySelector(".sidebar-nav");

if (nav) {
  nav.innerHTML = `
    <a class="nav-item" data-page="dashboard.html" href="dashboard.html"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg><span>Dashboard</span></a>
    <a class="nav-item" data-page="profile.html" href="profile.html"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg><span>My Profile</span></a>
    <a class="nav-item" data-page="findblood-donors.html" href="findblood-donors.html"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.2 3.3-7 8-7s7.3 2.8 8 7"/></svg><span>Find Blood Donors</span></a>
    <a class="nav-item" data-page="blood-requests.html" href="blood-requests.html"><svg viewBox="0 0 24 24"><path d="M12 21s-7-4.6-7-11a4 4 0 0 1 7-2.7A4 4 0 0 1 19 10c0 6.4-7 11-7 11z"/><path d="M12 8v6M9 11h6"/></svg><span>Create Blood Request</span></a>
    <a class="nav-item" data-page="hospitals.html" href="hospitals.html"><svg viewBox="0 0 24 24"><path d="M3 21V5l9-3 9 3v16M9 21v-6h6v6M12 7v5M9.5 9.5h5"/></svg><span>Nearby Hospitals</span></a>
    <a class="nav-item" data-page="messages.html" data-message-nav href="messages.html"><svg viewBox="0 0 24 24"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/><path d="M8 10h8M8 14h5"/></svg><span>Chat / Messages</span><b class="nav-badge">3</b></a>
    <a class="nav-item" data-page="notifications.html" data-notification-nav href="notifications.html"><svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg><span>Notifications</span><b class="nav-badge">5</b></a>
    <a class="nav-item" data-page="account-settings.html" href="account-settings.html"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.82 1.82-.06-.06A1.7 1.7 0 0 0 16 18.36a1.7 1.7 0 0 0-1 .64l-.04.09V21h-2.6v-.91l-.04-.09a1.7 1.7 0 0 0-1-.64 1.7 1.7 0 0 0-1.88.34l-.06.06-1.82-1.82.06-.06A1.7 1.7 0 0 0 7.96 16a1.7 1.7 0 0 0-.64-1l-.09-.04H5.7v-2.6h1.53l.09-.04a1.7 1.7 0 0 0 .64-1 1.7 1.7 0 0 0-.34-1.88l-.06-.06L9.38 7.56l.06.06A1.7 1.7 0 0 0 11.32 7.96a1.7 1.7 0 0 0 1-.64l.04-.09V5.7h2.6v1.53l.04.09a1.7 1.7 0 0 0 1 .64 1.7 1.7 0 0 0 1.88-.34l.06-.06 1.82 1.82-.06.06A1.7 1.7 0 0 0 19.36 11a1.7 1.7 0 0 0 .64 1l.09.04H21.6v2.6h-1.53l-.09.04a1.7 1.7 0 0 0-.64 1z"/></svg><span>Account Settings</span></a>`;

  const currentPage = decodeURIComponent(window.location.pathname.split("/").pop()).toLowerCase();
  const pageAliases = {
    "create-request.html": "blood-requests.html",
  };
  const activePage = pageAliases[currentPage] || currentPage;
  nav.querySelectorAll(".nav-item").forEach((link) => {
    const active = link.dataset.page === activePage;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
  });
}

const sidebarBottom = document.querySelector(".sidebar-bottom");
if (sidebarBottom) {
  const logout = sidebarBottom.querySelector(".logout-button");
  const help = sidebarBottom.querySelector(".help-card");
  if (logout) sidebarBottom.insertBefore(logout, help || null);
  if (help) sidebarBottom.appendChild(help);
  sidebarBottom.style.borderTop = "1px solid #edf0f4";
  sidebarBottom.style.marginTop = "auto";
}

const logoutButton = document.querySelector("#logout-button");
logoutButton?.addEventListener("click", (event) => {
  if (!window.confirm("Log out of this device?")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  localStorage.removeItem("bloodlink_session");
  sessionStorage.removeItem("bloodlink_session");
  window.location.assign("/pages/log%20in%20.html?portal=requester");
}, true);
