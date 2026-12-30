(() => {
  const storePromise = import('./store.js');
  const form = document.getElementById('loginForm') || document.getElementById('login-form');
  if (!form) return;

  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const remember = document.getElementById('remember');
  const toggle = document.getElementById('togglePassword') || document.getElementById('toggle-password');
  const message = document.getElementById('message') || document.getElementById('formMessage') || document.getElementById('form-error');
  const button = document.getElementById('loginButton') || document.getElementById('loginSubmit') || document.getElementById('submit-btn') || form.querySelector('[type="submit"]');
  const buttonText = document.getElementById('loginButtonText') || document.getElementById('submit-label');
  const originalText = buttonText?.textContent.trim() || button.textContent.trim() || 'Sign in';
  const portal = new URLSearchParams(window.location.search).get('portal');

  function showMessage(text) {
    if (!message) return;
    message.textContent = text;
    message.className = 'mt-2 text-sm text-red-700';
    message.setAttribute('role', 'alert');
  }

  toggle?.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    if (window.lucide) {
      toggle.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
      window.lucide.createIcons();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message?.classList.add('hidden');
    if (!email.value.trim() || !/^\S+@\S+\.\S+$/.test(email.value.trim())) {
      showMessage('Enter a valid email address.');
      email.focus();
      return;
    }
    if (!password.value) {
      showMessage('Enter your password.');
      password.focus();
      return;
    }

    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    if (buttonText) buttonText.textContent = 'Signing in…';
    else button.textContent = 'Signing in…';
    try {
      const store = await storePromise;
      const normalizedEmail = email.value.trim().toLowerCase();
      const user = store.getUsers().find((candidate) => String(candidate.email || '').toLowerCase() === normalizedEmail);
      if (!user || !user.salt || !user.passwordHash || await store.hashPassword(password.value, user.salt) !== user.passwordHash) {
        throw new Error('Email or password is incorrect.');
      }
      if (!['requester', 'donor'].includes(user.role)) throw new Error('This account role is not supported.');
      if (portal && ['donor', 'requester'].includes(portal) && user.role !== portal) {
        throw new Error(`This sign-in is for ${portal} accounts. Please use a matching account.`);
      }
      store.saveSession(user, Boolean(remember?.checked));
      window.location.assign(user.role === 'requester' ? '/requester/dashboard.html' : '/donor/dashborddoner.html');
    } catch (error) {
      showMessage(error.message || 'Could not reach the sign-in service. Start the app with npm run dev.');
      button.disabled = false;
      button.removeAttribute('aria-busy');
      if (buttonText) buttonText.textContent = originalText;
      else button.textContent = originalText;
    }
  });

  window.lucide?.createIcons();
})();
