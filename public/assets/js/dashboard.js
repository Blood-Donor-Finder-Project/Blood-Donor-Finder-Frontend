(() => {
  'use strict';
  const icons = () => window.lucide?.createIcons?.();
  document.querySelector('.topbar-notifications')?.addEventListener('click', () => { location.href = 'notifications.html'; });
  const searchForm = document.getElementById('dashboard-search');
  const searchInput = document.getElementById('dashboard-search-input');
  searchForm?.addEventListener('submit', (event) => {
    event.preventDefault(); const term = searchInput?.value.trim(); if (!term) return;
    if (document.querySelector('.hospital-finder')) { const field = document.getElementById('hospital-map-area'); if (field) { field.value = term; document.getElementById('hospital-map-search')?.requestSubmit(); } return; }
    if (document.querySelector('.hospital-grid')) { const field = document.querySelector('.hospital-search-card input'); if (field) { field.value = term; field.dispatchEvent(new Event('input')); } return; }
    if (document.querySelector('.donors-grid')) { const field = document.querySelector('.donor-filter input'); if (field) { field.value = term; field.dispatchEvent(new Event('input')); } return; }
    location.href = `findblood-donors.html?q=${encodeURIComponent(term)}`;
  });
  const query = new URLSearchParams(location.search).get('q');
  if (query && searchInput) { searchInput.value = query; const donorSearch = document.querySelector('.donor-filter input'); if (donorSearch) { donorSearch.value = query; donorSearch.dispatchEvent(new Event('input')); } }

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const setText = (node, value) => { if (node) node.textContent = value; };
  const readLocalProfile = () => {
    let saved = {}, registration = {};
    try { saved = JSON.parse(localStorage.getItem('bloodlink.requester-profile') || '{}'); } catch { /* optional storage */ }
    try { registration = JSON.parse(localStorage.getItem('bloodlink.demo-profile.requester') || '{}'); } catch { /* optional storage */ }
    return {
      ...registration, ...saved,
      personal: { name: registration.name || '', dateOfBirth: registration.dateOfBirth || '', gender: registration.gender || '', ...saved.personal },
      contact: { email: registration.email || '', phone: registration.phone || '', address: registration.address || '', ...saved.contact },
      blood: { city: registration.province || '', bloodType: '', hospitalPreference: '', ...saved.blood },
    };
  };
  const saveLocalProfile = (profile) => { try { localStorage.setItem('bloodlink.requester-profile', JSON.stringify(profile)); } catch { /* Keep the page usable if storage is disabled. */ } };

  // Real requester identity comes from the existing session endpoint.
  fetch('/api/session', { credentials: 'same-origin' }).then((response) => response.json()).then((result) => {
    if (!result.authenticated) { location.assign('/pages/log%20in%20.html'); return; }
    if (result.user?.role !== 'requester') { location.assign(result.redirect || '/'); return; }
    const local = readLocalProfile();
    const name = local.name || result.user.name || 'Requester';
    setText(document.getElementById('user-name'), name);
    const welcome = document.querySelector('#welcome-title span'); if (welcome) welcome.textContent = name.split(/\s+/)[0];
    setText(document.getElementById('profile-summary-name'), name);
    setText(document.querySelector('[data-view-field="name"]'), name);
    setText(document.querySelector('[data-view-field="email"]'), result.user.email || '');
    const nameInput = document.querySelector('[name="name"]'); if (nameInput) nameInput.value = name;
  }).catch(() => {});

  // Request lists and dashboard counts use only the existing requester requests route.
  async function loadRequesterRequests() {
    const response = await fetch('/api/requests', { credentials: 'same-origin' });
    if (response.status === 401) { location.assign('/pages/log%20in%20.html'); return []; }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load blood requests.');
    return result.requests || [];
  }
  function requestStatusClass(status) {
    const value = String(status || '').toLowerCase();
    if (value.includes('complete') || value.includes('fulfilled')) return 'status-fulfilled';
    if (value.includes('finding') || value.includes('active')) return 'status-finding';
    return 'status-pending';
  }
  function renderRequesterRequests(items) {
    const cards = document.querySelector('.my-request-list');
    if (cards) {
      cards.hidden = false;
      cards.innerHTML = items.length ? items.map((item) => `<article class="my-request-card" data-status="${escapeHtml(String(item.status || 'pending').toLowerCase())}"><span class="my-request-badge">${escapeHtml(item.blood)}</span><div class="my-request-details"><h2>${escapeHtml(item.blood)} blood needed · ${escapeHtml(item.units)} units</h2><p><i data-lucide="hospital"></i>${escapeHtml(item.hospital)}</p><p><i data-lucide="calendar-days"></i>Needed by ${escapeHtml(item.requiredDate)}</p></div><span class="my-request-status ${requestStatusClass(item.status)}">${escapeHtml(item.status)}</span></article>`).join('') : '<p class="requester-empty">You have not created any blood requests yet. <a href="create-request.html">Create a request</a>.</p>';
      document.querySelectorAll('.request-filter-pill').forEach((button) => button.addEventListener('click', () => {
        document.querySelectorAll('.request-filter-pill').forEach((pill) => pill.classList.toggle('is-active', pill === button));
        const filter = button.dataset.filter;
        cards.querySelectorAll('.my-request-card').forEach((card) => { card.hidden = filter !== 'all' && !card.dataset.status.includes(filter); });
      }));
    }
    const list = document.querySelector('.overview-page .request-list');
    if (list) list.innerHTML = items.slice(0, 4).map((item) => `<article class="request-item"><span class="blood-type-badge">${escapeHtml(item.blood)}</span><div class="request-details"><h3>${escapeHtml(item.hospital)}</h3><p><i data-lucide="hospital"></i>${escapeHtml(item.hospital)}</p><p>${escapeHtml(item.units)} unit(s) · ${escapeHtml(item.requiredDate)}</p></div><span class="request-status ${requestStatusClass(item.status)}">${escapeHtml(item.status)}</span><a class="track-button" href="my-requests.html">View</a></article>`).join('') || '<p class="requester-empty">No blood requests yet. Create your first request to get started.</p>';
    icons();
    const stats = document.querySelectorAll('.overview-page .stat-value');
    if (stats.length >= 4) { stats[0].textContent = String(items.filter((item) => !/complete|fulfilled|cancel/i.test(item.status || '')).length); stats[1].textContent = String(items.length); stats[2].textContent = '—'; stats[3].textContent = String(items.filter((item) => /complete|fulfilled/i.test(item.status || '')).length); }
    setText(document.getElementById('profile-total-requests'), String(items.length));
    setText(document.getElementById('profile-active-requests'), String(items.filter((item) => !/complete|fulfilled|cancel/i.test(item.status || '')).length));
    setText(document.getElementById('profile-fulfilled-requests'), String(items.filter((item) => /complete|fulfilled/i.test(item.status || '')).length));
  }
  document.querySelectorAll('.my-requests-page .my-request-list,.overview-page .request-list').forEach((list) => {
    list.innerHTML = '<p class="requester-empty">Loading your requests…</p>';
  });
  if (document.querySelector('.overview-page,.my-requests-page,.profile-page')) {
    loadRequesterRequests().then(renderRequesterRequests).catch((error) => {
      const list = document.querySelector('.my-request-list,.overview-page .request-list');
      if (list) { list.hidden = false; list.textContent = error.message; }
      document.querySelectorAll('.overview-page .stat-value').forEach((stat) => { stat.textContent = '—'; });
    });
  }

  // These counts used to be static sample values; hide them until the matching services exist.
  document.querySelectorAll('#sidebar-message-badge,#sidebar-notification-badge,#topbar-notification-badge').forEach((badge) => { badge.hidden = true; });

  // Donor discovery is explicitly a browser-demo directory; there is no donor-list API yet.
  const donorGrid = document.querySelector('.donors-grid');
  if (donorGrid) {
    const filters = document.querySelectorAll('.donor-filter');
    const nameInput = filters[0]?.querySelector('input');
    const selects = [...document.querySelectorAll('.donor-filter select')];
    const availableOnly = document.querySelector('.available-only input');
    const heading = document.querySelector('.donors-results-heading h2');
    const renderDonors = () => {
      let donors = [];
      try { const raw = JSON.parse(localStorage.getItem('bloodlink.demo-donors') || '[]'); donors = Array.isArray(raw) ? raw : []; } catch { /* ignore */ }
      const bloodFilter = selects[0]?.value && !/all blood/i.test(selects[0].value) ? selects[0].value : '';
      const locationFilter = selects[1]?.value && !/all location/i.test(selects[1].value) ? selects[1].value : '';
      donors = donors.filter((donor) => (!availableOnly?.checked || donor.available === true)
        && (!bloodFilter || donor.bloodGroup === bloodFilter)
        && (!locationFilter || [donor.province, donor.district, donor.location].includes(locationFilter))
        && (!nameInput?.value.trim() || String(donor.name || '').toLowerCase().includes(nameInput.value.trim().toLowerCase())));
      donorGrid.innerHTML = donors.map((donor) => {
        const phone = String(donor.phone || '').replace(/[^+\d]/g, '');
        const area = [donor.district, donor.province, donor.location].filter(Boolean).join(', ');
        return `<article class="donor-card"><span class="donor-blood-badge">${escapeHtml(donor.bloodGroup)}</span><div class="donor-card-details"><h3>${escapeHtml(donor.name)}</h3><p class="donor-location"><i data-lucide="map-pin"></i>${escapeHtml(area || 'Area not shared')}</p><div class="donor-card-footer"><span class="available-label">Available</span>${phone ? `<a class="message-donor-button" href="tel:${escapeHtml(phone)}"><i data-lucide="phone"></i><span>Call</span></a>` : ''}</div></div></article>`;
      }).join('') || '<p class="requester-empty">No donors in the local browser demo match these filters. The current backend does not provide a shared donor search.</p>';
      setText(heading, `${donors.length} demo donor${donors.length === 1 ? '' : 's'} found`); icons();
    };
    [nameInput, ...selects, availableOnly].filter(Boolean).forEach((control) => control.addEventListener(control.type === 'search' ? 'input' : 'change', renderDonors));
    renderDonors();
  }

  // Remove sample conversations and notification claims because those feeds have no backend routes.
  const messages = document.querySelector('.messages-card');
  if (messages) messages.innerHTML = '<div class="requester-empty"><strong>Messaging is not connected yet.</strong><br>The current service does not provide conversations. Use the requester phone number on a matching request to coordinate directly.</div>';
  const notifications = document.querySelector('.notifications-card');
  if (notifications) notifications.innerHTML = '<div class="requester-empty"><strong>Notifications are not connected yet.</strong><br>The current service does not provide a notification feed. Check My Blood Requests for current request status.</div>';
  const dashboardNotices = document.querySelector('.overview-page .notification-list');
  if (dashboardNotices) dashboardNotices.innerHTML = '<p class="requester-empty">A notification feed is not available from the current service.</p>';
  const fakeMap = document.querySelector('.overview-page .map-placeholder');
  if (fakeMap) fakeMap.innerHTML = '<div class="requester-empty">Donor coordinates and an interactive map are not provided by the current service. <a href="hospitals.html">Search nearby hospitals</a>.</div>';

  // Profile and preferences not supported by API routes are saved locally and labelled as demo data.
  const localProfile = readLocalProfile();
  setText(document.getElementById('profile-summary-name'), localProfile.personal?.name || localProfile.name || 'Requester');
  setText(document.getElementById('profile-summary-location'), localProfile.blood?.city || 'Location not provided');
  setText(document.getElementById('profile-summary-blood'), localProfile.blood?.bloodType ? `Blood type ${localProfile.blood.bloodType}` : 'Blood group not provided');
  document.querySelectorAll('[data-view-field]').forEach((field) => {
    const key = field.dataset.viewField;
    const group = field.closest('[data-view]')?.dataset.view;
    const value = localProfile[group]?.[key];
    if (value) field.textContent = value;
    else if (!['name','email'].includes(key)) field.textContent = 'Not provided';
  });
  document.querySelectorAll('[data-edit-card]').forEach((button) => button.addEventListener('click', () => {
    const card = button.closest('[data-profile-card]'); const form = card?.querySelector('[data-edit-form]');
    if (form) { form.hidden = false; card.querySelector('[data-view]')?.setAttribute('hidden', ''); button.hidden = true; }
  }));
  document.querySelectorAll('[data-cancel-card]').forEach((button) => button.addEventListener('click', () => {
    const card = button.closest('[data-profile-card]'); card?.querySelector('[data-edit-form]')?.reset();
    if (card) { card.querySelector('[data-edit-form]').hidden = true; card.querySelector('[data-view]')?.removeAttribute('hidden'); card.querySelector('[data-edit-card]').hidden = false; }
  }));
  document.querySelectorAll('[data-edit-form]').forEach((form) => {
    form.hidden = true;
    const cardName = form.closest('[data-profile-card]')?.dataset.profileCard;
    const stored = localProfile[cardName] || {};
    for (const [key, value] of Object.entries(stored)) { const input = form.elements.namedItem(key); if (input) input.value = value; const display = form.closest('[data-profile-card]')?.querySelector(`[data-view-field="${key}"]`); if (display) display.textContent = value; }
    form.addEventListener('submit', (event) => {
      event.preventDefault(); if (!form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form).entries()); localProfile[cardName] = values; saveLocalProfile(localProfile);
      for (const [key, value] of Object.entries(values)) { const display = form.closest('[data-profile-card]')?.querySelector(`[data-view-field="${key}"]`); if (display) display.textContent = value; }
      form.hidden = true; form.closest('[data-profile-card]')?.querySelector('[data-view]')?.removeAttribute('hidden'); form.closest('[data-profile-card]')?.querySelector('[data-edit-card]')?.removeAttribute('hidden');
      const toast = document.getElementById('profile-toast'); if (toast) { toast.hidden = false; setTimeout(() => { toast.hidden = true; }, 2200); }
      setText(document.getElementById('profile-summary-name'), localProfile.personal?.name || document.getElementById('user-name')?.textContent || 'Requester');
    });
  });
  document.querySelectorAll('.switch-control input').forEach((input, index) => {
    const key = `preference-${index}`; let saved = null; try { saved = localStorage.getItem(`bloodlink.requester.${key}`); } catch { /* optional storage */ }
    if (saved !== null) input.checked = saved === 'true';
    input.addEventListener('change', () => { try { localStorage.setItem(`bloodlink.requester.${key}`, String(input.checked)); } catch { /* optional storage */ } });
  });
  async function submitPasswordChange(form, status) {
    const values = Object.fromEntries(new FormData(form).entries());
    if (!values.currentPassword || values.newPassword.length < 8 || values.newPassword !== values.confirmPassword) {
      setText(status, !values.currentPassword ? 'Enter your current password.' : values.newPassword.length < 8 ? 'Use at least 8 characters for the new password.' : 'The new passwords do not match.');
      status?.classList.add('is-error');
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    setText(status, 'Updating password…');
    status?.classList.remove('is-error');
    try {
      const response = await fetch('/api/password', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const result = await response.json();
      if (response.status === 401) { location.assign('/pages/log%20in%20.html'); return; }
      if (!response.ok) throw new Error(result.error || 'Could not update your password.');
      form.reset();
      setText(status, 'Password updated successfully.');
      status?.classList.remove('is-error');
    } catch (error) {
      setText(status, error.message || 'Could not update your password.');
      status?.classList.add('is-error');
    } finally {
      if (submit) submit.disabled = false;
    }
  }
  const passwordForm = document.getElementById('password-form');
  passwordForm?.addEventListener('submit', (event) => { event.preventDefault(); submitPasswordChange(passwordForm, document.getElementById('password-form-status')); });
  const photoInput = document.getElementById('photo-file-input');
  const photoModal = document.getElementById('photo-modal');
  const openPhoto = () => { if (photoModal) photoModal.hidden = false; photoInput?.click(); };
  document.getElementById('camera-photo-button')?.addEventListener('click', openPhoto);
  document.getElementById('change-photo-button')?.addEventListener('click', openPhoto);
  document.getElementById('photo-drop-area')?.addEventListener('click', () => photoInput?.click());
  photoInput?.addEventListener('change', () => {
    const file = photoInput.files?.[0]; if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) { window.alert('Choose a JPG, PNG, or WebP image under 2 MB.'); photoInput.value = ''; return; }
    const reader = new FileReader(); reader.onload = () => { const preview = document.getElementById('crop-preview'); if (preview) preview.src = reader.result; };
    reader.readAsDataURL(file);
  });
  document.getElementById('save-photo-button')?.addEventListener('click', () => {
    const src = document.getElementById('crop-preview')?.src; if (src && photoInput?.files?.length) {
      localProfile.photo = src; saveLocalProfile(localProfile); const image = document.getElementById('profile-photo'); if (image) image.src = src;
    }
    if (photoModal) photoModal.hidden = true;
  });
  document.getElementById('remove-photo-button')?.addEventListener('click', () => {
    delete localProfile.photo; saveLocalProfile(localProfile);
    const image = document.getElementById('profile-photo'); if (image) image.removeAttribute('src');
  });
  const storedPhoto = localProfile.photo;
  if (storedPhoto) { const image = document.getElementById('profile-photo'); const preview = document.getElementById('crop-preview'); if (image) image.src = storedPhoto; if (preview) preview.src = storedPhoto; }
  document.getElementById('cancel-photo-button')?.addEventListener('click', () => { if (photoModal) photoModal.hidden = true; });
  const profilePasswordForm = document.getElementById('password-change-form');
  profilePasswordForm?.addEventListener('submit', (event) => { event.preventDefault(); submitPasswordChange(profilePasswordForm, document.getElementById('password-modal-status')); });
  document.getElementById('change-password-button')?.addEventListener('click', () => { const modal = document.getElementById('password-modal'); if (modal) modal.hidden = false; });
  document.getElementById('cancel-password-button')?.addEventListener('click', () => { const modal = document.getElementById('password-modal'); if (modal) modal.hidden = true; });
  document.getElementById('mark-read-button')?.addEventListener('click', () => setText(document.querySelector('.notifications-heading p'), 'Notifications are not available from the current service.'));
  document.querySelectorAll('a').forEach((link) => {
    if (link.textContent.trim().toLowerCase() === 'logout') link.addEventListener('click', async (event) => { event.preventDefault(); await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }); location.assign('/'); });
    if (link.getAttribute('href') !== '#') return;
    const label = link.textContent.trim().toLowerCase();
    if (label === 'settings') link.href = 'settings.html';
    else if (label.includes('create request')) link.href = 'create-request.html';
    else if (label.includes('notification') || link.closest('.notification-list')) link.href = 'notifications.html';
    else if (label.includes('donor') || label.includes('matches')) link.href = 'findblood-donors.html';
    else if (label.includes('request') || label.includes('history') || link.closest('.request-item')) link.href = 'my-requests.html';
    else if (label.includes('completed')) link.href = 'my-requests.html';
    else if (label.includes('view all')) {
      const panelTitle = link.closest('.dashboard-panel')?.querySelector('h2')?.textContent.toLowerCase() || '';
      link.href = panelTitle.includes('notification') ? 'notifications.html' : 'my-requests.html';
    }
    else if (label === 'track' || label === 'view') link.href = 'my-requests.html';
    else link.removeAttribute('href');
  });

  const hospitalMapForm = document.getElementById('hospital-map-search');
  if (hospitalMapForm) {
    const areaInput = document.getElementById('hospital-map-area');
    const mapFrame = document.getElementById('hospital-live-map');
    const mapLink = document.getElementById('hospital-open-map');
    const profile = readLocalProfile();
    const savedArea = [profile.district, profile.province || profile.blood?.city].filter(Boolean).join(', ');
    if (savedArea) areaInput.value = savedArea;
    const updateHospitalMap = (event) => {
      event?.preventDefault();
      const area = areaInput.value.trim();
      const query = area ? `hospitals and blood banks near ${area}, Cambodia` : 'hospitals and blood banks in Cambodia';
      mapFrame.src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
      mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    };
    hospitalMapForm.addEventListener('submit', updateHospitalMap);
    updateHospitalMap();
  }

  const requestForm = document.getElementById('blood-request-form');
  if (requestForm) {
    const submit = requestForm.querySelector('[type="submit"]');
    let notice = document.getElementById('request-submit-status');
    if (!notice) { notice = document.createElement('p'); notice.className = 'request-form-notice'; notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite'); requestForm.append(notice); }
    const hospitalInput = requestForm.elements.namedItem('hospital');
    const patientInput = requestForm.elements.namedItem('patient');
    const phoneInput = requestForm.elements.namedItem('phone');
    const requesterProfile = readLocalProfile();
    if (patientInput) patientInput.value = requesterProfile.personal?.name || requesterProfile.name || '';
    if (phoneInput) phoneInput.value = requesterProfile.contact?.phone || requesterProfile.phone || '';
    const queryHospital = new URLSearchParams(location.search).get('hospital');
    if (queryHospital && hospitalInput) hospitalInput.value = queryHospital;
    const date = requestForm.elements.namedItem('requiredDate');
    if (date) date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    requestForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!requestForm.reportValidity()) return;
      submit.disabled = true; notice.textContent = 'Sending your request…'; notice.dataset.error = 'false';
      const data = Object.fromEntries(new FormData(requestForm).entries()); data.units = Number(data.units);
      try {
        const response = await fetch('/api/requests', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const result = await response.json();
        if (response.status === 401) { location.href = '/pages/log%20in%20.html'; return; }
        if (!response.ok) throw new Error(result.error || 'Could not submit the request.');
        notice.innerHTML = 'Request submitted. <a href="my-requests.html">View your blood requests</a>.'; requestForm.reset();
        if (date) date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      } catch (error) { notice.textContent = error.message; notice.dataset.error = 'true'; }
      finally { submit.disabled = false; }
    });
  }
  icons();
})();
(function () {
  "use strict";

  function getElement(id) {
    return document.getElementById(id);
  }

  function renderBadges() {
    var profileName = "Sokha Rith";
    var profilePhoto = "../images/sokha-avatar.svg";
    try {
      var savedProfile = JSON.parse(localStorage.getItem("bloodlink.requester-profile") || "{}");
      var registrationProfile = JSON.parse(localStorage.getItem("bloodlink.demo-profile.requester") || "{}");
      savedProfile.name = savedProfile.personal && savedProfile.personal.name || savedProfile.name || registrationProfile.name;
      savedProfile.photo = savedProfile.photo || registrationProfile.photo;

      function openLogoutModal() {
        var existing = getElement("logout-confirm-modal");
        if (!existing) {
          existing = document.createElement("div");
          existing.id = "logout-confirm-modal";
          existing.className = "logout-confirm-backdrop";
          existing.setAttribute("role", "dialog");
          existing.setAttribute("aria-modal", "true");
          existing.setAttribute("aria-labelledby", "logout-confirm-title");
          existing.innerHTML =
            '<section class="logout-confirm-modal">' +
            '<h2 id="logout-confirm-title">Log out of BloodLink?</h2>' +
            '<div class="logout-confirm-actions">' +
            '<button class="logout-stay-button" id="logout-stay-button" type="button">Stay</button>' +
            '<button class="logout-confirm-button" id="logout-confirm-button" type="button">Log out</button>' +
            '</div></section>';
          document.body.appendChild(existing);
        }

        var stayButton = getElement("logout-stay-button");
        var confirmButton = getElement("logout-confirm-button");
        existing.hidden = false;
        document.body.classList.add("modal-open");
        stayButton.focus();

        function closeModal() {
          existing.hidden = true;
          document.body.classList.remove("modal-open");
          var trigger = getElement("profile-trigger");
          if (trigger) trigger.focus();
        }

        stayButton.onclick = closeModal;
        existing.onclick = function (event) {
          if (event.target === existing) closeModal();
        };
        confirmButton.onclick = function () {
          var keepRememberedProfile = localStorage.getItem("rememberMe") === "true";
          var savedProfile = null;
          try { savedProfile = JSON.parse(localStorage.getItem("profile")); } catch (error) {}

          localStorage.removeItem("user");
          localStorage.removeItem("token");
          if (!keepRememberedProfile) {
            localStorage.removeItem("profile");
            localStorage.removeItem("bloodlinkProfile");
          } else if (savedProfile) {
            localStorage.setItem("profile", JSON.stringify({
              name: savedProfile.name,
              photo: savedProfile.photo
            }));
          }
          window.location.href = "login.html";
        };

        existing.onkeydown = function (event) {
          if (event.key === "Escape") {
            event.preventDefault();
            closeModal();
          }
        };
      }
      if (savedProfile && savedProfile.name) profileName = savedProfile.name;
      if (savedProfile && savedProfile.photo) profilePhoto = savedProfile.photo;
    } catch (error) {}
    var name = getElement("user-name");
    if (name) name.textContent = profileName;
    document.querySelectorAll(".profile-trigger .user-avatar img").forEach(function (image) {
      if (profilePhoto) image.src = profilePhoto;
    });
    getElement("sidebar-message-badge").textContent = "3";
    getElement("sidebar-notification-badge").textContent = "5";
    getElement("topbar-notification-badge").textContent = "5";
  }

  function initSidebar() {
    var toggle = getElement("menu-toggle");
    var overlay = getElement("sidebar-overlay");
    var sidebar = getElement("dashboard-sidebar");

    function setOpen(open) {
      var isDesktop = window.matchMedia("(min-width: 1024px)").matches;
      if (isDesktop) {
        document.body.classList.toggle("sidebar-collapsed", !open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Hide navigation menu" : "Show navigation menu");
        overlay.hidden = true;
      } else {
        document.body.classList.toggle("sidebar-open", open);
        sidebar.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
        overlay.hidden = !open;
      }
    }

    function syncToViewport() {
      var isDesktop = window.matchMedia("(min-width: 1024px)").matches;
      document.body.classList.remove("sidebar-open", "sidebar-collapsed");
      sidebar.classList.remove("is-open");
      overlay.hidden = true;
      toggle.setAttribute("aria-expanded", String(isDesktop));
      toggle.setAttribute("aria-label", isDesktop ? "Hide navigation menu" : "Open navigation menu");
    }

    syncToViewport();
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    overlay.addEventListener("click", function () {
      setOpen(false);
      toggle.focus();
    });
    sidebar.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (!window.matchMedia("(min-width: 1024px)").matches) setOpen(false);
      });
    });
    window.addEventListener("resize", syncToViewport);
  }

  function initProfileMenu() {
    var wrapper = document.querySelector(".profile-menu-wrap");
    var button = getElement("profile-trigger");
    var menu = getElement("profile-menu");

    function setOpen(open) {
      menu.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-controls", "profile-menu");
      button.setAttribute("aria-label", open ? "Close profile menu" : "Open profile menu");
      wrapper.classList.toggle("is-open", open);
    }

    if (!wrapper || !button || !menu) return function () {};

    menu.setAttribute("role", "menu");
    var items = Array.prototype.slice.call(menu.querySelectorAll("a"));
    items.forEach(function (item) {
      item.setAttribute("role", "menuitem");
      var href = item.getAttribute("href");
      if (href === "#" && item.textContent.indexOf("Settings") !== -1) item.setAttribute("href", "settings.html");
    });

    var currentPage = window.location.pathname.split("/").pop();
    items.forEach(function (item) {
      if (item.getAttribute("href") === currentPage) item.classList.add("is-current");
    });

    var notificationButton = document.querySelector(".topbar-notifications");
    button.addEventListener("click", function () {
      if (menu.hidden && notificationButton) {
        notificationButton.setAttribute("aria-expanded", "false");
        document.querySelectorAll("[class*='notification-dropdown'], [id*='notification-menu']").forEach(function (dropdown) {
          dropdown.hidden = true;
        });
      }
      setOpen(menu.hidden);
    });
    document.addEventListener("click", function (event) {
      if (!wrapper.contains(event.target)) setOpen(false);
    });
    menu.addEventListener("keydown", function (event) {
      var focusable = Array.prototype.slice.call(menu.querySelectorAll('[role="menuitem"]'));
      var index = focusable.indexOf(document.activeElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        var direction = event.key === "ArrowDown" ? 1 : -1;
        var next = index < 0 ? 0 : (index + direction + focusable.length) % focusable.length;
        focusable[next].focus();
      } else if (event.key === "Tab") {
        setOpen(false);
        button.focus();
      }
    });
    button.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setOpen(true);
        var focusable = menu.querySelectorAll('[role="menuitem"]');
        if (focusable.length) focusable[event.key === "ArrowDown" ? 0 : focusable.length - 1].focus();
      }
    });

    return setOpen;
  }

  function initSearch() {
    var topbar = document.querySelector(".dashboard-topbar");
    var toggle = getElement("search-toggle");
    var input = getElement("dashboard-search-input");

    toggle.addEventListener("click", function () {
      var open = !topbar.classList.contains("search-open");
      topbar.classList.toggle("search-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close search" : "Open search");
      if (open) input.focus();
    });
    getElement("dashboard-search").addEventListener("submit", function (event) {
      event.preventDefault();
    });
  }

  function initProfileForm() {
    var cards = document.querySelectorAll("[data-profile-card]");
    var toast = getElement("profile-toast");
    if (!cards.length) return;

    var storageKey = "profile";
    var defaults = {
      name: "Sokha Rith",
      email: "sokha.rith@example.com",
      phone: "+855 12 345 678",
      dateOfBirth: "1998-03-14",
      gender: "Female",
      address: "Tuol Kouk, Phnom Penh",
      bloodType: "A+",
      city: "Phnom Penh",
      hospitalPreference: "Calmette Hospital",
      photo: "../images/sokha-avatar.svg",
      memberSince: "Jan 2024",
      lastUpdated: "Just now"
    };

    function readProfile() {
      try {
        var saved = JSON.parse(localStorage.getItem(storageKey));
        if (!saved) saved = JSON.parse(localStorage.getItem("bloodlinkProfile"));
        return Object.assign({}, defaults, saved && typeof saved === "object" ? saved : {});
      } catch (error) {
        return Object.assign({}, defaults);
      }
    }

    var profile = readProfile();

    function formatDate(value) {
      if (!value) return "Not set";
      var date = new Date(value + "T00:00:00");
      if (isNaN(date.getTime())) return value;
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    function showToast() {
      if (!toast) return;
      toast.hidden = false;
      window.clearTimeout(showToast.timer);
      showToast.timer = window.setTimeout(function () { toast.hidden = true; }, 3000);
    }

    function updateCompleteness() {
      var keys = ["name", "email", "phone", "bloodType", "city", "photo", "dateOfBirth", "address"];
      var filled = keys.filter(function (key) { return Boolean(profile[key]); }).length;
      var percent = Math.round((filled / keys.length) * 100);
      var bar = getElement("profile-completeness-bar");
      var value = getElement("profile-completeness-value");
      var hint = getElement("profile-completeness-hint");
      var progress = document.querySelector(".profile-progress");
      if (bar) bar.style.width = percent + "%";
      if (value) value.textContent = percent + "%";
      if (progress) progress.setAttribute("aria-valuenow", String(percent));
      if (hint) {
        var missing = keys.filter(function (key) { return !profile[key]; });
        if (!missing.length) hint.textContent = "Your profile is complete";
        else if (missing[0] === "address") hint.textContent = "Add your address to reach 100%";
        else if (missing[0] === "dateOfBirth") hint.textContent = "Add your date of birth";
        else hint.textContent = "Add " + missing[0] + " to complete your profile";
      }
    }

    function updateProfileUI() {
      var summaryName = getElement("profile-summary-name");
      var summaryLocation = getElement("profile-summary-location");
      var summaryBlood = getElement("profile-summary-blood");
      var topBarName = getElement("user-name");
      var profilePhoto = getElement("profile-photo");
      if (summaryName) summaryName.textContent = profile.name;
      if (summaryLocation) summaryLocation.textContent = "Requester • " + profile.city;
      if (summaryBlood) summaryBlood.textContent = "Blood type " + profile.bloodType;
      if (topBarName) topBarName.textContent = profile.name;
      var requestStats = { total: 8, active: 2, fulfilled: 6 };
      try {
        var savedRequests = JSON.parse(localStorage.getItem("bloodRequests"));
        if (savedRequests && typeof savedRequests === "object") {
          requestStats.total = Number(savedRequests.total) || requestStats.total;
          requestStats.active = Number(savedRequests.active) || requestStats.active;
          requestStats.fulfilled = Number(savedRequests.fulfilled) || requestStats.fulfilled;
        }
      } catch (error) {}
      var totalRequests = getElement("profile-total-requests");
      var activeRequests = getElement("profile-active-requests");
      var fulfilledRequests = getElement("profile-fulfilled-requests");
      if (totalRequests) totalRequests.textContent = String(requestStats.total);
      if (activeRequests) activeRequests.textContent = String(requestStats.active);
      if (fulfilledRequests) fulfilledRequests.textContent = String(requestStats.fulfilled);
      if (profilePhoto) profilePhoto.src = profile.photo || "../images/sokha-avatar.svg";
      document.querySelectorAll(".profile-trigger .user-avatar img").forEach(function (image) {
        image.src = profile.photo || "../images/sokha-avatar.svg";
      });
      var memberSince = getElement("profile-member-since");
      var lastUpdated = getElement("profile-last-updated");
      if (memberSince) memberSince.textContent = profile.memberSince;
      if (lastUpdated) lastUpdated.textContent = profile.lastUpdated;
      document.querySelectorAll("[data-view-field]").forEach(function (element) {
        var key = element.getAttribute("data-view-field");
        if (key === "dateOfBirth") element.textContent = formatDate(profile.dateOfBirth);
        else element.textContent = profile[key] || "Not set";
      });
      updateCompleteness();
    }

    cards.forEach(function (card) {
      var form = card.querySelector("[data-edit-form]");
      var editButton = card.querySelector("[data-edit-card]");
      var cancelButton = card.querySelector("[data-cancel-card]");
      if (!form) return;

      if (editButton) {
        editButton.addEventListener("click", function () {
          cards.forEach(function (other) {
            if (other !== card) other.classList.remove("is-editing");
          });
          Object.keys(profile).forEach(function (key) {
            var field = form.elements[key];
            if (field) field.value = profile[key] || "";
          });
          card.classList.add("is-editing");
          var firstInput = form.querySelector("input, select");
          if (firstInput) firstInput.focus();
        });
      }

      form.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          form.requestSubmit();
        }
      });

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        form.querySelectorAll(".profile-field-error").forEach(function (error) { error.textContent = ""; });
        var valid = true;
        var name = form.elements.name;
        var email = form.elements.email;
        var phone = form.elements.phone;
        var address = form.elements.address;
        if (name && !name.value.trim()) {
          var nameError = form.querySelector('[data-error-for="name"]');
          if (nameError) nameError.textContent = "Name is required.";
          valid = false;
        }
        if (email) {
          var emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
          if (!emailValid) {
            var emailError = form.querySelector('[data-error-for="email"]');
            if (emailError) emailError.textContent = "Enter a valid email.";
            valid = false;
          }
        }
        if (phone) {
          var phoneValue = phone.value.trim();
          var phoneDigits = phoneValue.replace(/\D/g, "");
          if (!/^\+?[0-9\s()-]+$/.test(phoneValue) || phoneDigits.length < 8 || phoneDigits.length > 15) {
            var phoneError = form.querySelector('[data-error-for="phone"]');
            if (phoneError) phoneError.textContent = "Phone must contain 8-15 digits and may use +.";
            valid = false;
          }
        }
        if (address && address.value.length > 150) {
          var addressError = form.querySelector('[data-error-for="address"]');
          if (addressError) addressError.textContent = "Address must be 150 characters or fewer.";
          valid = false;
        }
        if (!valid) return;

        Object.keys(profile).forEach(function (key) {
          var field = form.elements[key];
          if (field) profile[key] = field.value.trim();
        });
        profile.lastUpdated = "Just now";
        // Real backend: PUT /users/me — await fetch('/users/me', { method: 'PUT', body: JSON.stringify(profile) })
        localStorage.setItem(storageKey, JSON.stringify(profile));
        card.classList.remove("is-editing");
        updateProfileUI();
        showToast();
      });

      if (cancelButton) {
        cancelButton.addEventListener("click", function () {
          form.querySelectorAll(".profile-field-error").forEach(function (error) { error.textContent = ""; });
          Object.keys(profile).forEach(function (key) {
            var field = form.elements[key];
            if (field) field.value = profile[key] || "";
          });
          card.classList.remove("is-editing");
          if (editButton) editButton.focus();
        });
      }
    });

    updateProfileUI();
  }

  function initBloodRequestForm() {
    var form = getElement("blood-request-form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
    });
  }

  function initMyRequestFilters() {
    var pills = document.querySelectorAll(".request-filter-pill");
    var cards = document.querySelectorAll(".my-request-card");
    if (!pills.length) return;
    pills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        pills.forEach(function (item) { item.classList.remove("is-active"); });
        pill.classList.add("is-active");
        var filter = pill.getAttribute("data-filter");
        cards.forEach(function (card) {
          card.hidden = filter !== "all" && card.getAttribute("data-status") !== filter;
        });
      });
    });
  }

  function initChatComposer() {
    var form = getElement("chat-composer");
    var input = getElement("chat-message-input");
    var thread = getElement("chat-thread");
    if (!form || !input || !thread) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var message = input.value.trim();
      if (!message) return;
      var bubble = document.createElement("div");
      bubble.className = "chat-bubble chat-bubble-outgoing";
      bubble.textContent = message;
      thread.appendChild(bubble);
      input.value = "";
      thread.scrollTop = thread.scrollHeight;
    });
  }

  function initMarkNotificationsRead() {
    var button = getElement("mark-read-button");
    if (!button) return;
    button.addEventListener("click", function () {
      document.querySelectorAll(".notifications-unread").forEach(function (dot) {
        dot.remove();
      });
      var badge = getElement("sidebar-notification-badge");
      var topBadge = getElement("topbar-notification-badge");
      if (badge) badge.textContent = "0";
      if (topBadge) topBadge.hidden = true;
    });
  }

  function initPasswordForm() {
    var form = getElement("password-form");
    var status = getElement("password-form-status");
    if (!form || !status) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var currentPassword = form.elements.currentPassword.value;
      var newPassword = form.elements.newPassword.value;
      var confirmPassword = form.elements.confirmPassword.value;
      if (!currentPassword || !newPassword || !confirmPassword) {
        status.textContent = "Complete all password fields.";
        status.className = "settings-password-status";
        return;
      }
      if (newPassword !== confirmPassword) {
        status.textContent = "Passwords do not match.";
        status.className = "settings-password-status";
        return;
      }
      status.textContent = "Password updated.";
      status.className = "settings-password-status success";
      form.reset();
    });
  }

  function initProfilePasswordModal() {
    var modal = getElement("password-modal");
    var openButton = getElement("change-password-button");
    var cancelButton = getElement("cancel-password-button");
    var form = getElement("password-change-form");
    if (!modal || !openButton || !form) return;

    function setOpen(open) {
      modal.hidden = !open;
      document.body.classList.toggle("modal-open", open);
      if (open) {
        var firstInput = form.querySelector("input");
        if (firstInput) firstInput.focus();
      }
    }

    openButton.addEventListener("click", function () { setOpen(true); });
    if (cancelButton) cancelButton.addEventListener("click", function () { setOpen(false); });
    modal.addEventListener("click", function (event) {
      if (event.target === modal) setOpen(false);
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var currentPassword = form.elements.currentPassword.value;
      var newPassword = form.elements.newPassword.value;
      var confirmPassword = form.elements.confirmPassword.value;
      var newError = form.querySelector('[data-password-error="new"]');
      var confirmError = form.querySelector('[data-password-error="confirm"]');
      if (newError) newError.textContent = "";
      if (confirmError) confirmError.textContent = "";
      var valid = true;
      if (!currentPassword) valid = false;
      if (newPassword.length < 8) {
        if (newError) newError.textContent = "New password must be at least 8 characters.";
        valid = false;
      }
      if (newPassword !== confirmPassword) {
        if (confirmError) confirmError.textContent = "Passwords do not match.";
        valid = false;
      }
      if (!valid) return;
      form.reset();
      setOpen(false);
    });
  }

  function initPhotoModal() {
    var modal = getElement("photo-modal");
    var openButton = getElement("change-photo-button");
    var cancelButton = getElement("cancel-photo-button");
    var saveButton = getElement("save-photo-button");
    var fileInput = getElement("photo-file-input");
    var dropArea = getElement("photo-drop-area");
    var cropPreview = getElement("crop-preview");
    var removeButton = getElement("remove-photo-button");
    var cameraButton = getElement("camera-photo-button");
    var profilePhoto = getElement("profile-photo");
    var removeConfirmModal = getElement("remove-photo-modal");
    var cancelRemoveButton = getElement("cancel-remove-photo-button");
    var confirmRemoveButton = getElement("confirm-remove-photo-button");

    if (!modal) return;

    function getSavedProfile() {
      try { return JSON.parse(localStorage.getItem("profile")) || {}; }
      catch (error) { return {}; }
    }

    function hasUploadedPhoto() {
      var savedProfile = getSavedProfile();
      return Boolean(savedProfile.photo && savedProfile.photo !== "../images/sokha-avatar.svg");
    }

    function syncRemoveButton() {
      var removable = hasUploadedPhoto();
      if (removeButton) {
        removeButton.hidden = !removable;
        removeButton.disabled = !removable;
      }
    }

    function showPhotoToast(message) {
      var toast = getElement("profile-toast");
      if (!toast) return;
      var text = toast.querySelector("span");
      if (text) text.textContent = message;
      toast.hidden = false;
      window.clearTimeout(showPhotoToast.timer);
      showPhotoToast.timer = window.setTimeout(function () { toast.hidden = true; }, 3000);
    }

    function setRemoveConfirmOpen(open) {
      if (!removeConfirmModal) return;
      removeConfirmModal.hidden = !open;
      if (open) {
        document.body.classList.add("modal-open");
        confirmRemoveButton.focus();
      } else {
        document.body.classList.remove("modal-open");
        if (removeButton) removeButton.focus();
      }
    }

    function setModalOpen(open) {
      modal.hidden = !open;
      document.body.classList.toggle("modal-open", open);
      if (open) cancelButton.focus();
    }

    function previewFile(file) {
      if (!file || !file.type.match(/^image\/(jpeg|png|webp)$/)) return;
      if (file.size > 2 * 1024 * 1024) return;
      var reader = new FileReader();
      reader.onload = function () {
        cropPreview.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    if (openButton) openButton.addEventListener("click", function () { setModalOpen(true); });
    if (cameraButton) cameraButton.addEventListener("click", function () { setModalOpen(true); });
    if (cancelButton) cancelButton.addEventListener("click", function () { setModalOpen(false); });
    if (saveButton) saveButton.addEventListener("click", function () {
      if (profilePhoto) profilePhoto.src = cropPreview.src;
      try {
        var savedProfile = JSON.parse(localStorage.getItem("profile")) || {};
        savedProfile.photo = cropPreview.src;
        savedProfile.lastUpdated = "Just now";
        localStorage.setItem("profile", JSON.stringify(savedProfile));
      } catch (error) {}
      document.querySelectorAll(".profile-trigger .user-avatar img").forEach(function (image) { image.src = cropPreview.src; });
      syncRemoveButton();
      setModalOpen(false);
    });
    if (modal) modal.addEventListener("click", function (event) {
      if (event.target === modal) setModalOpen(false);
    });
    if (dropArea && fileInput) {
      dropArea.addEventListener("click", function () { fileInput.click(); });
      dropArea.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fileInput.click();
        }
      });
      dropArea.addEventListener("dragover", function (event) {
        event.preventDefault();
        dropArea.classList.add("is-dragging");
      });
      dropArea.addEventListener("dragleave", function () { dropArea.classList.remove("is-dragging"); });
      dropArea.addEventListener("drop", function (event) {
        event.preventDefault();
        dropArea.classList.remove("is-dragging");
        previewFile(event.dataTransfer.files[0]);
      });
      fileInput.addEventListener("change", function () { previewFile(fileInput.files[0]); });
    }
    if (removeButton) removeButton.addEventListener("click", function () {
      if (!removeButton.disabled) setRemoveConfirmOpen(true);
    });
    if (cancelRemoveButton) cancelRemoveButton.addEventListener("click", function () { setRemoveConfirmOpen(false); });
    if (removeConfirmModal) removeConfirmModal.addEventListener("click", function (event) {
      if (event.target === removeConfirmModal) setRemoveConfirmOpen(false);
    });
    if (confirmRemoveButton) confirmRemoveButton.addEventListener("click", function () {
      var defaultPhoto = "../images/sokha-avatar.svg";
      if (cropPreview) cropPreview.src = defaultPhoto;
      if (profilePhoto) profilePhoto.src = defaultPhoto;
      try {
        var savedProfile = JSON.parse(localStorage.getItem("profile")) || {};
        delete savedProfile.photo;
        savedProfile.lastUpdated = "Just now";
        localStorage.setItem("profile", JSON.stringify(savedProfile));
      } catch (error) {}
      document.querySelectorAll(".profile-trigger .user-avatar img").forEach(function (image) {
        image.src = defaultPhoto;
      });
      syncRemoveButton();
      setRemoveConfirmOpen(false);
      showPhotoToast("Photo removed");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && removeConfirmModal && !removeConfirmModal.hidden) {
        event.preventDefault();
        setRemoveConfirmOpen(false);
      }
    });

    syncRemoveButton();
    setModalOpen(false);
  }

  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
  renderBadges();
  var closeProfileMenu = initProfileMenu();
  initSidebar();
  initSearch();
  initBloodRequestForm();
  initChatComposer();

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeProfileMenu(false);
      var passwordModal = getElement("password-modal");
      var photoModal = getElement("photo-modal");
      if (passwordModal) passwordModal.hidden = true;
      if (photoModal) photoModal.hidden = true;
      document.body.classList.remove("modal-open");
      if (document.body.classList.contains("sidebar-open")) getElement("menu-toggle").click();
    }
  });
})();
