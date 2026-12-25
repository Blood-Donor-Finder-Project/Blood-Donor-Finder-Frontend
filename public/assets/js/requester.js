(() => {
  const form = document.getElementById('requestForm');
  if (!form) return;
  const message = document.getElementById('requestMessage');
  const button = document.getElementById('submitRequest');
  const dateInput = document.getElementById('neededBy');
  const list = document.getElementById('requestList');
  const empty = document.getElementById('requestEmpty');
  const count = document.getElementById('requestCount');
  const todayLocal = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  dateInput.min = todayLocal();
  function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = `text-sm sm:col-span-2 ${isError ? 'text-red-700' : 'text-green-700'}`;
  }
  function renderRequests(items) {
    count.textContent = `${items.length} request${items.length === 1 ? '' : 's'}`;
    empty.hidden = items.length > 0;
    list.innerHTML = items.map((item) => `
      <article class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
        <div class="flex items-center gap-3"><span class="grid h-11 min-w-11 place-items-center rounded-xl bg-rose-50 px-2 font-bold text-red-700">${escapeHtml(item.blood)}</span>
          <div><h3 class="font-semibold text-slate-900">${escapeHtml(item.hospital)}</h3><p class="mt-1 text-sm text-slate-600">${escapeHtml(item.units)} unit${Number(item.units) === 1 ? '' : 's'} · Needed by ${escapeHtml(item.requiredDate)}</p></div>
        </div><span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">${escapeHtml(item.status)} · ${escapeHtml(item.priority)}</span>
      </article>`).join('');
  }
  function loadDemoDonors() {
    try {
      const parsed = JSON.parse(localStorage.getItem('bloodlink.demo-donors') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
  }
  function renderDemoDonors() {
    const results = document.getElementById('demoDonorResults');
    const noResults = document.getElementById('demoDirectoryEmpty');
    if (!results || !noResults) return;
    const blood = document.getElementById('demoBloodFilter').value;
    const area = document.getElementById('demoLocationFilter').value.trim().toLowerCase();
    const donors = loadDemoDonors().filter((donor) => donor.available === true
      && (!blood || donor.bloodGroup === blood)
      && (!area || [donor.province, donor.district, donor.location].join(' ').toLowerCase().includes(area)));
    results.innerHTML = donors.map((donor) => {
      const phone = String(donor.phone || '').replace(/[^+\d]/g, '');
      const email = String(donor.email || '');
      const place = [donor.location, donor.district, donor.province].filter(Boolean).join(', ');
      return `<article class="rounded-xl border border-slate-200 p-4"><div class="flex items-start justify-between gap-3"><div><h3 class="font-bold text-slate-900">${escapeHtml(donor.name)}</h3><p class="mt-1 text-sm text-slate-600">${escapeHtml(place || 'Location not added')}</p></div><span class="grid h-10 min-w-10 place-items-center rounded-xl bg-rose-50 px-2 font-bold text-red-700">${escapeHtml(donor.bloodGroup)}</span></div><div class="mt-4 flex flex-wrap gap-2"><a class="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800" href="tel:${escapeHtml(phone)}">Call donor</a><a class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50" href="mailto:${encodeURIComponent(email)}">Email donor</a></div></article>`;
    }).join('');
    noResults.hidden = donors.length > 0;
  }
  async function loadRequests() {
    const response = await fetch('/api/requests');
    if (response.status === 401) {
      window.location.assign('/pages/log%20in%20.html');
      return;
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load your requests.');
    renderRequests(result.requests || []);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Submitting...';
    showMessage('Submitting your request...');
    try {
      const response = await fetch('/api/requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries())),
      });
      const result = await response.json();
      if (response.status === 401) return window.location.assign('/pages/log%20in%20.html');
      if (!response.ok) throw new Error(result.error || 'Could not submit your request.');
      form.reset();
      dateInput.min = todayLocal();
      showMessage('Request saved. Contact the hospital directly to coordinate and confirm availability.');
      await loadRequests();
    } catch (error) {
      showMessage(error.message || 'Could not submit your request. Try again.', true);
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = 'Submit request';
    }
  });

  document.getElementById('demoBloodFilter')?.addEventListener('change', renderDemoDonors);
  document.getElementById('demoLocationFilter')?.addEventListener('input', renderDemoDonors);
  renderDemoDonors();
  loadRequests().catch((error) => {
    count.textContent = 'Unavailable';
    list.innerHTML = `<p class="rounded-xl bg-red-50 p-4 text-sm text-red-800">${escapeHtml(error.message || 'Could not load your requests.')}</p>`;
  });
})();
