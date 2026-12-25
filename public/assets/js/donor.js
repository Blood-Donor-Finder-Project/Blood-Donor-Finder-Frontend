(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const form = $('profileForm');
  if (!form) return;
  const demoKey = 'bloodlink.demo-profile.donor';
  const byId = (id) => $(id);
  const text = (id, value) => { const el = byId(id); if (el) el.textContent = value; };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const readDemo = () => { try { return JSON.parse(localStorage.getItem(demoKey) || '{}'); } catch { return {}; } };
  const setNotice = (id, value, error = false) => { const node = byId(id); if (node) { node.textContent = value; node.style.color = error ? '#a9162d' : ''; } };
  const profileFields = ['profileName','profilePhone','profileDob','profileGender','profileAddress'];
  let profile = {};

  function populateAreas(province = '', district = '') {
    const select = $('profileArea');
    const savedValue = province && district ? `${province}::${district}` : '';
    select.replaceChildren(new Option('Choose your province and district', ''));
    Object.entries(window.BLOODLINK_DISTRICTS || {}).forEach(([place, values]) => {
      const group = document.createElement('optgroup'); group.label = place;
      values.split('|').forEach((name) => {
        const option = new Option(`${name} — ${place}`, `${place}::${name}`);
        group.append(option);
      });
      select.append(group);
    });
    // Retain an existing saved value if the district name differs from the current directory.
    if (savedValue && ![...select.options].some((option) => option.value === savedValue)) {
      select.add(new Option(`${district} — ${province} (saved)`, savedValue));
    }
    select.value = savedValue;
  }
  function selectedArea() {
    const [province = '', district = ''] = $('profileArea').value.split('::');
    return { province, district };
  }

  function updateAvailability() {
    const on = $('available').checked;
    text('availabilitySummary', on ? 'Available' : 'Unavailable');
    text('availabilityTitle', on ? 'You are marked available' : "You're currently unavailable");
    text('availabilityHint', on ? 'Matching requests may contact you. Confirm eligibility before donating.' : 'Turn on availability when you are ready to hear from requesters.');
    const badge = $('availabilityBadge');
    if (badge) { badge.innerHTML = `<i data-lucide="${on ? 'circle-check' : 'circle'}"></i>${on ? 'Available' : 'Unavailable'}`; window.lucide?.createIcons?.(); }
  }
  function updateSummary() {
    text('bloodGroupSummary', $('bloodType').value || '--');
    updateAvailability();
    const chosen = selectedArea();
    const area = [chosen.district, chosen.province, $('location').value].filter(Boolean).join(', ');
    text('locationSummary', area || 'Not set');
  }
  function renderProfile(data) {
    profile = { ...readDemo(), ...data };
    $('profileName').value = data.name || profile.name || '';
    $('profileEmail').value = data.email || profile.email || '';
    $('profilePhone').value = data.phone || profile.phone || '';
    $('bloodType').value = data.bloodGroup || profile.bloodGroup || '';
    $('location').value = data.location || profile.location || '';
    $('available').checked = data.available === true || (data.available === undefined && profile.availability === 'available');
    $('shareLocation').checked = data.shareLocation === true;
    for (const id of ['profileDob','profileGender','profileAddress']) if (profile[id]) $(id).value = profile[id];
    populateAreas(profile.profileProvince || '', profile.profileDistrict || '');
    text('welcomeName', (data.name || profile.name || 'Donor').split(/\s+/)[0]);
    text('headerName', data.name || profile.name || 'Donor');
    const initial = (data.name || profile.name || 'D').trim().charAt(0).toUpperCase();
    text('headerAvatar', initial); text('photoPreview', initial);
    if (profile.photo) $('photoPreview').innerHTML = `<img src="${esc(profile.photo)}" alt="Profile photo">`;
    updateSummary();
  }
  async function loadProfile() {
    try {
      const response = await fetch('/api/profile', { credentials: 'same-origin' });
      if (response.status === 401) { location.href = '/pages/log%20in%20.html'; return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load donor profile.');
      renderProfile(data);
    } catch (error) {
      renderProfile(readDemo());
      setNotice('profileMessage', `Demo profile shown. ${error.message}`, true);
    }
  }
  function renderRequests(requests) {
    const list = $('incomingRequests');
    const empty = $('incomingEmpty');
    if (!Array.isArray(requests) || requests.length === 0) {
      list.innerHTML = ''; empty.hidden = false; text('requestCount', '0'); text('requestBadge', '0'); return;
    }
    empty.hidden = true; text('requestCount', String(requests.length)); text('requestBadge', String(requests.length));
    list.innerHTML = requests.map((r, i) => {
      const tel = String(r.phone || '').replace(/[^+\d]/g, '');
      const urgent = /urgent|emergency/i.test(r.priority || '');
      return `<article class="request"><div class="request-top"><div><h3 class="request-name">${esc(r.patient || r.requesterName || 'Blood request')}</h3><p class="request-meta">${esc(r.hospital || 'Hospital not provided')} · ${esc(r.location || '')}<br>Needed by ${esc(r.requiredDate || 'Date not provided')} · ${esc(r.units || '—')} unit(s)</p></div><span class="blood">${esc(r.blood || r.bloodGroup || '—')}</span></div><p class="request-meta">${urgent ? 'Urgent' : esc(r.priority || 'Standard')} · ${esc(r.status || 'Open')}</p><div class="request-actions"><button class="action" type="button" data-details="${i}">View details</button>${tel ? `<a class="action action-primary" href="tel:${esc(tel)}"><i data-lucide="phone"></i>Contact requester</a>` : ''}<button class="action" type="button" disabled title="Request responses are not supported by the current service">Accept</button><button class="action" type="button" disabled title="Request responses are not supported by the current service">Reject</button></div><p class="helper" id="requestDetail${i}" hidden>${esc(r.details || r.notes || 'Contact the requester to confirm details. The current service cannot record accept or reject responses.')}</p></article>`;
    }).join('');
    list.querySelectorAll('[data-details]').forEach((button) => button.addEventListener('click', () => {
      const detail = $(`requestDetail${button.dataset.details}`); detail.hidden = !detail.hidden; button.textContent = detail.hidden ? 'View details' : 'Hide details';
    }));
    window.lucide?.createIcons?.();
  }
  async function loadRequests() {
    try {
      const response = await fetch('/api/requests', { credentials: 'same-origin' });
      if (response.status === 401) { location.href = '/pages/log%20in%20.html'; return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load requests.');
      renderRequests(data.requests || []); text('requestStatus', 'Up to date');
    } catch (error) { $('incomingEmpty').hidden = true; text('requestStatus', 'Unavailable'); setNotice('incomingMessage', error.message, true); }
  }
  async function saveProfile() {
    const button = $('saveProfile'); button.disabled = true; button.textContent = 'Saving…';
    const local = { ...readDemo() };
    for (const id of profileFields) local[id] = $(id).value.trim();
    const chosen = selectedArea();
    Object.assign(local, { name: $('profileName').value.trim(), phone: $('profilePhone').value.trim(), email: $('profileEmail').value,
      bloodGroup: $('bloodType').value, location: $('location').value.trim(), available: $('available').checked,
      profileProvince: chosen.province, profileDistrict: chosen.district, profileArea: $('profileArea').value,
      shareLocation: $('shareLocation').checked, availability: $('available').checked ? 'available' : 'unavailable' });
    try {
      const response = await fetch('/api/profile', { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bloodGroup: local.bloodGroup, location: local.location, available: local.available, shareLocation: local.shareLocation }) });
      if (response.status === 401) { location.href = '/pages/log%20in%20.html'; return; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save server profile.');
      localStorage.setItem(demoKey, JSON.stringify(local));
      updateSummary(); setNotice('profileMessage', 'Profile updated. Basic account fields are saved to the service; additional fields remain in this browser demo.');
    } catch (error) { setNotice('profileMessage', error.message, true); }
    finally { button.disabled = false; button.textContent = 'Save changes'; }
  }
  form.addEventListener('submit', (event) => { event.preventDefault(); if (form.reportValidity()) saveProfile(); });
  $('available').addEventListener('change', () => {
    updateAvailability();
    if (!$('bloodType').value || $('location').value.trim().length < 2) {
      setNotice('profileMessage', 'Choose your blood group and enter a city or area before saving availability.', true);
      return;
    }
    saveProfile();
  });
  $('shareLocation').addEventListener('change', () => {
    if (!$('bloodType').value || $('location').value.trim().length < 2) {
      setNotice('profileMessage', 'Choose your blood group and enter a city or area before saving this setting.', true);
      return;
    }
    saveProfile();
  });
  $('profileArea').addEventListener('change', updateSummary);
  ['bloodType','location'].forEach((id) => $(id).addEventListener('input', updateSummary));
  $('profilePhoto').addEventListener('change', (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) { setNotice('profileMessage', 'Choose an image under 2 MB.', true); event.target.value = ''; return; }
    const reader = new FileReader(); reader.onload = () => { profile.photo = reader.result; $('photoPreview').innerHTML = `<img src="${esc(reader.result)}" alt="Profile photo">`; try { localStorage.setItem(demoKey, JSON.stringify({ ...readDemo(), photo: reader.result })); } catch { setNotice('profileMessage', 'Image is too large for browser storage.', true); } }; reader.readAsDataURL(file);
  });
  $('searchHospitals').addEventListener('click', () => {
    const chosen = selectedArea();
    const area = $('hospitalArea').value.trim() || [chosen.district, chosen.province, $('location').value].filter(Boolean).join(', ') || 'Cambodia';
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospitals near ${area}, Cambodia`)}`, '_blank', 'noopener,noreferrer');
    setNotice('hospitalMessage', `Searching Google Maps near ${area}.`);
  });
  $('useCurrentLocation').addEventListener('click', () => {
    if (!navigator.geolocation) { setNotice('hospitalMessage', 'Location access is not available in this browser.', true); return; }
    setNotice('hospitalMessage', 'Waiting for your location permission…');
    navigator.geolocation.getCurrentPosition((pos) => {
      if (!window.confirm('Open Google Maps with your current coordinates? Google Maps will receive this location.')) return;
      const q = `${pos.coords.latitude},${pos.coords.longitude}`;
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospitals near ${q}`)}`, '_blank', 'noopener,noreferrer');
      setNotice('hospitalMessage', 'Google Maps opened with the location you approved.');
    }, (error) => setNotice('hospitalMessage', error.code === 1 ? 'Location permission was not granted. You can search by area instead.' : 'Could not read your location. Try searching by area.', true), { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  });
  $('historySearch').addEventListener('input', () => text('historyEmpty', 'Donation history is not available from the current service.'));
  $('historyStatus').addEventListener('change', () => {});
  const sidebar = $('sidebar'), shade = $('drawerShade'), menu = $('openMenu');
  function closeNav() { sidebar.classList.remove('open'); shade.classList.remove('show'); shade.hidden = true; menu.setAttribute('aria-expanded', 'false'); }
  menu.addEventListener('click', () => { const open = !sidebar.classList.contains('open'); sidebar.classList.toggle('open', open); shade.hidden = !open; shade.classList.toggle('show', open); menu.setAttribute('aria-expanded', String(open)); });
  shade.addEventListener('click', closeNav);
  document.querySelectorAll('.side-link[href^="#"]').forEach((link) => link.addEventListener('click', () => {
    document.querySelectorAll('.side-link').forEach((item) => item.classList.remove('active')); link.classList.add('active'); closeNav();
  }));
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date()); text('todayDate', date);
  window.lucide?.createIcons?.();
  loadProfile(); loadRequests();
})();
