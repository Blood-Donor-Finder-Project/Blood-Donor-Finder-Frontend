import {
  apiRequest,
  clearSession,
  getLoggedInUser,
  getUnreadNotificationCount
} from "./store.js";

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

const loggedInUser = getLoggedInUser();

if (!loggedInUser) {
  clearSession();
  window.location.replace("../pages/log%20in%20.html");
}

const profileName = document.querySelector("#profile-name");
const avatar = document.querySelector(".avatar");
const displayName = String(loggedInUser?.fullName || "").trim();

profileName.textContent = displayName || "Requester";
applyRequesterAvatar(avatar, loggedInUser?.photo || loggedInUser?.profile_photo_url, displayName);

const tableBody = document.querySelector("#request-table-body");
const statusFilter = document.querySelector("#status-filter");
const modal = document.querySelector("#request-modal");
const form = document.querySelector("#request-form");
let requests = [];

function escapeHtml(value) {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML;
}

function normalizeStatus(status) {
  const normalized = String(status || "").trim().toLowerCase();

  if (["pending", "approved", "open"].includes(normalized)) return "Open";
  if (["fulfilled", "completed", "matched"].includes(normalized)) return "Fulfilled";
  if (["cancelled", "canceled"].includes(normalized)) return "Cancelled";
  return "Open";
}

function normalizeRequest(request) {
  const hospital = request.hospital ||
    request.hospital_name ||
    request.hospitalName ||
    "";
  const rawStatus = String(request.status || "").trim().toLowerCase();

  return {
    id: request.id,
    bloodType: request.blood_group || request.bloodType || "",
    hospital,
    urgency: String(request.urgency || "").toLowerCase(),
    quantity: Number(request.quantity || request.units || 0),
    status: normalizeStatus(rawStatus),
    canCancel: rawStatus === "pending",
    created: request.created_at || request.createdAt || request.created || ""
  };
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

function updateSummary() {
  document.querySelector("#total-count").textContent = String(requests.length);
  document.querySelector("#pending-count").textContent = String(
    requests.filter((item) => item.status === "Open").length
  );
  document.querySelector("#matched-count").textContent = String(
    requests.filter((item) => item.status === "Cancelled").length
  );
  document.querySelector("#fulfilled-count").textContent = String(
    requests.filter((item) => item.status === "Fulfilled").length
  );
}

function renderTable() {
  const selected = statusFilter.value;
  const visible = selected === "All"
    ? requests
    : requests.filter((item) => item.status === selected);

  tableBody.innerHTML = visible.map((item) => {
    const canCancel = item.canCancel;
    const urgency = item.urgency || "normal";

    return `
      <tr>
        <td><strong>#${escapeHtml(item.id)}</strong></td>
        <td><span class="table-blood">${escapeHtml(item.bloodType)}</span></td>
        <td>${escapeHtml(item.hospital)}</td>
        <td><span class="table-pill urgency-${escapeHtml(urgency)}">${escapeHtml(urgency)}</span></td>
        <td><span class="status-${escapeHtml(item.status.toLowerCase())}">${escapeHtml(item.status)}</span></td>
        <td>${escapeHtml(formatDate(item.created))}</td>
        <td>${canCancel
          ? `<button class="row-action" type="button" data-cancel-request-id="${escapeHtml(item.id)}">Cancel</button>`
          : `<span>${escapeHtml(item.status)}</span>`}</td>
      </tr>
    `;
  }).join("");

  updateSummary();
}

async function loadRequests() {
  const result = await apiRequest("/api/blood-requests/my-requests");
  requests = (result.requests || result.data || []).map(normalizeRequest);
  renderTable();
}

statusFilter.addEventListener("change", renderTable);

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-cancel-request-id]");
  if (!button) return;

  button.disabled = true;

  try {
    await apiRequest(`/api/blood-requests/${encodeURIComponent(button.dataset.cancelRequestId)}/cancel`, {
      method: "PATCH"
    });
    await loadRequests();
  } catch (error) {
    console.error("Cancel request error:", error);
    button.disabled = false;
  }
});

function openModal() {
  const neededByInput = form.querySelector("#request-needed-by");
  const now = new Date();
  now.setSeconds(0, 0);
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  neededByInput.min = localNow.toISOString().slice(0, 16);
  modal.hidden = false;
  document.body.classList.add("modal-open");
  form.querySelector("#request-blood")?.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  form.reset();
  form.querySelector("#request-units").value = "1";
  form.querySelector("#request-submit-error").textContent = "";
  form.querySelectorAll(".field-error").forEach((error) => {
    error.textContent = "";
  });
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!form.reportValidity()) return;

  const patientName = form.querySelector("#request-patient").value.trim();
  const bloodGroup = form.querySelector("#request-blood").value.trim();
  const hospitalName = form.querySelector("#request-hospital").value.trim();
  const quantity = Number(form.querySelector("#request-units").value);
  const urgency = form.querySelector("#request-urgency").value.trim();
  const patientRelationship = form.querySelector("#request-relationship").value.trim();
  const contactPerson = form.querySelector("#request-contact").value.trim();
  const contactPhone = form.querySelector("#request-phone").value.trim();
  const neededByInput = form.querySelector("#request-needed-by");
  const neededByDate = new Date(neededByInput.value);
  const description = form.querySelector("#request-notes").value.trim();

  if (!Number.isInteger(quantity) || quantity < 1) return;
  if (Number.isNaN(neededByDate.getTime()) || neededByDate.getTime() <= Date.now()) {
    neededByInput.setCustomValidity("Needed by must be in the future.");
    neededByInput.reportValidity();
    neededByInput.setCustomValidity("");
    return;
  }

  const submitButton = form.querySelector(".submit-request");
  const submitError = form.querySelector("#request-submit-error");
  submitError.textContent = "";
  submitButton.disabled = true;

  try {
    await apiRequest("/api/blood-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        patient_name: patientName,
        patient_relationship: patientRelationship,
        contact_person: contactPerson,
        contact_phone: contactPhone,
        needed_by: neededByDate.toISOString(),
        hospital_name: hospitalName,
        blood_group: bloodGroup,
        quantity,
        urgency,
        description
      })
    });

    closeModal();
    await loadRequests();
  } catch (error) {
    console.error("Create request error:", error);
    submitError.textContent = error.message || "Unable to create the blood request.";
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector("#logout-button").addEventListener("click", () => {
  clearSession();
  window.location.replace("../pages/log%20in%20.html");
});

const prefillHospital = new URLSearchParams(window.location.search).get("hospital");
if (prefillHospital) openModal();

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

  if (sidebarBadge) {
    sidebarBadge.textContent = String(unread);
    sidebarBadge.hidden = unread === 0;
  }

  if (bellBadge) {
    bellBadge.textContent = String(unread);
    bellBadge.hidden = unread === 0;
  }
}

loadRequests()
  .catch((error) => {
    console.error("Load blood requests error:", error);
  })
  .finally(updateNotificationBadges);
