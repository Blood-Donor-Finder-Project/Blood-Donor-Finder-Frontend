import {
  apiRequest,
  clearSession,
  getLoggedInUser,
  getUnreadNotificationCount
} from "./store.js";

// ========================================
// REQUESTER AVATAR
// ========================================

function applyRequesterAvatar(element, photo, name) {
  if (!element) return;

  const initials = String(name || "Requester")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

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

// ========================================
// NOTIFICATION BADGES
// ========================================

async function loadNotificationBadge() {
  try {
    const result = await apiRequest("/api/notifications/unread-count");
    const count = Math.max(0, Number(result.unread_count) || 0);

    document.querySelectorAll(
      "[data-notification-nav] .nav-badge, .bell-button b"
    ).forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  } catch (error) {
    console.error("Load notification badge error:", error);
  }
}

function updateNotificationBadges() {
  const unread = getUnreadNotificationCount();

  const sidebarBadge = document.querySelector(
    "[data-notification-nav] .nav-badge"
  );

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

// ========================================
// AUTHENTICATION
// ========================================

const loggedInUser = getLoggedInUser();

if (!loggedInUser) {
  clearSession();
  window.location.replace("../pages/log%20in%20.html");
}

const profileName = document.querySelector("#profile-name");
const avatar = document.querySelector(".avatar");

const displayName = String(loggedInUser?.fullName || "").trim();

if (profileName) {
  profileName.textContent = displayName || "Requester";
}

applyRequesterAvatar(
  avatar,
  loggedInUser?.photo || loggedInUser?.profile_photo_url,
  displayName
);

// ========================================
// DOM ELEMENTS
// ========================================

const tableBody = document.querySelector("#request-table-body");
const statusFilter = document.querySelector("#status-filter");
const modal = document.querySelector("#request-modal");
const form = document.querySelector("#request-form");

let requests = [];
let hospitals = [];

// ========================================
// LOAD HOSPITALS FROM BACKEND
// ========================================

async function loadHospitals() {
  const hospitalSelect = form.querySelector("#request-hospital");

  hospitalSelect.disabled = true;
  hospitalSelect.innerHTML =
    '<option value="">Loading hospitals...</option>';

  try {
    const result = await apiRequest("/api/hospitals");

    hospitals = Array.isArray(result.hospitals)
      ? result.hospitals
      : [];

    if (hospitals.length === 0) {
      hospitalSelect.innerHTML =
        '<option value="">No hospitals available</option>';

      return;
    }

    hospitalSelect.innerHTML =
      '<option value="">Select hospital</option>';

    hospitals
      .slice()
      .sort((left, right) => {
        const leftLabel = `${left.name || ""} ${left.province || ""}`;
        const rightLabel = `${right.name || ""} ${right.province || ""}`;

        return leftLabel.localeCompare(rightLabel);
      })
      .forEach((hospital) => {
        const option = document.createElement("option");

        // Database hospital ID is the option value
        option.value = String(hospital.id);

        option.textContent = hospital.province
          ? `${hospital.name} - ${hospital.province}`
          : hospital.name;


        hospitalSelect.appendChild(option);
      });

    hospitalSelect.disabled = false;

    console.log("Hospitals loaded:", hospitals.length);

    // Restore hospital preselection from URL
    prefillHospitalFromURL();

  } catch (error) {
    console.error("Load hospitals error:", error);

    hospitalSelect.innerHTML =
      '<option value="">Unable to load hospitals</option>';
  } finally {
    if (hospitalSelect.options.length === 1) {
      hospitalSelect.disabled = true;
    }
  }
}

// ========================================
// HOSPITAL PRESELECTION FROM URL
// ========================================

function prefillHospitalFromURL() {
  const prefillHospital = new URLSearchParams(
    window.location.search
  ).get("hospital");

  if (!prefillHospital) return;

  const hospitalSelect = form.querySelector("#request-hospital");

  // Support either a hospital database ID or hospital name
  const selectedHospital = hospitals.find((hospital) => {
    const displayName = hospital.province
      ? `${hospital.name} - ${hospital.province}`
      : hospital.name;
    const normalizedPrefill = prefillHospital.trim().toLowerCase();

    return (
      String(hospital.id) === prefillHospital ||
      String(hospital.name || "").trim().toLowerCase() === normalizedPrefill ||
      String(displayName).trim().toLowerCase() === normalizedPrefill
    );
  });

  if (!selectedHospital) {
    console.warn("Hospital preselection not found:", prefillHospital);
    hospitalSelect.value = "";
    openModal();
    return;
  }

  // Select the real database ID
  hospitalSelect.value = String(selectedHospital.id);

  openModal();
}

// ========================================
// INITIALIZE HOSPITALS
// ========================================

loadHospitals();

// ========================================
// HTML ESCAPING
// ========================================

function escapeHtml(value) {
  const span = document.createElement("span");

  span.textContent = value == null ? "" : String(value);

  return span.innerHTML;
}

// ========================================
// NORMALIZE REQUEST STATUS
// ========================================

function normalizeStatus(status) {
  const normalized = String(status || "")
    .trim()
    .toLowerCase();

  if (["pending", "approved", "open"].includes(normalized)) {
    return "Open";
  }

  if (["fulfilled", "completed", "matched"].includes(normalized)) {
    return "Fulfilled";
  }

  if (["cancelled", "canceled"].includes(normalized)) {
    return "Cancelled";
  }

  return "Open";
}

// ========================================
// NORMALIZE REQUEST DATA
// ========================================

function normalizeRequest(request) {
  const hospital =
    request.hospital ||
    request.hospital_name ||
    request.hospitalName ||
    "";

  const rawStatus = String(request.status || "")
    .trim()
    .toLowerCase();

  return {
    id: request.id,

    bloodType:
      request.blood_group ||
      request.bloodType ||
      "",

    hospital,

    urgency: String(request.urgency || "").toLowerCase(),

    quantity: Number(request.quantity || request.units || 0),

    status: normalizeStatus(rawStatus),

    canCancel: rawStatus === "pending",

    created:
      request.created_at ||
      request.createdAt ||
      request.created ||
      ""
  };
}

// ========================================
// FORMAT DATE
// ========================================

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

// ========================================
// UPDATE SUMMARY CARDS
// ========================================

function updateSummary() {
  document.querySelector("#total-count").textContent =
    String(requests.length);

  document.querySelector("#pending-count").textContent =
    String(
      requests.filter((item) => item.status === "Open").length
    );

  document.querySelector("#matched-count").textContent =
    String(
      requests.filter((item) => item.status === "Cancelled").length
    );

  document.querySelector("#fulfilled-count").textContent =
    String(
      requests.filter((item) => item.status === "Fulfilled").length
    );
}

// ========================================
// RENDER REQUEST TABLE
// ========================================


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

        <td>
          <span class="table-blood">
            ${escapeHtml(item.bloodType)}
          </span>
        </td>

        <td>${escapeHtml(item.hospital)}</td>

        <td>
          <span class="table-pill urgency-${escapeHtml(urgency)}">
            ${escapeHtml(urgency)}
          </span>
        </td>

        <td>
          <span class="status-${escapeHtml(item.status.toLowerCase())}">
            ${escapeHtml(item.status)}
          </span>
        </td>

        <td>${escapeHtml(formatDate(item.created))}</td>

        <td>
          ${canCancel
        ? `<button class="row-action" type="button"
                   data-cancel-request-id="${escapeHtml(item.id)}">
                   Cancel
                 </button>`
        : `<span>${escapeHtml(item.status)}</span>`
      }
        </td>
      </tr>
    `;
  }).join("");

  updateSummary();
}

// ========================================
// LOAD MY REQUESTS
// ========================================

async function loadRequests() {
  const result = await apiRequest(
    "/api/blood-requests/my-requests"
  );

  requests = (
    result.requests ||
    result.data ||
    []
  ).map(normalizeRequest);

  renderTable();
}

// ========================================
// FILTER REQUESTS
// ========================================

statusFilter.addEventListener("change", renderTable);

// ========================================
// CANCEL REQUEST
// ========================================

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-cancel-request-id]");

  if (!button) return;

  button.disabled = true;

  try {
    await apiRequest(
      `/api/blood-requests/${encodeURIComponent(
        button.dataset.cancelRequestId
      )}/cancel`,
      {
        method: "PATCH"
      }
    );

    await loadRequests();

  } catch (error) {
    console.error("Cancel request error:", error);

    button.disabled = false;
  }
});

// ========================================
// OPEN REQUEST MODAL
// ========================================

function openModal() {
  const neededByInput = form.querySelector("#request-needed-by");

  const now = new Date();
  now.setSeconds(0, 0);

  const localNow = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );

  neededByInput.min = localNow.toISOString().slice(0, 16);

  modal.hidden = false;

  document.body.classList.add("modal-open");

  form.querySelector("#request-blood")?.focus();
}

// ========================================
// CLOSE REQUEST MODAL
// ========================================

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

// ========================================
// MODAL EVENTS
// ========================================

document.querySelector("#open-request-modal")
  .addEventListener("click", openModal);

document.querySelector("#close-request-modal")
  .addEventListener("click", closeModal);

document.querySelector("#cancel-request")
  .addEventListener("click", closeModal);

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) {
    closeModal();
  }
});

// ========================================
// CREATE BLOOD REQUEST
// ========================================


form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!form.reportValidity()) return;

  const patientName =
    form.querySelector("#request-patient").value.trim();

  const bloodGroup =
    form.querySelector("#request-blood").value.trim();

  const hospitalId =
    Number(form.querySelector("#request-hospital").value);

  const quantity =
    Number(form.querySelector("#request-units").value);

  const urgency =
    form.querySelector("#request-urgency").value.trim();

  const patientRelationship =
    form.querySelector("#request-relationship").value.trim();

  const contactPerson =
    form.querySelector("#request-contact").value.trim();

  const contactPhone =
    form.querySelector("#request-phone").value.trim();

  const neededByInput =
    form.querySelector("#request-needed-by");

  const neededByDate = new Date(neededByInput.value);

  const description =
    form.querySelector("#request-notes").value.trim();

  const submitButton =
    form.querySelector(".submit-request");

  const submitError =
    form.querySelector("#request-submit-error");

  submitError.textContent = "";

  // Validate hospital
  if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
    submitError.textContent = "Please select a valid hospital.";
    return;
  }

  // Validate quantity
  if (!Number.isInteger(quantity) || quantity < 1) {
    submitError.textContent =
      "Please enter a valid number of blood units.";
    return;
  }

  // Validate needed-by date
  if (
    Number.isNaN(neededByDate.getTime()) ||
    neededByDate.getTime() <= Date.now()
  ) {
    neededByInput.setCustomValidity(
      "Needed by must be in the future."
    );

    neededByInput.reportValidity();

    neededByInput.setCustomValidity("");

    return;
  }

  submitButton.disabled = true;

  try {
    const requestData = {
      hospital_id: hospitalId,
      blood_group: bloodGroup,
      quantity: quantity,
      urgency: urgency,

      patient_name: patientName,
      patient_relationship: patientRelationship,
      contact_person: contactPerson,
      contact_phone: contactPhone,
      needed_by: neededByDate.toISOString(),
      description: description
    };

    console.log("Creating blood request:", requestData);

    await apiRequest("/api/blood-requests", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(requestData)
    });

    closeModal();

    await loadRequests();

  } catch (error) {
    console.error("Create request error:", error);

    submitError.textContent =
      error.message || "Unable to create the blood request.";

  } finally {
    submitButton.disabled = false;
  }
});

// ========================================
// MOBILE SIDEBAR
// ========================================

const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");

menuButton?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
});

document.addEventListener("click", (event) => {
  if (
    window.innerWidth > 767 ||
    !sidebar?.classList.contains("open")
  ) {
    return;
  }

  if (
    !sidebar.contains(event.target) &&
    !menuButton?.contains(event.target)
  ) {
    sidebar.classList.remove("open");
  }
});

// ========================================
// LOGOUT
// ========================================

document.querySelector("#logout-button")
  .addEventListener("click", () => {
    clearSession();

    window.location.replace("../pages/log%20in%20.html");
  });

// ========================================
// INITIALIZE PAGE
// ========================================

loadNotificationBadge();

loadRequests()
  .catch((error) => {
    console.error("Load blood requests error:", error);
  })
  .finally(updateNotificationBadges);
