
(() => {
  const form =
    document.getElementById("loginForm") ||
    document.getElementById("login-form");

  if (!form) return;

  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const remember = document.getElementById("remember");

  const toggle =
    document.getElementById("togglePassword") ||
    document.getElementById("toggle-password");

  const message =
    document.getElementById("message") ||
    document.getElementById("formMessage") ||
    document.getElementById("form-error");

  const button =
    document.getElementById("loginButton") ||
    document.getElementById("loginSubmit") ||
    document.getElementById("submit-btn") ||
    form.querySelector('[type="submit"]');

  const buttonText =
    document.getElementById("loginButtonText") ||
    document.getElementById("submit-label");

  const originalText =
    buttonText?.textContent.trim() ||
    button?.textContent.trim() ||
    "Sign in";

  const portal = new URLSearchParams(window.location.search).get("portal");

  function showMessage(text) {
    if (!message) return;

    message.textContent = text;
    message.className = "mt-2 text-sm text-red-700";
    message.setAttribute("role", "alert");
  }

  toggle?.addEventListener("click", () => {
    const show = password.type === "password";

    password.type = show ? "text" : "password";

    toggle.setAttribute("aria-pressed", String(show));
    toggle.setAttribute(
      "aria-label",
      show ? "Hide password" : "Show password"
    );

    if (window.lucide) {
      toggle.innerHTML = `<i data-lucide="${show ? "eye-off" : "eye"}"></i>`;
      window.lucide.createIcons();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    message?.classList.add("hidden");

    if (!email.value.trim() || !/^\S+@\S+\.\S+$/.test(email.value.trim())) {
      showMessage("Enter a valid email address.");
      email.focus();
      return;
    }

    if (!password.value) {
      showMessage("Enter your password.");
      password.focus();
      return;
    }

    button.disabled = true;
    button.setAttribute("aria-busy", "true");

    if (buttonText) {
      buttonText.textContent = "Signing in...";
    } else {
      button.textContent = "Signing in...";
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email.value.trim(),
          password: password.value
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not sign in.");
      }

      if (!result.token || !result.user || !result.user.role) {
        throw new Error("Invalid login response from the server.");
      }

      const role = result.user.role;

      if (!["donor", "requester"].includes(role)) {
        throw new Error("This login page is for donor and requester accounts.");
      }

      if (portal && ["donor", "requester"].includes(portal) && role !== portal) {
        throw new Error(
          `This sign-in is for ${portal} accounts. Please use a matching account.`
        );
      }

      const session = {
        token: result.token,
        user: result.user
      };

      const storage = remember?.checked ? localStorage : sessionStorage;

      // Keep the session in only one storage location.
      localStorage.removeItem("bloodlink_session");
      sessionStorage.removeItem("bloodlink_session");

      storage.setItem("bloodlink_session", JSON.stringify(session));

      const dashboard =
        role === "donor"
          ? "../donor/dashborddoner.html"
          : "../requester/dashboard.html";

      window.location.assign(dashboard);

    } catch (error) {
      showMessage(
        error.message || "Could not reach the sign-in service."
      );

      button.disabled = false;
      button.removeAttribute("aria-busy");

      if (buttonText) {
        buttonText.textContent = originalText;
      } else {
        button.textContent = originalText;
      }
    }
  });

  window.lucide?.createIcons();
})();
