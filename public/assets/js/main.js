(function () {
  "use strict";

  function renderIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function initNavigation() {
    var button = document.getElementById("menu-btn");
    var menu = document.getElementById("mobile-menu");
    if (!button || !menu) return;

    function setMenuOpen(open) {
      menu.hidden = !open;
      menu.classList.toggle("hidden", !open);
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
      button.innerHTML = '<i data-lucide="' + (open ? "x" : "menu") + '" aria-hidden="true"></i>';
      renderIcons();
    }

    setMenuOpen(false);
    button.addEventListener("click", function () {
      setMenuOpen(button.getAttribute("aria-expanded") !== "true");
    });
    menu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setMenuOpen(false);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        button.focus();
      }
    });
  }

  function setCurrentYear() {
    var year = document.getElementById("current-year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  renderIcons();
  initNavigation();
  setCurrentYear();
})();
