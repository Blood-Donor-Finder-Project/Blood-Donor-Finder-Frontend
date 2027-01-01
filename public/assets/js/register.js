
(function () {
  const picker = document.getElementById('rolePicker');
  const form = document.getElementById('registerForm');
  const message = document.getElementById('registerMessage');
  const button = document.getElementById('registerSubmit');
  const buttonText = document.getElementById('registerButtonText');
  const roleBadge = document.getElementById('roleBadge');
  const intro = document.getElementById('intro');
  const donorFields = [...document.querySelectorAll('.donor-only')];
  const bloodGroupInput = document.getElementById('bloodGroup');
  const dateInput = document.getElementById('dob');
  const provinceInput = document.getElementById('province');
  const districtInput = document.getElementById('district');
  const communeInput = document.getElementById('commune');

  document.getElementById('privacyNote').innerHTML =
    '<strong>Privacy:</strong> Your registration details are sent to the BloodLink server to create your account. Your password is hashed by the server and is not saved in browser local storage.';

  const localToday = new Date(
    Date.now() - new Date().getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);

  dateInput.max = localToday;

  let selectedRole = '';

  function mapQuery() {
    return [
      document.getElementById('location').value.trim(),
      communeInput.value.trim(),
      districtInput.value,
      provinceInput.value,
      'Cambodia'
    ].filter(Boolean).join(', ');
  }

  function placeKey(places, value) {
    const normalized = (text) =>
      text.normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    return Object.keys(places || {}).find(
      (name) => normalized(name) === normalized(value)
    );
  }

  function updateMapPreview() {
    const query = mapQuery();

    document.getElementById('mapPreview').src = query
      ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`
      : 'about:blank';
  }

  function updateDistricts() {
    const province = placeKey(
      window.BLOODLINK_COMMUNES,
      provinceInput.value
    );

    const districts = province
      ? Object.keys(window.BLOODLINK_COMMUNES[province])
      : [];

    districtInput.replaceChildren(
      new Option(
        districts.length
          ? 'Choose your district or khan'
          : 'Choose your province first',
        ''
      )
    );

    districts.forEach((district) =>
      districtInput.add(new Option(district, district))
    );

    districtInput.disabled = districts.length === 0;
    districtInput.value = '';

    updateCommunes();
    updateMapPreview();
  }

  function updateCommunes() {
    const province = placeKey(
      window.BLOODLINK_COMMUNES,
      provinceInput.value
    );

    const districts = province
      ? window.BLOODLINK_COMMUNES[province]
      : {};

    const district = placeKey(districts, districtInput.value);
    const communes = district ? districts[district] : [];

    communeInput.replaceChildren(
      new Option(
        communes.length
          ? 'Choose your commune or sangkat'
          : 'Choose a district first',
        ''
      )
    );

    communes.forEach((commune) =>
      communeInput.add(new Option(commune, commune))
    );

    communeInput.disabled = communes.length === 0;
    communeInput.value = '';
  }

  provinceInput.addEventListener('change', updateDistricts);

  districtInput.addEventListener('change', () => {
    updateCommunes();
    updateMapPreview();
  });

  communeInput.addEventListener('change', updateMapPreview);

  document.getElementById('location')
    .addEventListener('change', updateMapPreview);

  function showNotice(text, kind = 'error') {
    message.textContent = text;
    message.className = `notice ${kind}`;
    message.scrollIntoView({
      block: 'nearest',
      behavior: 'smooth'
    });
  }

  function chooseRole(role) {
    selectedRole = role;

    const donor = role === 'donor';

    picker.classList.add('hidden');
    form.classList.remove('hidden');

    document.getElementById('stageRole').classList.remove('active');
    document.getElementById('stageDetails').classList.add('active');

    roleBadge.innerHTML =
      `<i data-lucide="${donor ? 'heart-handshake' : 'hand-heart'}"></i>` +
      `${donor ? 'Donor account' : 'Requester account'}`;

    intro.textContent = donor
      ? 'Share your details to help make blood donation coordination easier.'
      : 'Share your details so you can find support when blood is needed.';

    buttonText.textContent = donor
      ? 'Create donor account'
      : 'Create requester account';

    donorFields.forEach((section) => {
      const isBloodGroupField = section.contains(bloodGroupInput);

      section.classList.toggle('hidden', !donor && !isBloodGroupField);

      section.querySelectorAll('input,select').forEach((input) => {
        input.required = isBloodGroupField ||
          (donor && ['contactConsent', 'availability'].includes(input.name));
      });
    });

    window.lucide?.createIcons();
    document.getElementById('name').focus();
  }

  document.querySelectorAll('[data-role]').forEach((card) => {
    card.addEventListener('click', () => chooseRole(card.dataset.role));
  });

  const preferredRole =
    new URLSearchParams(window.location.search).get('role');

  if (preferredRole === 'donor' || preferredRole === 'requester') {
    chooseRole(preferredRole);
  }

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

  document.querySelectorAll('[data-toggle]').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const input = document.getElementById(toggle.dataset.toggle);
      const show = input.type === 'password';

      input.type = show ? 'text' : 'password';

      toggle.setAttribute(
        'aria-label',
        show ? 'Hide password' : 'Show password'
      );

      if (window.lucide) {
        toggle.innerHTML =
          `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
        window.lucide.createIcons();
      }
    });
  });

  document.getElementById('useLocation').addEventListener('click', (event) => {
    const locationButton = event.currentTarget;
    const location = document.getElementById('location');
    const help = document.getElementById('locationHelp');

    if (window.location.protocol === 'file:') {
      help.querySelector('span').textContent =
        'Chrome blocks device location when this page is opened as a file. Run npm run dev, then open the localhost address shown in the terminal.';
      return;
    }

    if (!navigator.geolocation) {
      help.querySelector('span').textContent =
        'This browser does not provide location access. Choose your area on the map or enter an address.';
      return;
    }

    if (!window.isSecureContext) {
      help.querySelector('span').textContent =
        'GPS requires HTTPS or localhost. Open this page on HTTPS or at http://localhost, then allow location access in your browser.';
      return;
    }

    locationButton.disabled = true;

    help.querySelector('span').textContent =
      'Waiting for permission. Click Allow in the Chrome prompt near the address bar.';

    navigator.geolocation.getCurrentPosition(({ coords }) => {
      location.value =
        `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;

      updateMapPreview();

      help.querySelector('span').textContent =
        'Location added and shown on the map. You can replace it with a familiar place name.';

      locationButton.disabled = false;
    }, (error) => {
      help.querySelector('span').textContent =
        error.code === error.PERMISSION_DENIED
          ? 'Location permission was blocked. Allow location access in your browser settings, or enter an address or coordinates.'
          : error.code === error.TIMEOUT
            ? 'Location took too long. Check that device location services are on and try again.'
            : 'Could not get your location. Check device location services and browser permissions, or enter the address or coordinates here.';

      locationButton.disabled = false;
    }, {
      enableHighAccuracy: false,
      timeout: 30000,
      maximumAge: 300000
    });
  });

  document.getElementById('openMap').addEventListener('click', () => {
    const query = mapQuery() || 'Cambodia';

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
      '_blank',
      'noopener,noreferrer'
    );

    document.getElementById('locationHelp').querySelector('span').textContent =
      'Google Maps opened. Choose your place and enter its address or coordinates above.';
  });

  // REAL BACKEND REGISTRATION
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!selectedRole) {
      return showNotice('Choose a role to continue.');
    }

    if (!form.reportValidity()) return;

    const data = Object.fromEntries(new FormData(form).entries());

    const phone = (data.phone || '').replace(/[\s().-]/g, '');

    if (!/^\+?[0-9]{8,15}$/.test(phone)) {
      const field = document.getElementById('phone');

      field.setCustomValidity(
        'Enter a phone number with 8 to 15 digits.'
      );

      field.reportValidity();
      field.setCustomValidity('');

      return showNotice(
        'Enter a valid phone number, including the country code if possible.'
      );
    }

    if (data.password !== data.confirmPassword) {
      const field = document.getElementById('confirmPassword');

      field.setCustomValidity('Passwords do not match.');
      field.reportValidity();
      field.setCustomValidity('');

      return showNotice(
        'The passwords do not match. Check them and try again.'
      );
    }

    const registrationData = {
      full_name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password,
      role: selectedRole,
      phone,
      address: data.address.trim(),
      date_of_birth: data.dateOfBirth.trim(),
      gender: data.gender.trim(),
      commune: data.commune.trim(),
      location: data.location.trim(),
      province: data.province.trim(),
      district: data.district?.trim() || null
    };

    registrationData.blood_group = data.bloodGroup.trim().toUpperCase();

    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    buttonText.textContent = 'Creating your account...';

    showNotice('Creating your BloodLink account...', 'success');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(registrationData)
      });

      let result = {};

      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok) {
        throw new Error(
          result.message || 'Registration failed. Please try again.'
        );
      }

      showNotice(
        'Registration successful! Your account has been created. Redirecting to sign in...',
        'success'
      );

      buttonText.textContent = 'Account created';
      button.disabled = true;

      // Redirect to the existing login page after 2 seconds.
      setTimeout(() => {
        window.location.assign('./log%20in%20.html');
      }, 2000);

    } catch (error) {
      console.error('Registration error:', error);

      showNotice(
        error.message ||
        'Unable to connect to the server. Please try again.'
      );

      button.disabled = false;

      buttonText.textContent = selectedRole === 'donor'
        ? 'Create donor account'
        : 'Create requester account';

    } finally {
      button.removeAttribute('aria-busy');
    }
  });

  window.lucide?.createIcons();
})();
