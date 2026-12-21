/* =========================================================
   Ember & Wick — Interactions (vanilla JS, no frameworks)
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  /* ---------- Mobile menu toggle ---------- */
  const hamburger = document.getElementById("hamburger");
  const navLinks = document.getElementById("nav-links");

  const setMenu = (open) => {
    navLinks.classList.toggle("open", open);
    hamburger.setAttribute("aria-expanded", String(open));
    hamburger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };

  hamburger.addEventListener("click", () => {
    setMenu(!navLinks.classList.contains("open"));
  });

  // Close the menu after choosing a link, or on Escape
  navLinks.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => setMenu(false))
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navLinks.classList.contains("open")) {
      setMenu(false);
      hamburger.focus();
    }
  });

  /* ---------- Navbar shadow once the page scrolls ---------- */
  const header = document.querySelector(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Add to cart ---------- */
  const cartCount = document.getElementById("cart-count");
  const toast = document.getElementById("toast");
  let count = 0;
  let toastTimer;

  // Small helper to show a temporary message at the bottom of the screen
  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  };

  document.querySelectorAll(".add-to-cart").forEach((button) => {
    button.addEventListener("click", () => {
      count += 1;
      cartCount.textContent = count;

      // Replay the "bump" animation on the badge
      cartCount.classList.remove("bump");
      void cartCount.offsetWidth; // force reflow so the animation restarts
      cartCount.classList.add("bump");

      // Brief "Added ✓" feedback on the button itself
      const original = button.textContent;
      button.textContent = "Added ✓";
      button.classList.add("added");
      button.disabled = true;
      setTimeout(() => {
        button.textContent = original;
        button.classList.remove("added");
        button.disabled = false;
      }, 1200);

      showToast(`${button.dataset.product} added to your cart 🕯️`);
    });
  });

  /* ---------- Newsletter form (front-end only) ---------- */
  const form = document.getElementById("newsletter-form");
  const emailInput = document.getElementById("email");
  const message = document.getElementById("newsletter-message");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();

    if (!emailPattern.test(email)) {
      message.textContent = "Please enter a valid email address.";
      message.className = "newsletter-message error";
      emailInput.setAttribute("aria-invalid", "true");
      emailInput.focus();
      return;
    }

    emailInput.removeAttribute("aria-invalid");
    message.textContent = `Thank you! A cozy welcome is on its way to ${email} ✨`;
    message.className = "newsletter-message success";
    form.reset();
  });

  /* ---------- Fade-in on scroll ---------- */
  const fadeEls = document.querySelectorAll(".fade-in");

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            obs.unobserve(entry.target); // animate only once
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    fadeEls.forEach((el) => observer.observe(el));
  } else {
    // Older browsers: just show everything
    fadeEls.forEach((el) => el.classList.add("visible"));
  }

  /* ---------- Footer year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
});
