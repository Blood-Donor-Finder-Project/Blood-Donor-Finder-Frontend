const menuBtn = document.getElementById("menuBtn");
const mobileMenu = document.getElementById("mobileMenu");
const menuIcon = document.getElementById("menuIcon");

// Open and close mobile menu
menuBtn.addEventListener("click", () => {

    const isOpening = mobileMenu.classList.contains("hidden");

    mobileMenu.classList.toggle("hidden");

    menuIcon.textContent = isOpening ? "close" : "menu";

    menuBtn.setAttribute("aria-expanded", String(isOpening));

    menuBtn.setAttribute(
        "aria-label",
        isOpening ? "Close navigation menu" : "Open navigation menu"
    );

});

// Close menu after clicking any mobile link
document.querySelectorAll(".mobile-link").forEach(link => {

    link.addEventListener("click", () => {

        mobileMenu.classList.add("hidden");

        menuIcon.textContent = "menu";

        menuBtn.setAttribute("aria-expanded", "false");

        menuBtn.setAttribute("aria-label", "Open navigation menu");

    });

});

// Close menu when clicking outside
document.addEventListener("click", (event) => {

    if (
        !mobileMenu.contains(event.target) &&
        !menuBtn.contains(event.target)
    ) {

        mobileMenu.classList.add("hidden");

        menuIcon.textContent = "menu";

        menuBtn.setAttribute("aria-expanded", "false");

        menuBtn.setAttribute("aria-label", "Open navigation menu");

    }

});

// Close menu when switching to desktop
window.addEventListener("resize", () => {

    if (window.innerWidth >= 1024) {

        mobileMenu.classList.add("hidden");

        menuIcon.textContent = "menu";

        menuBtn.setAttribute("aria-expanded", "false");

        menuBtn.setAttribute("aria-label", "Open navigation menu");

    }

});


