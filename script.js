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

  /* ---------- Newsletter form (front-end only) ----------
     SECURITY NOTE: client-side checks are for user experience only and anyone
     can bypass them. When you connect a real backend or email service, validate
     and rate-limit the address again on the server. All output here uses
     textContent, never innerHTML, so user input can't inject markup. */
  const form = document.getElementById("newsletter-form");
  const emailInput = document.getElementById("email");
  const message = document.getElementById("newsletter-message");

  // A practical subset of RFC 5322: allowed characters, no leading/trailing or
  // double dots, a domain made of valid labels, and a TLD of at least 2 letters.
  const emailPattern =
    /^(?!\.)(?!.*\.\.)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

  // Normalise input: Unicode NFC, strip control and zero-width characters, trim
  const sanitizeEmail = (value) =>
    value
      .normalize("NFC")
      .replace(/[\u0000-\u001F\u007F\u200B-\u200D\u2060\uFEFF]/g, "")
      .trim()
      .toLowerCase();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = sanitizeEmail(emailInput.value);

    if (email.length > 254 || !emailPattern.test(email)) {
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

  /* ---------- Photo credits (from images/credits.json) ----------
     Built with createElement and textContent, and every link is checked to be
     https on pixabay.com, so a tampered JSON file can't inject HTML or
     javascript: URLs. If the file can't be loaded (for example when the page is
     opened via file://), the static "Photos from Pixabay" fallback stays. */
  const creditsEl = document.getElementById("photo-credits");

  const isSafePixabayUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" &&
        (url.hostname === "pixabay.com" || url.hostname.endsWith(".pixabay.com"));
    } catch {
      return false;
    }
  };

  const externalLink = (href, text) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  };

  fetch("images/credits.json", { cache: "no-cache" })
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then((credits) => {
      if (!Array.isArray(credits) || credits.length === 0) return;

      // Keep valid entries only, and list each photographer once (linked to their first photo)
      const seen = new Set();
      const items = credits.filter((c) => {
        if (!c || typeof c.user !== "string" || !isSafePixabayUrl(c.page_url)) return false;
        if (seen.has(c.user)) return false;
        seen.add(c.user);
        return true;
      });
      if (items.length === 0) return;

      // "Photos from Pixabay by A, B and C."
      const fragment = document.createDocumentFragment();
      fragment.append("Photos from ");
      fragment.append(externalLink("https://pixabay.com/", "Pixabay"));
      fragment.append(" by ");
      items.forEach((c, i) => {
        if (i > 0) fragment.append(i === items.length - 1 ? " and " : ", ");
        fragment.append(externalLink(c.page_url, c.user.slice(0, 80)));
      });
      fragment.append(".");

      creditsEl.replaceChildren(fragment);
    })
    .catch(() => { /* keep the fallback text */ });

  /* ---------- Footer year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
});
