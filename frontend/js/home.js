const menuButton = document.querySelector('#menuBtn');
const mobileMenu = document.querySelector('#mobileMenu');
menuButton?.addEventListener('click', () => {
  const open = mobileMenu.hidden;
  mobileMenu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
});
mobileMenu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  mobileMenu.hidden = true;
  menuButton?.setAttribute('aria-expanded', 'false');
}));
const groupSelect = document.querySelector('#fGroup');
['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].forEach(group => groupSelect?.add(new Option(group, group)));
const requests = [
  { patient: 'Dara Sok', blood: 'A+', units: 2, location: 'Phnom Penh', priority: 'Urgent' },
  { patient: 'Sokha Chan', blood: 'O+', units: 1, location: 'Kandal', priority: 'Normal' },
  { patient: 'Vanna Kim', blood: 'B+', units: 3, location: 'Takeo', priority: 'Urgent' },
];
function renderRequests() {
  const blood = groupSelect?.value || '';
  const location = document.querySelector('#fLoc')?.value || '';
  const found = requests.filter(item => (!blood || item.blood === blood) && (!location || item.location === location));
  const grid = document.querySelector('#requestGrid');
  if (grid) grid.innerHTML = found.map(item => `<article class="request-card"><span class="blood-badge">${item.blood}</span><h3>${item.patient}</h3><p>${item.units} unit(s) · ${item.location}</p><span>${item.priority} · Demo request</span></article>`).join('');
  const empty = document.querySelector('#reqEmpty');
  if (empty) empty.hidden = found.length > 0;
}
document.querySelector('#findForm')?.addEventListener('submit', event => { event.preventDefault(); renderRequests(); });
renderRequests();
