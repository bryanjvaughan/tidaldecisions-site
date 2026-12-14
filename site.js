// Tidal Decisions template — small, dependency-free behaviours.
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Header turns solid once the hero photo is behind us */
  const header = document.querySelector(".site-header");
  const hero = document.querySelector(".hero");
  const setHeader = () => {
    const limit = hero ? hero.offsetHeight - 90 : 40;
    const overDark = [...document.querySelectorAll("[data-dark]")].some((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= 40 && r.bottom >= 40;
    });
    const past = window.scrollY > limit;
    header.classList.toggle("is-solid", past && !overDark);
    header.classList.toggle("is-solid-dark", past && overDark);
  };

  /* Tide section: photos drift up as the tide goes out */
  const tide = document.querySelector(".tide");
  const stage = tide && tide.querySelector(".tide__stage");
  const photos = tide ? [...tide.querySelectorAll(".tide__photo")] : [];
  const setTide = () => {
    if (!tide) return;
    const r = tide.getBoundingClientRect();
    const span = tide.offsetHeight - window.innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / span));
    stage.style.setProperty("--p", p.toFixed(4));
    if (reduce) return;
    const vh = window.innerHeight;
    photos.forEach((el) => {
      const start = parseFloat(el.dataset.start || 0);
      const speed = parseFloat(el.dataset.speed || 1);
      const rot = parseFloat(el.dataset.rot || 0);
      const local = (p - start) * speed;
      const y = vh * 1.05 - local * vh * 2.4;
      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${(rot * (1 - local * 0.4)).toFixed(2)}deg)`;
    });
  };
  if (tide && reduce) photos.forEach((el) => (el.style.display = "none"));

  /* Gentle parallax on collage photos */
  const drift = [...document.querySelectorAll("[data-drift]")];
  const setDrift = () => {
    if (reduce) return;
    const vh = window.innerHeight;
    drift.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const k = parseFloat(el.dataset.drift);
      const off = (r.top + r.height / 2 - vh / 2) * k;
      el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
    });
  };

  const onScroll = () => {
    setHeader();
    setTide();
    setDrift();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* Guest-book carousel */
  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const slides = [...root.querySelectorAll(".quote-slide")];
    const count = root.querySelector(".reviews__count");
    let i = 0;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        s.classList.toggle("is-active", k === i);
        s.setAttribute("aria-hidden", k === i ? "false" : "true");
      });
      if (count) count.textContent = `${i + 1} / ${slides.length}`;
    };
    root.querySelector("[data-prev]").addEventListener("click", () => show(i - 1));
    root.querySelector("[data-next]").addEventListener("click", () => show(i + 1));
    show(0);
  });

  /* Things-to-do slideshow */
  const ex = document.querySelector("[data-explore]");
  if (ex) {
    const imgs = [...ex.querySelectorAll(".explore__slides img")];
    const caps = [...ex.querySelectorAll(".explore__caption > div")];
    const thumbs = [...ex.querySelectorAll(".explore__thumbs button")];
    let i = 0;
    let timer;
    const show = (n) => {
      i = (n + imgs.length) % imgs.length;
      imgs.forEach((im, k) => im.classList.toggle("is-active", k === i));
      caps.forEach((c, k) => (c.hidden = k !== i));
      thumbs.forEach((t, k) => t.setAttribute("aria-current", k === i ? "true" : "false"));
    };
    const play = () => {
      if (reduce) return;
      clearInterval(timer);
      timer = setInterval(() => show(i + 1), 6500);
    };
    thumbs.forEach((t, k) => t.addEventListener("click", () => { show(k); play(); }));
    ex.addEventListener("mouseenter", () => clearInterval(timer));
    ex.addEventListener("mouseleave", play);
    ex.addEventListener("focusin", () => clearInterval(timer));
    show(0);
    play();
  }

  /* Rates: show open weeks only */
  document.querySelectorAll("[data-open-toggle]").forEach((btn) => {
    const target = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => {
      const on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on));
      target.classList.toggle("only-open", on);
    });
  });

  /* Inquiry form: sends via Netlify Forms; falls back to a pre-filled email */
  document.querySelectorAll("[data-inquiry]").forEach((form) => {
    const email = form.querySelector('[name="email"]');
    const err = form.querySelector("#email-err");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!email.value || !email.checkValidity()) {
        email.setAttribute("aria-invalid", "true");
        err.textContent = "Add an email address so we can write back.";
        email.focus();
        return;
      }
      email.removeAttribute("aria-invalid");
      err.textContent = "";
      const f = form.elements;
      const body = [
        `Name: ${f.name.value || "—"}`,
        `Email: ${f.email.value}`,
        `Home: ${f.house.value}`,
        `Party size: ${f.party.value || "—"}`,
        `Preferred week: ${f.dates.value || "—"}`,
        "",
        f.message.value,
      ].join("\n");
      const mailto = () => { window.location.href =
        "mailto:tidaldecisions@gmail.com?subject=" +
        encodeURIComponent(`Week inquiry: ${f.house.value}`) +
        "&body=" + encodeURIComponent(body); };
      /* On the live site (Netlify) the inquiry is sent straight to the owners' inbox.
         Anywhere the form service isn't available, fall back to opening an email. */
      const btn = form.querySelector('[type="submit"]');
      if (btn) btn.disabled = true;
      fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
                   body: new URLSearchParams(new FormData(form)).toString() })
        .then((r) => {
          if (!r.ok) throw new Error(r.status);
          form.innerHTML = '<div class="form__thanks"><h3>Thanks, we got it!</h3><p>Bryan or Raegan will get back to you within a day. For a faster answer, call or text Bryan at <a href="tel:+14106930108">410-693-0108</a>.</p></div>';
        })
        .catch(() => { if (btn) btn.disabled = false; mailto(); });
    });
    email.addEventListener("input", () => {
      if (email.getAttribute("aria-invalid") && email.checkValidity()) {
        email.removeAttribute("aria-invalid");
        err.textContent = "";
      }
    });
  });

  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
