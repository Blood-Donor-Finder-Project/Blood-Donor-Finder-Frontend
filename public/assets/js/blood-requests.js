import { getSession, clearSession, getScopedRequests, saveScopedRequests, getUnreadNotificationCount, getLoggedInUser, addScopedNotification } from "./store.js";
import { populateLocationSelect } from "./locations.js";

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

const defaultRequests = [
  { id: "BL-1024", bloodType: "A+", hospital: "Royal Phnom Penh", urgency: "High", status: "Pending", created: "Dec 25, 2026" },
  { id: "BL-1021", bloodType: "O-", hospital: "Calmette Hospital", urgency: "Critical", status: "Matched", created: "Dec 23, 2026" },
  { id: "BL-1018", bloodType: "B+", hospital: "Khmer-Soviet Friendship", urgency: "Medium", status: "Fulfilled", created: "Dec 21, 2026" },
  { id: "BL-1015", bloodType: "AB+", hospital: "Preah Sihanouk Hospital", urgency: "Low", status: "Pending", created: "Dec 18, 2026" }
];

let requests = getScopedRequests().map((request) => ({
  ...request,
  id: String(request.id ?? 'Unknown'),
  bloodType: request.bloodType || 'Unknown',
  hospital: request.hospital || 'Hospital not specified',
  urgency: request.urgency || 'Unknown',
  created: request.created || 'Unknown',
  status: ['Open', 'Fulfilled', 'Cancelled'].includes(request.status) ? request.status : 'Open'
}));
saveScopedRequests(requests);

const tableBody = document.querySelector("#request-table-body");
const statusFilter = document.querySelector("#status-filter");

function escapeHtml(value) {
  const span = document.createElement("span");
  span.textContent = value;
  return span.innerHTML;
}

function updateSummary() {
  document.querySelector("#total-count").textContent = requests.length;
  document.querySelector("#pending-count").textContent = requests.filter((item) => item.status === "Open").length;
  document.querySelector("#matched-count").textContent = requests.filter((item) => item.status === "Cancelled").length;
  document.querySelector("#fulfilled-count").textContent = requests.filter((item) => item.status === "Fulfilled").length;
}

function renderTable() {
  const selected = statusFilter.value;
  const visible = selected === "All" ? requests : requests.filter((item) => item.status === selected);
  tableBody.innerHTML = visible.map((item) => `
    <tr>
      <td><strong>#${escapeHtml(item.id)}</strong></td>
      <td><span class="table-blood">${escapeHtml(item.bloodType)}</span></td>
      <td>${escapeHtml(item.hospital)}</td>
      <td><span class="table-pill urgency-${item.urgency.toLowerCase()}">${escapeHtml(item.urgency)}</span></td>
      <td><select class="request-status-select status-${item.status.toLowerCase()}" data-request-status-id="${escapeHtml(item.id)}" aria-label="Change status for request #${escapeHtml(item.id)}"><option value="Open" ${item.status === "Open" ? "selected" : ""}>Open</option><option value="Fulfilled" ${item.status === "Fulfilled" ? "selected" : ""}>Fulfilled</option><option value="Cancelled" ${item.status === "Cancelled" ? "selected" : ""}>Cancelled</option></select></td>
      <td>${escapeHtml(item.created)}</td>
      <td><button class="row-action" type="button" data-request-id="${escapeHtml(item.id)}" ${item.status === "Fulfilled" || item.status === "Cancelled" ? "disabled" : ""}>${item.status === "Fulfilled" ? "Completed" : item.status === "Cancelled" ? "Cancelled" : "View"}</button></td>
    </tr>
  `).join("");
  updateSummary();
}

statusFilter.addEventListener("change", renderTable);

tableBody.addEventListener("click", (event) => {
  const statusSelect = event.target.closest("[data-request-status-id]");
  if (statusSelect) return;
  const button = event.target.closest("[data-request-id]");
  if (!button || button.disabled) return;
  window.location.assign("notifications.html");
});

tableBody.addEventListener("change", (event) => {
  const statusSelect = event.target.closest("[data-request-status-id]");
  if (!statusSelect) return;
  const request = requests.find((item) => item.id === statusSelect.dataset.requestStatusId);
  if (!request) return;
  request.status = statusSelect.value;
  saveScopedRequests(requests);
  renderTable();
});

const modal = document.querySelector("#request-modal");
const form = document.querySelector("#request-form");
const requestLocation = document.querySelector("#request-location");
const neededByInput = document.querySelector("#request-needed-by");
populateLocationSelect(requestLocation);

function setNeededByMinimum() {
  if (!neededByInput) return;
  const now = new Date();
  now.setSeconds(0, 0);
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  neededByInput.min = localNow.toISOString().slice(0, 16);
}
setNeededByMinimum();

function openModal() {
  setNeededByMinimum();
  modal.hidden = false;
  document.body.classList.add("modal-open");
  form.querySelector("#request-patient")?.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  form.reset();
  const unitsInput = form.querySelector("#request-units");
  if (unitsInput) unitsInput.value = "1";
  form.querySelectorAll(".field-error").forEach((error) => { error.textContent = ""; });
  form.querySelectorAll(".input-error").forEach((input) => input.classList.remove("input-error"));
  const consent = form.querySelector("#request-consent");
  if (consent) consent.checked = false;
}

document.querySelector("#open-request-modal").addEventListener("click", openModal);
document.querySelector("#close-request-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-request").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  let valid = true;
  form.querySelectorAll("[required]").forEach((field) => {
    if (field.id === "request-consent") return;
    const error = field.parentElement.querySelector(".field-error");
    const empty = !field.value.trim();
    let message = empty ? "This field is required." : "";

    if (!empty && field.id === "request-units") {
      const units = Number(field.value);
      if (!Number.isInteger(units) || units < 1) message = "Enter at least 1 unit.";
    }
    if (!empty && field.id === "request-phone") {
      const digits = field.value.replace(/\D/g, "");
      if (!/^\d{8,15}$/.test(digits)) message = "Enter a valid phone number.";
    }
    if (!empty && field.id === "request-needed-by") {
      const neededAt = new Date(field.value);
      if (Number.isNaN(neededAt.getTime()) || neededAt.getTime() < Date.now()) {
        message = "Choose a future date and time.";
      }
    }

    field.classList.toggle("input-error", Boolean(message));
    if (error) error.textContent = message;
    if (message) valid = false;
  });
  const consent = form.querySelector("#request-consent");
  const consentError = document.querySelector("#request-consent-error");
  if (consent && !consent.checked) {
    if (consentError) consentError.textContent = "You must agree before submitting.";
    consent.focus();
    valid = false;
  } else if (consentError) {
    consentError.textContent = "";
  }
  if (!valid) return;

  const data = new FormData(form);
  const nextNumber = 1025 + requests.length;
  const request = {
    id: `BL-${nextNumber}`,
    patientName: data.get("patientName").trim(),
    bloodType: data.get("bloodType"),
    hospital: data.get("hospital").trim(),
    location: data.get("location"),
    neededBy: data.get("neededBy"),
    urgency: data.get("urgency"),
    units: Number(data.get("units")),
    contactPerson: data.get("contactPerson").trim(),
    phone: data.get("phone").trim(),
    relationship: data.get("relationship").trim(),
    notes: data.get("notes").trim(),
    status: "Open",
    consentSharedDetails: consent.checked,
    created: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date())
  };
  requests.unshift(request);
  saveScopedRequests(requests);
  addScopedNotification({
    type: "request_created",
    title: "Request sent",
    message: `Your ${request.bloodType} blood request for ${request.units} units at ${request.hospital} was sent to nearby donors.`,
    requestId: request.id
  });
  sessionStorage.setItem("bloodlink_toast", "Request sent");
  statusFilter.value = "All";
  closeModal();
  renderTable();
});

document.querySelector("#logout-button").addEventListener("click", () => {
  clearSession();
  window.location.assign("login.html");
});

renderTable();

const prefillHospital = new URLSearchParams(window.location.search).get("hospital");
if (prefillHospital) {
  openModal();
  document.querySelector("#request-hospital").value = prefillHospital;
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

function updateNotificationBadges() {
  const unread = getUnreadNotificationCount();
  const sidebarBadge = document.querySelector("[data-notification-nav] .nav-badge");
  const bellBadge = document.querySelector(".bell-button b");
  if (sidebarBadge) { sidebarBadge.textContent = String(unread); sidebarBadge.hidden = unread === 0; }
  if (bellBadge) { bellBadge.textContent = String(unread); bellBadge.hidden = unread === 0; }
}
updateNotificationBadges();
