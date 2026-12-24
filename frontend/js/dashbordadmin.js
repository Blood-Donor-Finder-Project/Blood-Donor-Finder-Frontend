
const defaultData = {
  requests: [
    {
      id: 1,
      patient: "Dara Sok",
      blood: "A+",
      units: 2,
      priority: "Urgent",
      status: "Pending"
    },
    {
      id: 2,
      patient: "Sokha Chan",
      blood: "O+",
      units: 1,
      priority: "Normal",
      status: "Approved"
    },
    {
      id: 3,
      patient: "Vanna Kim",
      blood: "B+",
      units: 3,
      priority: "Critical",
      status: "Pending"
    }
  ],

  donors: [
    {
      id: 1,
      name: "John Smith",
      phone: "012345678",
      blood: "O+",
      location: "Phnom Penh"
    },
    {
      id: 2,
      name: "Dara Vann",
      phone: "098765432",
      blood: "A+",
      location: "Kandal"
    },
    {
      id: 3,
      name: "Sokha Lim",
      phone: "011223344",
      blood: "B+",
      location: "Takeo"
    }
  ],

  donations: [
    {
      id: 1,
      donor: "John Smith",
      blood: "O+",
      units: 1,
      date: "2026-12-15"
    }
  ],

  appointments: [
    {
      id: 1,
      donor: "Dara Vann",
      date: "2026-12-20",
      time: "09:00",
      status: "Scheduled"
    }
  ],

  staff: [
    {
      id: 1,
      name: "Admin User",
      email: "admin@hospital.com",
      role: "Hospital Admin",
      status: "Active"
    },
    {
      id: 2,
      name: "Medical Officer",
      email: "doctor@hospital.com",
      role: "Doctor",
      status: "Active"
    }
  ],

  messages: [
    {
      id: 1,
      title: "Welcome to BloodLink",
      message: "Your hospital dashboard is ready.",
      date: "2026-12-18"
    }
  ],

  profile: {
    name: "BloodLink Hospital",
    email: "hospital@example.com",
    phone: "012345678",
    address: "Phnom Penh, Cambodia"
  }
};

let data;

try {
  data = JSON.parse(
    localStorage.getItem("bloodlink_demo_v1")
  ) || JSON.parse(JSON.stringify(defaultData));
} catch (error) {
  data = JSON.parse(JSON.stringify(defaultData));
}

function saveData() {
  localStorage.setItem(
    "bloodlink_demo_v1",
    JSON.stringify(data)
  );

  renderAll();
}


// =====================================
// 2. PAGE NAVIGATION
// =====================================

function showPage(pageId, element) {

  document.querySelectorAll(".content-section")
    .forEach(section => {
      section.classList.remove("active");
    });

  const page = document.getElementById(pageId);

  if (page) {
    page.classList.add("active");
  }

  document.querySelectorAll(".nav-link")
    .forEach(link => {
      link.classList.remove("active");
    });

  if (element) {
    element.classList.add("active");
  } else {
    const link = [...document.querySelectorAll(".nav-link")]
      .find(item =>
        item.getAttribute("onclick")?.includes(
          `'${pageId}'`
        )
      );

    if (link) link.classList.add("active");
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}


// =====================================
// 3. DASHBOARD STATISTICS
// =====================================

function renderOverview() {

  document.getElementById("totalDonors").textContent =
    data.donors.length;

  document.getElementById("totalRequests").textContent =
    data.requests.length;

  document.getElementById("totalAppointments").textContent =
    data.appointments.length;

  document.getElementById("totalStaff").textContent =
    data.staff.length;


  document.getElementById("recentRequests").innerHTML =
    data.requests.slice(-4).reverse().map(request => `
                <div class="flex justify-between items-center border-b pb-3">
                    <div>
                        <p class="font-semibold text-sm">
                            ${escapeHTML(request.patient)}
                        </p>
                        <p class="text-xs text-slate-400">
                            ${escapeHTML(request.blood)} · ${request.units} unit(s)
                        </p>
                    </div>

                    <span class="text-xs font-semibold text-rose-600">
                        ${escapeHTML(request.status)}
                    </span>
                </div>
            `).join("") || "<p>No requests yet.</p>";


  document.getElementById("recentDonors").innerHTML =
    data.donors.slice(-4).reverse().map(donor => `
                <div class="flex justify-between items-center border-b pb-3">
                    <div>
                        <p class="font-semibold text-sm">
                            ${escapeHTML(donor.name)}
                        </p>
                        <p class="text-xs text-slate-400">
                            ${escapeHTML(donor.location)}
                        </p>
                    </div>

                    <span class="bg-rose-100 text-rose-600 px-3 py-1 rounded-full text-xs">
                        ${escapeHTML(donor.blood)}
                    </span>
                </div>
            `).join("") || "<p>No donors yet.</p>";
}


// =====================================
// 4. BLOOD REQUEST MANAGEMENT
// =====================================

function renderRequests() {

  document.getElementById("requestsTable").innerHTML =
    data.requests.map(request => `
                <tr class="border-b hover:bg-slate-50">

                    <td class="p-3 font-semibold">
                        ${escapeHTML(request.patient)}
                    </td>

                    <td class="p-3">
                        ${escapeHTML(request.blood)}
                    </td>

                    <td class="p-3">
                        ${request.units}
                    </td>

                    <td class="p-3">
                        ${escapeHTML(request.priority)}
                    </td>

                    <td class="p-3">
                        <span class="bg-rose-50 text-rose-600 px-3 py-1 rounded-full text-xs">
                            ${escapeHTML(request.status)}
                        </span>
                    </td>

                    <td class="p-3 whitespace-nowrap">
                        <button class="text-blue-600 mr-2"
                            onclick="editRequest(${request.id})">
                            Edit
                        </button>

                        <button class="text-red-600"
                            onclick="deleteRequest(${request.id})">
                            Delete
                        </button>
                    </td>

                </tr>
            `).join("");
}


function addRequest() {

  const patient = prompt("Enter patient name:");
  if (!patient || !patient.trim()) return;

  const blood = prompt("Blood group (A+, A-, B+, B-, O+, O-, AB+, AB-):");
  if (!blood) return;

  const validBlood = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

  if (!validBlood.includes(blood.toUpperCase())) {
    alert("Invalid blood group.");
    return;
  }

  const units = Number(prompt("Number of units:"));

  if (!Number.isInteger(units) || units <= 0) {
    alert("Please enter a valid number of units.");
    return;
  }

  const priority = prompt("Priority: Normal, Urgent, Critical");

  if (!["Normal", "Urgent", "Critical"].includes(priority)) {
    alert("Invalid priority.");
    return;
  }

  data.requests.push({
    id: Date.now(),
    patient: patient.trim(),
    blood: blood.toUpperCase(),
    units,
    priority,
    status: "Pending"
  });

  saveData();
}


function editRequest(id) {

  const request = data.requests.find(item => item.id === id);
  if (!request) return;

  const status = prompt(
    "Enter status: Pending, Approved, Completed, Rejected",
    request.status
  );

  if (!status) return;

  if (!["Pending", "Approved", "Completed", "Rejected"].includes(status)) {
    alert("Invalid status.");
    return;
  }

  request.status = status;

  saveData();
}


function deleteRequest(id) {

  if (!confirm("Delete this blood request?")) return;

  data.requests = data.requests.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 5. DONOR MANAGEMENT
// =====================================

function renderDonors() {

  document.getElementById("donorsTable").innerHTML =
    data.donors.map(donor => `
                <tr class="border-b hover:bg-slate-50">

                    <td class="p-3 font-semibold">
                        ${escapeHTML(donor.name)}
                    </td>

                    <td class="p-3">
                        ${escapeHTML(donor.phone)}
                    </td>

                    <td class="p-3">
                        <span class="bg-rose-100 text-rose-600 px-3 py-1 rounded-full">
                            ${escapeHTML(donor.blood)}
                        </span>
                    </td>

                    <td class="p-3">
                        ${escapeHTML(donor.location)}
                    </td>

                    <td class="p-3 whitespace-nowrap">
                        <button class="text-blue-600 mr-2"
                            onclick="editDonor(${donor.id})">
                            Edit
                        </button>

                        <button class="text-red-600"
                            onclick="deleteDonor(${donor.id})">
                            Delete
                        </button>
                    </td>

                </tr>
            `).join("");
}


function addDonor() {

  const name = prompt("Donor name:");
  if (!name || !name.trim()) return;

  const phone = prompt("Phone number:");
  if (!phone || !phone.trim()) return;

  const blood = prompt("Blood group:");
  if (!blood) return;

  const validBlood = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

  if (!validBlood.includes(blood.toUpperCase())) {
    alert("Invalid blood group.");
    return;
  }

  const location = prompt("Location:");

  if (!location || !location.trim()) return;

  data.donors.push({
    id: Date.now(),
    name: name.trim(),
    phone: phone.trim(),
    blood: blood.toUpperCase(),
    location: location.trim()
  });

  saveData();
}


function editDonor(id) {

  const donor = data.donors.find(item => item.id === id);
  if (!donor) return;

  const name = prompt("Donor name:", donor.name);
  if (!name || !name.trim()) return;

  const phone = prompt("Phone:", donor.phone);
  if (!phone || !phone.trim()) return;

  const location = prompt("Location:", donor.location);
  if (!location || !location.trim()) return;

  donor.name = name.trim();
  donor.phone = phone.trim();
  donor.location = location.trim();

  saveData();
}


function deleteDonor(id) {

  if (!confirm("Delete this donor?")) return;

  data.donors = data.donors.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 6. DONATION RECORDS
// =====================================

function renderDonations() {

  document.getElementById("donationsTable").innerHTML =
    data.donations.map(item => `
                <tr class="border-b">

                    <td class="p-3">${escapeHTML(item.donor)}</td>
                    <td class="p-3">${escapeHTML(item.blood)}</td>
                    <td class="p-3">${item.units}</td>
                    <td class="p-3">${escapeHTML(item.date)}</td>

                    <td class="p-3">
                        <button class="text-red-600"
                            onclick="deleteDonation(${item.id})">
                            Delete
                        </button>
                    </td>

                </tr>
            `).join("");
}


function addDonation() {

  const donor = prompt("Donor name:");
  if (!donor || !donor.trim()) return;

  const blood = prompt("Blood group:");
  if (!blood) return;

  const validBlood = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

  if (!validBlood.includes(blood.toUpperCase())) {
    alert("Invalid blood group.");
    return;
  }

  const units = Number(prompt("Units donated:"));

  if (!Number.isInteger(units) || units <= 0) {
    alert("Invalid units.");
    return;
  }

  data.donations.push({
    id: Date.now(),
    donor: donor.trim(),
    blood: blood.toUpperCase(),
    units,
    date: new Date().toISOString().slice(0, 10)
  });

  saveData();
}


function deleteDonation(id) {

  if (!confirm("Delete this donation record?")) return;

  data.donations = data.donations.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 7. APPOINTMENT MANAGEMENT
// =====================================

function renderAppointments() {

  document.getElementById("appointmentsTable").innerHTML =
    data.appointments.map(item => `
                <tr class="border-b">

                    <td class="p-3">${escapeHTML(item.donor)}</td>
                    <td class="p-3">${escapeHTML(item.date)}</td>
                    <td class="p-3">${escapeHTML(item.time)}</td>
                    <td class="p-3">${escapeHTML(item.status)}</td>

                    <td class="p-3 whitespace-nowrap">
                        <button class="text-blue-600 mr-2"
                            onclick="editAppointment(${item.id})">
                            Edit
                        </button>

                        <button class="text-red-600"
                            onclick="deleteAppointment(${item.id})">
                            Delete
                        </button>
                    </td>

                </tr>
            `).join("");
}


function addAppointment() {

  const donor = prompt("Donor name:");
  if (!donor || !donor.trim()) return;

  const date = prompt("Appointment date (YYYY-MM-DD):");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    alert("Please use YYYY-MM-DD.");
    return;
  }

  const time = prompt("Appointment time (HH:MM):");

  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    alert("Please use HH:MM.");
    return;
  }

  data.appointments.push({
    id: Date.now(),
    donor: donor.trim(),
    date,
    time,
    status: "Scheduled"
  });

  saveData();
}


function editAppointment(id) {

  const appointment = data.appointments.find(item => item.id === id);
  if (!appointment) return;

  const status = prompt(
    "Status: Scheduled, Completed, Cancelled",
    appointment.status
  );

  if (!["Scheduled", "Completed", "Cancelled"].includes(status)) {
    alert("Invalid status.");
    return;
  }

  appointment.status = status;

  saveData();
}


function deleteAppointment(id) {

  if (!confirm("Delete this appointment?")) return;

  data.appointments = data.appointments.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 8. STAFF MANAGEMENT
// =====================================

function renderStaff() {

  document.getElementById("staffTable").innerHTML =
    data.staff.map(item => `
                <tr class="border-b">

                    <td class="p-3 font-semibold">
                        ${escapeHTML(item.name)}
                    </td>

                    <td class="p-3">${escapeHTML(item.email)}</td>
                    <td class="p-3">${escapeHTML(item.role)}</td>
                    <td class="p-3">${escapeHTML(item.status)}</td>

                    <td class="p-3 whitespace-nowrap">
                        <button class="text-blue-600 mr-2"
                            onclick="editStaff(${item.id})">
                            Edit
                        </button>

                        <button class="text-red-600"
                            onclick="deleteStaff(${item.id})">
                            Delete
                        </button>
                    </td>

                </tr>
            `).join("");
}


function addStaff() {

  const name = prompt("Staff name:");
  if (!name || !name.trim()) return;

  const email = prompt("Staff email:");

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert("Invalid email.");
    return;
  }

  const role = prompt("Role: Doctor, Nurse, Staff");

  if (!["Doctor", "Nurse", "Staff"].includes(role)) {
    alert("Invalid role.");
    return;
  }

  data.staff.push({
    id: Date.now(),
    name: name.trim(),
    email: email.trim(),
    role,
    status: "Active"
  });

  saveData();
}


function editStaff(id) {

  const staff = data.staff.find(item => item.id === id);
  if (!staff) return;

  const status = prompt(
    "Status: Active or Inactive",
    staff.status
  );

  if (!["Active", "Inactive"].includes(status)) {
    alert("Invalid status.");
    return;
  }

  staff.status = status;

  saveData();
}


function deleteStaff(id) {

  if (!confirm("Delete this staff member?")) return;

  data.staff = data.staff.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 9. MESSAGES & NOTIFICATIONS
// =====================================

function renderMessages() {

  document.getElementById("messagesList").innerHTML =
    data.messages.map(item => `
                <div class="stat-card">

                    <div class="flex justify-between gap-3">

                        <div>
                            <h3 class="font-bold">
                                ${escapeHTML(item.title)}
                            </h3>

                            <p class="text-sm text-slate-500 mt-2">
                                ${escapeHTML(item.message)}
                            </p>

                            <p class="text-xs text-slate-400 mt-3">
                                ${escapeHTML(item.date)}
                            </p>
                        </div>

                        <button class="text-red-600"
                            onclick="deleteMessage(${item.id})">
                            Delete
                        </button>

                    </div>

                </div>
            `).join("") || "<p>No messages available.</p>";
}


function deleteMessage(id) {

  if (!confirm("Delete this message?")) return;

  data.messages = data.messages.filter(item => item.id !== id);

  saveData();
}


// =====================================
// 10. REPORTS & ANALYTICS
// =====================================

function renderReports() {

  const total = data.requests.length || 1;

  const statuses = ["Pending", "Approved", "Completed", "Rejected"];

  document.getElementById("reportStats").innerHTML =
    statuses.map(status => {

      const count = data.requests.filter(
        item => item.status === status
      ).length;

      const percentage = (count / total) * 100;

      return `
                    <div>

                        <div class="flex justify-between mb-2 text-sm">
                            <span>${status}</span>
                            <strong>${count}</strong>
                        </div>

                        <div class="w-full bg-slate-100 rounded-full h-3">
                            <div class="bg-rose-500 h-3 rounded-full"
                                style="width:${percentage}%">
                            </div>
                        </div>

                    </div>
                `;

    }).join("");
}


// =====================================
// 11. HOSPITAL PROFILE
// =====================================

function renderProfile() {

  document.getElementById("hospitalName").value =
    data.profile.name;

  document.getElementById("hospitalEmail").value =
    data.profile.email;

  document.getElementById("hospitalPhone").value =
    data.profile.phone;

  document.getElementById("hospitalAddress").value =
    data.profile.address;
}


document.getElementById("profileForm").addEventListener(
  "submit",
  function (event) {

    event.preventDefault();

    data.profile = {
      name: document.getElementById("hospitalName").value.trim(),
      email: document.getElementById("hospitalEmail").value.trim(),
      phone: document.getElementById("hospitalPhone").value.trim(),
      address: document.getElementById("hospitalAddress").value.trim()
    };

    saveData();

    alert("Hospital profile updated successfully!");
  }
);


// =====================================
// 12. EXPORT DATA
// =====================================

function exportRequests() {

  const headers = [
    "Patient",
    "Blood Group",
    "Units",
    "Priority",
    "Status"
  ];

  const rows = data.requests.map(item => [
    item.patient,
    item.blood,
    item.units,
    item.priority,
    item.status
  ]);

  const csv = [headers, ...rows]
    .map(row =>
      row.map(value =>
        `"${String(value).replace(/"/g, '""')}"`
      ).join(",")
    ).join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;"
  });

  downloadFile(blob, "blood-requests.csv");
}


function backupData() {

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  downloadFile(blob, "bloodlink-backup.json");
}


function downloadFile(blob, filename) {

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  link.click();

  URL.revokeObjectURL(url);
}


// =====================================
// 13. RESET DEMO DATA
// =====================================

function resetData() {

  if (!confirm("Reset all demo data?")) return;

  data = JSON.parse(JSON.stringify(defaultData));

  saveData();

  renderProfile();

  alert("Demo data has been reset.");
}


// =====================================
// 14. SECURITY: ESCAPE HTML TEXT
// =====================================

function escapeHTML(value) {

  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}


// =====================================
// 15. RENDER ALL DATA
// =====================================

function renderAll() {

  renderOverview();
  renderRequests();
  renderDonors();
  renderDonations();
  renderAppointments();
  renderStaff();
  renderMessages();
  renderReports();
  renderProfile();

  if (window.lucide) {
    lucide.createIcons();
  }
}


// =====================================
// 16. INITIALIZE DASHBOARD
// =====================================

document.addEventListener("DOMContentLoaded", function () {

  renderAll();

});


