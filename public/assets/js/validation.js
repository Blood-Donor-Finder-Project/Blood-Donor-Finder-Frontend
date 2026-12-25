(function () {
  "use strict";

  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var phonePattern = /^\+?[0-9\s()-]{8,18}$/;

  function getError(field, form) {
    var value = field.type === "checkbox" ? "" : field.value.trim();
    var label = field.getAttribute("data-label") || "This field";

    if (field.type === "checkbox") {
      return field.required && !field.checked ? "Please agree to continue." : "";
    }
    if (field.required && !value) return label + " is required.";
    if (!value) return "";
    if (field.type === "email" && !emailPattern.test(value)) {
      return "Enter a valid email address, such as name@example.com.";
    }
    if (field.type === "tel" && !phonePattern.test(value)) {
      return "Enter a valid phone number.";
    }
    if (field.name === "password" && form.dataset.authForm === "register" && value.length < 8) {
      return "Use at least 8 characters for your password.";
    }
    if (field.name === "confirmPassword" && value !== form.elements.password.value) {
      return "Passwords do not match.";
    }
    if (field.type === "date" && value && new Date(value + "T00:00:00") > new Date()) {
      return "Date of birth cannot be in the future.";
    }
    return "";
  }

  function showError(field, message) {
    var error = document.getElementById(field.getAttribute("aria-describedby"));
    field.setAttribute("aria-invalid", message ? "true" : "false");
    if (error) error.textContent = message;
  }

  function initForm(form) {
    var fields = Array.prototype.slice.call(
      form.querySelectorAll("input[required], select[required]")
    );
    var notice = form.querySelector("[data-form-notice]");

    function validateField(field) {
      var message = getError(field, form);
      showError(field, message);
      return !message;
    }

    fields.forEach(function (field) {
      field.addEventListener("blur", function () {
        validateField(field);
      });
      field.addEventListener("input", function () {
        if (field.getAttribute("aria-invalid") === "true") validateField(field);
        if (field.name === "password" && form.elements.confirmPassword) {
          var confirmation = form.elements.confirmPassword;
          if (confirmation.value) validateField(confirmation);
        }
      });
      field.addEventListener("change", function () {
        if (field.type === "checkbox" || field.tagName === "SELECT") validateField(field);
      });
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var valid = fields.map(validateField).every(Boolean);
      if (!valid) {
        if (notice) {
          notice.hidden = false;
          notice.textContent = "Please correct the highlighted fields and try again.";
        }
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var submit = form.querySelector('[type="submit"]');
      var originalLabel = submit ? submit.textContent.trim() : "Continue";
      if (submit) { submit.disabled = true; submit.setAttribute("aria-busy", "true"); }
      if (notice) { notice.hidden = false; notice.textContent = "Connecting securely…"; }
      try {
        var isLogin = form.dataset.authForm === "login";
        var email = form.elements.email.value.trim().toLowerCase();
        var password = form.elements.password.value;
        var remember = Boolean(form.elements.remember && form.elements.remember.checked);
        if (!isLogin) {
          var registration = await fetch("/api/register", {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: form.elements.fullName.value.trim(), email: email, phone: form.elements.phone.value.trim(), password: password, role: "requester" })
          });
          var registered = await registration.json();
          if (!registration.ok) throw new Error(registered.error || "Could not create your account.");
          try {
            localStorage.setItem("bloodlink.demo-profile.requester", JSON.stringify({
              name: form.elements.fullName.value.trim(), email: email, phone: form.elements.phone.value.trim(),
              province: form.elements.province.value.trim(), district: form.elements.city.value.trim()
            }));
          } catch (_) { /* Profile details are optional browser-side conveniences. */ }
        }
        var response = await fetch("/api/login", {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email, password: password, remember: remember })
        });
        var result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not sign in.");
        window.location.assign(result.redirect || "/requester/dashboard.html");
      } catch (error) {
        if (notice) { notice.hidden = false; notice.textContent = error.message || "The service is unavailable. Start the app with npm run dev and try again."; }
        if (submit) { submit.disabled = false; submit.removeAttribute("aria-busy"); }
        if (submit) submit.innerHTML = originalLabel + ' <i data-lucide="arrow-right" aria-hidden="true"></i>';
        if (window.lucide && window.lucide.createIcons) window.lucide.createIcons();
      }
    });
  }

  function initPasswordToggles() {
    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("aria-controls"));
        if (!input) return;
        var visible = input.type === "password";
        input.type = visible ? "text" : "password";
        input.classList.toggle("password-input", visible);
        button.setAttribute("aria-label", visible ? "Hide password" : "Show password");
        button.innerHTML = '<i data-lucide="' + (visible ? "eye-off" : "eye") + '" aria-hidden="true"></i>';
        if (window.lucide && typeof window.lucide.createIcons === "function") {
          window.lucide.createIcons();
        }
      });
    });
  }

  document.querySelectorAll("form[data-auth-form]").forEach(initForm);
  initPasswordToggles();
})();
