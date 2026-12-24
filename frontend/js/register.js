const form = document.getElementById('registerForm');
const message = document.getElementById('registerMessage');
const submitButton = document.getElementById('registerSubmit');
const buttonText = document.getElementById('registerButtonText');

function showMessage(text, isError = true) {
  message.textContent = text;
  message.className = `min-h-5 text-center text-sm sm:col-span-2 ${isError ? 'text-red-700' : 'text-slate-600'}`;
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const formData = Object.fromEntries(new FormData(form).entries());
  if (formData.password !== formData.confirmPassword) {
    document.getElementById('confirmPassword').setCustomValidity('Passwords do not match.');
    document.getElementById('confirmPassword').reportValidity();
    document.getElementById('confirmPassword').setCustomValidity('');
    showMessage('The passwords do not match. Check them and try again.');
    return;
  }

  const { confirmPassword, ...account } = formData;
  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  buttonText.textContent = 'Creating account...';
  showMessage('Creating your account...', false);

  try {
    const response = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(account),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not create the account.');
    window.location.assign('log%20in%20.html?registered=1');
  } catch (error) {
    showMessage(error.message || 'Cannot reach the account service. Start the app with npm run dev.');
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
    buttonText.textContent = 'Create account';
  }
});
