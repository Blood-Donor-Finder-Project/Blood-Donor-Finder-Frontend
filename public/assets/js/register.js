(() => {
  // Requester registration is handled locally by the browser store in this Vite-only project.
  // Donor registration keeps its existing path and must never create a requester session.
  const storePromise = import('./store.js');
  const picker = document.getElementById('rolePicker');
  const form = document.getElementById('registerForm');
  const message = document.getElementById('registerMessage');
  const button = document.getElementById('registerSubmit');
  const buttonText = document.getElementById('registerButtonText');
  const roleBadge = document.getElementById('roleBadge');
  const intro = document.getElementById('intro');
  const donorFields = [...document.querySelectorAll('.donor-only')];
  const dateInput = document.getElementById('dob');
  const provinceInput = document.getElementById('province');
  const districtInput = document.getElementById('district');
  const communeInput = document.getElementById('commune');
  const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  dateInput.max = localToday;
  let selectedRole = '';

  function mapQuery() {
    return [document.getElementById('location').value.trim(), communeInput.value.trim(), districtInput.value, provinceInput.value, 'Cambodia']
      .filter(Boolean).join(', ');
  }

  function placeKey(places, value) {
    const normalized = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return Object.keys(places || {}).find((name) => normalized(name) === normalized(value));
  }

  function updateMapPreview() {
    const query = mapQuery();
    document.getElementById('mapPreview').src = query
      ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`
      : 'about:blank';
  }

  function updateDistricts() {
    const province = placeKey(window.BLOODLINK_COMMUNES, provinceInput.value);
    const districts = province ? Object.keys(window.BLOODLINK_COMMUNES[province]) : [];
    districtInput.replaceChildren(new Option(districts.length ? 'Choose your district or khan' : 'Choose your province first', ''));
    districts.forEach((district) => districtInput.add(new Option(district, district)));
    districtInput.disabled = districts.length === 0;
    districtInput.value = '';
    updateCommunes();
    updateMapPreview();
  }

  function updateCommunes() {
    const province = placeKey(window.BLOODLINK_COMMUNES, provinceInput.value);
    const districts = province ? window.BLOODLINK_COMMUNES[province] : {};
    const district = placeKey(districts, districtInput.value);
    const communes = district ? districts[district] : [];
    communeInput.replaceChildren(new Option(communes.length ? 'Choose your commune or sangkat' : 'Choose a district first', ''));
    communes.forEach((commune) => communeInput.add(new Option(commune, commune)));
    communeInput.disabled = communes.length === 0;
    communeInput.value = '';
  }

  provinceInput.addEventListener('change', updateDistricts);
  districtInput.addEventListener('change', () => {
    updateCommunes();
    updateMapPreview();
  });
  communeInput.addEventListener('change', updateMapPreview);
  document.getElementById('location').addEventListener('change', updateMapPreview);

  function showNotice(text, kind = 'error') {
    message.textContent = text;
    message.className = `notice ${kind}`;
    message.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function chooseRole(role) {
    selectedRole = role;
    const donor = role === 'donor';
    picker.classList.add('hidden');
    form.classList.remove('hidden');
    document.getElementById('stageRole').classList.remove('active');
    document.getElementById('stageDetails').classList.add('active');
    roleBadge.innerHTML = `<i data-lucide="${donor ? 'heart-handshake' : 'hand-heart'}"></i>${donor ? 'Donor account' : 'Requester account'}`;
    intro.textContent = donor ? 'Share your details to help make blood donation coordination easier.' : 'Share your details so you can find support when blood is needed.';
    buttonText.textContent = donor ? 'Create donor account' : 'Create requester account';
    donorFields.forEach((section) => {
      section.classList.toggle('hidden', !donor);
      section.querySelectorAll('input,select').forEach((input) => {
        input.required = donor && ['bloodGroup', 'contactConsent', 'availability'].includes(input.name);
      });
    });
    window.lucide?.createIcons();
    document.getElementById('name').focus();
  }

  document.querySelectorAll('[data-role]').forEach((card) => card.addEventListener('click', () => chooseRole(card.dataset.role)));
  const preferredRole = new URLSearchParams(window.location.search).get('role');
  if (preferredRole === 'donor' || preferredRole === 'requester') chooseRole(preferredRole);
  document.getElementById('backToRoles').addEventListener('click', () => {
    form.reset();
    form.classList.add('hidden');
    picker.classList.remove('hidden');
    document.getElementById('stageDetails').classList.remove('active');
    document.getElementById('stageRole').classList.add('active');
    message.className = 'notice hidden';
    selectedRole = '';
    intro.textContent = 'Choose how you would like to use BLOODLINK.';
    document.querySelector('.role').focus();
  });

  document.querySelectorAll('[data-toggle]').forEach((toggle) => toggle.addEventListener('click', () => {
    const input = document.getElementById(toggle.dataset.toggle);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    if (window.lucide) {
      toggle.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
      window.lucide.createIcons();
    }
  }));

  document.getElementById('useLocation').addEventListener('click', (event) => {
    const button = event.currentTarget;
    const location = document.getElementById('location');
    const help = document.getElementById('locationHelp');
    if (window.location.protocol === 'file:') {
      help.querySelector('span').textContent = 'Chrome blocks device location when this page is opened as a file. Run npm run dev, then open the localhost address shown in the terminal.';
      return;
    }
    if (!navigator.geolocation) {
      help.querySelector('span').textContent = 'This browser does not provide location access. Choose your area on the map or enter an address.';
      return;
    }
    if (!window.isSecureContext) {
      help.querySelector('span').textContent = 'GPS requires HTTPS or localhost. Open this page on HTTPS or at http://localhost, then allow location access in your browser.';
      return;
    }
    button.disabled = true;
    help.querySelector('span').textContent = 'Waiting for permission. Click Allow in the Chrome prompt near the address bar.';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      location.value = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
      updateMapPreview();
      help.querySelector('span').textContent = 'Location added and shown on the map. You can replace it with a familiar place name.';
      button.disabled = false;
    }, (error) => {
      help.querySelector('span').textContent = error.code === error.PERMISSION_DENIED
        ? 'Location permission was blocked. Allow location access in your browser settings, or open Google Maps and enter the place address or coordinates here.'
        : error.code === error.TIMEOUT
          ? 'Location took too long. Check that device location services are on and try again.'
          : 'Could not get your location. Check device location services and browser permissions, or enter the address or coordinates here.';
      button.disabled = false;
    }, { enableHighAccuracy: false, timeout: 30000, maximumAge: 300000 });
  });

  document.getElementById('openMap').addEventListener('click', () => {
    const query = mapQuery() || 'Cambodia';
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank', 'noopener,noreferrer');
    document.getElementById('locationHelp').querySelector('span').textContent = 'Google Maps opened. Choose your place and enter its address or coordinates above.';
  });

  async function apiRequest(path, body, method = 'POST') {
    const response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The service could not complete your request.');
    return result;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!selectedRole) return showNotice('Choose a role to continue.');
    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form).entries());
    const phone = data.phone.replace(/[\s().-]/g, '');
    if (!/^\+?[0-9]{8,15}$/.test(phone)) {
      const field = document.getElementById('phone');
      field.setCustomValidity('Enter a phone number with 8 to 15 digits.');
      field.reportValidity();
      field.setCustomValidity('');
      return showNotice('Enter a valid phone number, including the country code if possible.');
    }
    if (data.password !== data.confirmPassword) {
      const field = document.getElementById('confirmPassword');
      field.setCustomValidity('Passwords do not match.');
      field.reportValidity();
      field.setCustomValidity('');
      return showNotice('The passwords do not match. Check them and try again.');
    }

    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    buttonText.textContent = 'Creating account...';
    showNotice('Creating your account securely...', 'success');
    const email = data.email.trim().toLowerCase();
    let accountCreated = false;
    try {
      if (selectedRole === 'requester') {
        const store = await storePromise;
        const result = await store.createRequesterUser({
          fullName: data.name.trim(),
          email,
          phone,
          bloodType: '',
          city: data.province,
          password: data.password,
        });
        if (result.duplicate) {
          showNotice('An account with this email already exists. Sign in instead.');
          button.disabled = false;
          button.removeAttribute('aria-busy');
          buttonText.textContent = 'Create requester account';
          return;
        }

        store.saveSession(result.user, true);
        store.updateLoggedInUser({
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          address: data.address.trim(),
          province: data.province,
          district: data.district,
          commune: data.commune,
          location: data.location.trim(),
        });
        window.location.assign('/requester/dashboard.html');
        return;
      }

      await apiRequest('/api/register', {
        name: data.name.trim(), email, phone, password: data.password, role: selectedRole,
      });
      accountCreated = true;

      const profile = {
        name: data.name.trim(), email, phone, role: selectedRole,
        dateOfBirth: data.dateOfBirth, gender: data.gender,
        address: data.address.trim(), province: data.province.trim(),
        district: data.district.trim(), commune: data.commune.trim(), location: data.location.trim(),
        ...(selectedRole === 'donor' ? {
          bloodGroup: data.bloodGroup,
          availability: data.availability,
          contactConsent: Boolean(data.contactConsent),
          shareLocation: Boolean(data.shareLocation),
        } : {}),
      };
      // Only demonstration profile data is stored. The password is never persisted.
      try { localStorage.setItem(`bloodlink.demo-profile.${selectedRole}`, JSON.stringify(profile)); } catch (_) { /* Browser storage can be disabled. */ }
      if (selectedRole === 'donor' && profile.contactConsent) {
        try {
          const saved = JSON.parse(localStorage.getItem('bloodlink.demo-donors') || '[]');
          const directory = Array.isArray(saved) ? saved.filter((item) => item.email !== profile.email) : [];
          directory.push({
            name: profile.name, email: profile.email, phone: profile.phone,
            bloodGroup: profile.bloodGroup, available: profile.availability === 'available',
            province: profile.shareLocation ? profile.province : '',
            district: profile.shareLocation ? profile.district : '',
            commune: profile.shareLocation ? profile.commune : '',
            location: profile.shareLocation ? profile.location : '',
          });
          localStorage.setItem('bloodlink.demo-donors', JSON.stringify(directory));
        } catch (_) { /* Local directory is only a browser demo. */ }
      }

      const session = await apiRequest('/api/login', { email, password: data.password });
      if (selectedRole === 'donor') {
        const area = [profile.location, profile.commune, profile.district, profile.province].filter(Boolean).join(', ').slice(0, 100);
        try {
          await apiRequest('/api/profile', {
            bloodGroup: profile.bloodGroup,
            location: area,
            available: profile.availability === 'available',
            shareLocation: profile.shareLocation,
          }, 'PATCH');
        } catch (_) { /* Dashboard can fall back to the saved demo profile. */ }
      }
      window.location.assign(session.redirect || (selectedRole === 'donor' ? '/donor/Dashbord.html' : '/requester/Dashbord.html'));
    } catch (error) {
      if (accountCreated) {
        window.location.assign('/pages/log%20in%20.html?registered=1');
        return;
      }
      showNotice(error.message || 'Could not create your account. Please try again.');
      button.disabled = false;
      button.removeAttribute('aria-busy');
      buttonText.textContent = selectedRole === 'donor' ? 'Create donor account' : 'Create requester account';
    }
  });

  window.lucide?.createIcons();
})();
