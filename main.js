{
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const page = document.body.dataset.page;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const range = (p, a, b) => clamp((p - a) / (b - a));
  // Progress of the page through a tall pinned section: 0 at its top, 1 when its end reaches the bottom.
  const progress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  };

  /* ---------- Shared ---------- */
  const top = $(".top");
  const onScrollTop = () => top && top.classList.toggle("is-solid", scrollY > 40);
  addEventListener("scroll", onScrollTop, { passive: true });
  onScrollTop();

  const riseObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); riseObs.unobserve(e.target); } });
  }, { threshold: 0.15 });
  $$(".rise").forEach((el) => riseObs.observe(el));

  // Live FixForFlex numbers, refreshed daily by a GitHub Action (data/stats.json)
  if ($("[data-stat]")) {
    fetch("data/stats.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((s) => {
      if (!s) return;
      const date = s.updated ? new Date(s.updated + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
      const vals = { users: s.usersRounded, rating: s.chrome && s.chrome.rating != null ? s.chrome.rating.toFixed(1) : null, ratings: s.chrome && s.chrome.ratings, updated: date };
      $$("[data-stat]").forEach((el) => { const v = vals[el.dataset.stat]; if (v != null && v !== "") el.textContent = v; });
    }).catch(() => {});
  }

  // Screenshot rails
  $$("[data-rail]").forEach((b) => b.addEventListener("click", () => {
    const rail = $("#rail");
    const card = rail.querySelector("figure");
    rail.scrollBy({ left: (+b.dataset.rail) * (card.offsetWidth + 20), behavior: reduce ? "auto" : "smooth" });
  }));

  /* ---------- Home ---------- */
  if (page === "home") {
    requestAnimationFrame(() => setTimeout(() => $(".hero").classList.add("is-in"), 60));
    const peek = $("#peek");
    const imgs = $$("img", peek);
    let tx = 0, ty = 0, x = 0, y = 0, on = false, running = false;
    const loop = () => {
      x = lerp(x, tx, .16); y = lerp(y, ty, .16);
      peek.style.transform = `translate(${x - 200}px, ${y - 125}px) rotate(${clamp((tx - x) * .04, -6, 6)}deg)`;
      if (on || Math.abs(tx - x) > .5) requestAnimationFrame(loop); else running = false;
    };
    $$(".work__row").forEach((row) => {
      row.addEventListener("mouseenter", (e) => {
        imgs.forEach((im, i) => im.classList.toggle("is-on", i === +row.dataset.peek));
        if (!on) { x = tx = e.clientX; y = ty = e.clientY; }
        on = true; peek.classList.add("is-on");
        if (!running) { running = true; requestAnimationFrame(loop); }
      });
      row.addEventListener("mouseleave", () => { on = false; peek.classList.remove("is-on"); });
    });
    addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  }

  /* ---------- Projects ring ---------- */
  if (page === "projects") {
    const stage = $("#stage"), ring = $("#ring");
    const cards = $$(".card", ring);
    const N = cards.length, step = 360 / N;
    let R = 0, rot = 0, vel = 0, target = null, hover = false, drag = null, moved = 0, front = -1;
    const auto = reduce ? 0 : 7; // degrees per second

    const layout = () => {
      const cw = Math.min(560, innerWidth * (innerWidth < 640 ? .72 : .42), (innerHeight - 330) * 1.45);
      ring.style.setProperty("--cw", cw + "px");
      R = Math.max(cw * .78, (cw / 2) / Math.tan(Math.PI / N) + 40);
      cards.forEach((c, i) => { c.dataset.base = i * step; });
    };
    const norm = (a) => ((a % 360) + 540) % 360 - 180;
    const render = () => {
      ring.style.transform = `translateZ(${-R}px) rotateY(${rot}deg)`;
      let best = 0, bestF = -2;
      cards.forEach((c, i) => {
        const a = norm(i * step + rot);
        const f = Math.cos(a * Math.PI / 180);
        c.style.transform = `rotateY(${i * step}deg) translateZ(${R}px)`;
        c.style.setProperty("--b", (.3 + .7 * clamp(f)).toFixed(3)); // filter on the faces, not the card, keeps 3D intact
        c.style.zIndex = Math.round(f * 100) + 100;
        c.style.pointerEvents = f > .6 ? "auto" : "none";
        c.tabIndex = 0;
        if (f > bestF) { bestF = f; best = i; }
      });
      if (best !== front) {
        front = best;
        const c = cards[best];
        $("#now-title").textContent = c.dataset.title;
        $("#now-what").textContent = c.dataset.what;
        const open = $("#now-open");
        open.href = c.getAttribute("href");
        open.textContent = "Open " + c.dataset.title;
      }
    };
    const goTo = (i) => {
      // shortest rotation that brings card i to the front
      const want = -i * step;
      target = rot + norm(want - rot);
    };
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (drag) { /* position set by pointer */ }
      else if (target !== null) {
        rot = lerp(rot, target, reduce ? 1 : clamp(dt * 7));
        if (Math.abs(target - rot) < .05) { rot = target; target = null; }
      } else {
        const want = hover ? 0 : auto;
        vel = lerp(vel, want, clamp(dt * (Math.abs(vel) > auto ? 1.6 : 3)));
        rot += vel * dt;
      }
      render();
      requestAnimationFrame(tick);
    };

    stage.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
    stage.addEventListener("pointerleave", () => { hover = false; });
    stage.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, rot, t: performance.now(), lastX: e.clientX };
      moved = 0; target = null;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("is-drag");
    });
    stage.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      moved = Math.max(moved, Math.abs(dx));
      const now = performance.now();
      const inst = (e.clientX - drag.lastX) * .3 / Math.max(.001, (now - drag.t) / 1000);
      vel = lerp(vel, inst, .4);
      drag.lastX = e.clientX; drag.t = now;
      rot = drag.rot + dx * .3;
    });
    const end = (e) => {
      if (!drag) return;
      stage.classList.remove("is-drag");
      if (moved < 6) {
        // a tap: open the card under the pointer
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const card = el && el.closest(".card");
        drag = null;
        if (card) location.href = card.getAttribute("href");
        return;
      }
      drag = null;
      vel = clamp(vel, -260, 260);
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", () => { drag = null; stage.classList.remove("is-drag"); });
    cards.forEach((c, i) => {
      c.addEventListener("click", (e) => { if (e.detail > 0) e.preventDefault(); }); // pointer taps navigate on pointerup; keyboard and screen-reader clicks pass through
      c.addEventListener("focus", () => { hover = true; goTo(i); });
      c.addEventListener("blur", () => { hover = false; });
    });
    $("#ring-prev").addEventListener("click", () => { hover = true; goTo((front - 1 + N) % N); });
    $("#ring-next").addEventListener("click", () => { hover = true; goTo((front + 1) % N); });
    addEventListener("keydown", (e) => {
      if (e.target.closest("input, textarea")) return;
      if (e.key === "ArrowLeft") { hover = true; goTo((front - 1 + N) % N); }
      if (e.key === "ArrowRight") { hover = true; goTo((front + 1) % N); }
    });
    addEventListener("resize", layout);
    layout(); render();
    requestAnimationFrame(tick);
  }

  /* ---------- FixForFlex: the glow-up ---------- */
  if (page === "fixforflex") {
    const glow = $("#glow"), plane = $("#plane"), tilesEl = $("#tiles"), after = $("#plane-after"), heroTop = $("#glow-top");
    const caps = $$(".cap");
    const C = 12, Rw = 6;
    const tiles = [];
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      const t = document.createElement("div");
      t.className = "tile";
      t.style.left = (i / C * 100) + "%"; t.style.top = (j / Rw * 100) + "%";
      t.style.width = (100 / C + .05) + "%"; t.style.height = (100 / Rw + .05) + "%";
      t.style.backgroundSize = `${C * 100}% ${Rw * 100}%`;
      t.style.backgroundPosition = `${i / (C - 1) * 100}% ${j / (Rw - 1) * 100}%`;
      const cx = (i + .5) / C - .52, cy = (j + .5) / Rw - .55;
      const d = Math.hypot(cx, cy);
      const ang = Math.atan2(cy, cx) + (Math.random() - .5) * .9;
      const force = 500 + Math.random() * 900;
      tiles.push({ el: t, dx: Math.cos(ang) * force, dy: Math.sin(ang) * force + 200 * Math.random(), dz: 300 + Math.random() * 1100,
        rx: (Math.random() - .5) * 540, ry: (Math.random() - .5) * 540, rz: (Math.random() - .5) * 240, delay: d * .55 + Math.random() * .08 });
      tilesEl.appendChild(t);
    }
    let mx = 0, my = 0, sx = 0, sy = 0;
    addEventListener("mousemove", (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

    const frame = () => {
      const p = reduce ? 1 : progress(glow);
      sx = lerp(sx, mx, .06); sy = lerp(sy, my, .06);
      // 1. tilted slab rises to face the viewer
      const a = ease(range(p, 0, .18));
      const rx = lerp(58, 0, a) - sy * 6, rz = lerp(-10, 0, a), ry = sx * 8;
      const ty = lerp(30, 0, a), sc = lerp(.72, 1, a) + range(p, .18, .5) * .04;
      plane.style.transform = `translateY(${ty}vh) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`;
      heroTop.style.opacity = 1 - range(p, .02, .12);
      heroTop.style.transform = `translateY(${-range(p, 0, .14) * 60}px)`;
      // 2. shatter
      const s = range(p, .5, .82);
      for (const t of tiles) {
        const k = ease(clamp((s - t.delay * .5) / .5));
        const crack = s > 0 ? .985 : 1;
        t.el.style.transform = k === 0 ? (s > 0 ? `scale(${crack})` : "") :
          `translate3d(${t.dx * k}px, ${t.dy * k}px, ${t.dz * k}px) rotateX(${t.rx * k}deg) rotateY(${t.ry * k}deg) rotateZ(${t.rz * k}deg) scale(${crack})`;
        t.el.style.opacity = 1 - clamp(k * 1.4 - .4);
      }
      after.style.opacity = range(s, .1, .6);
      // light shifts from FLEX blue to FixForFlex lime
      const lk = range(s, .2, .9);
      plane.style.setProperty("--glow-c", `rgba(${Math.round(lerp(63, 166, lk))}, ${Math.round(lerp(81, 206, lk))}, ${Math.round(lerp(181, 57, lk))}, ${lerp(.5, .42, lk)})`);
      plane.style.setProperty("--glow-o", (lerp(.55, 1, lk)).toFixed(3));
      caps.forEach((c) => c.classList.toggle("is-on", p >= +c.dataset.in && p < +c.dataset.out));
      requestAnimationFrame(frame);
    };
    if (!reduce) requestAnimationFrame(frame);
  }

  /* ---------- Grade planner ---------- */
  if ($("#planner")) {
    const SCALE = [[90, "A+"], [86, "A"], [82, "A-"], [78, "B+"], [74, "B"], [70, "B-"], [66, "C+"], [62, "C"], [58, "C-"], [54, "D+"], [50, "D"], [0, "F"]];
    const gradeFor = (pct) => SCALE.find(([min]) => pct >= min)[1];
    const minFor = (g) => SCALE.find(([, n]) => n === g)[0];
    const inputs = $$("#planner input");
    const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, "");
    const plan = () => {
      let got = 0, max = 0;
      const fin = inputs[inputs.length - 1];
      inputs.forEach((el) => {
        const m = +el.dataset.max, raw = el.value.trim().replace(",", ".");
        if (raw === "") { el.removeAttribute("aria-invalid"); return; }
        const v = Number(raw), bad = !isFinite(v) || v < 0 || v > m;
        if (bad) { el.setAttribute("aria-invalid", "true"); return; }
        el.removeAttribute("aria-invalid");
        got += v; max += m;
      });
      if (!max) { $("#p-total").textContent = "0"; $("#p-of").textContent = "/ 0"; $("#p-grade").textContent = "–"; $("#p-pct").textContent = "Enter a mark"; $("#p-need").textContent = ""; return; }
      const pct = got / max * 100;
      $("#p-total").textContent = fmt(got);
      $("#p-of").textContent = "/ " + max;
      $("#p-grade").textContent = gradeFor(pct);
      $("#p-pct").textContent = pct.toFixed(1) + "%" + (max < 100 ? " so far" : "");
      const need = $("#p-need");
      if (fin.value.trim() === "" && max === 50) {
        const a = minFor("A") - got, b = minFor("B") - got;
        if (a <= 0) need.textContent = "You'd keep an A even with a zero in the final.";
        else if (a <= 50) need.textContent = `For an A you need ${fmt(a)} / 50 in the final. For a B, ${fmt(Math.max(0, b))}.`;
        else if (b <= 50) need.textContent = `An A is out of reach this time. A B needs ${fmt(Math.max(0, b))} / 50 in the final.`;
        else need.textContent = "Every mark in the final counts from here.";
      } else need.textContent = max === 100 ? `Final total: ${fmt(got)} out of 100.` : "";
    };
    inputs.forEach((el) => el.addEventListener("input", plan));
    plan();
  }

  /* ---------- AllClear ---------- */
  if (page === "allclear") {
    const film = $("#film"), text = $("#film-text");
    const loop = $("#ac-loop"), pauseBtn = $("#ac-pause");
    if (reduce) { loop.removeAttribute("autoplay"); loop.pause(); }
    const filmFrame = () => {
      const p = progress(film);
      const a = ease(range(p, 0, .55));
      const st = film.style;
      st.setProperty("--ciy", lerp(24, 0, a) + "%");
      st.setProperty("--cix", lerp(24, 0, a) + "%");
      st.setProperty("--cr", lerp(18, 0, a) + "px");
      st.setProperty("--vs", lerp(1.12, 1, a));
      st.setProperty("--io", 1 - range(p, 0, .2));
      st.setProperty("--so", range(p, .45, .7));
      const to = range(p, .55, .78);
      st.setProperty("--to", to);
      if (to < .05) text.setAttribute("inert", ""); else text.removeAttribute("inert");
      requestAnimationFrame(filmFrame);
    };
    if (!reduce) requestAnimationFrame(filmFrame);

    const sync = () => { pauseBtn.textContent = loop.paused ? "Play" : "Pause"; pauseBtn.setAttribute("aria-pressed", String(loop.paused)); };
    pauseBtn.addEventListener("click", () => (loop.paused ? loop.play() : loop.pause()));
    loop.addEventListener("play", sync); loop.addEventListener("pause", sync); sync();

    const dlg = $("#demo"), demo = $("#demo-video");
    $("#open-demo").addEventListener("click", () => { dlg.showModal(); loop.pause(); demo.play().catch(() => {}); });
    $("#close-demo").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { demo.pause(); if (!reduce) loop.play().catch(() => {}); });

    // 10 / 10 counts up once
    const scoreN = $("#score-n");
    const so = new IntersectionObserver((en) => {
      if (!en[0].isIntersecting) return;
      so.disconnect();
      if (reduce) return;
      const t0 = performance.now();
      const run = (now) => { const k = clamp((now - t0) / 1200); scoreN.textContent = Math.round(ease(k) * 10); if (k < 1) requestAnimationFrame(run); };
      requestAnimationFrame(run);
    }, { threshold: .6 });
    so.observe($("#score"));

    // Blind-zone diagram
    const svg = $("#zone-svg"), person = $("#zone-person"), rings = $("#zone-rings"), pathRect = $("#zone-path");
    const stateEl = $("#zone-state"), detailEl = $("#zone-detail"), zone = $(".zone");
    const PX = 12, CAM = { x: 200, y: 340 }, PATH = { x1: 160, x2: 240 }, B = { x1: 16, x2: 384, y1: 16, y2: 326 };
    const TIERS = [
      { name: "Stop", max: 6, color: "var(--stop)", sound: "stop" },
      { name: "Warning", max: 12, color: "var(--warning)", sound: "fast" },
      { name: "Caution", max: 25, color: "var(--caution)", sound: "slow" },
      { name: "Clear", max: Infinity, color: "var(--clear)", sound: null },
    ];
    const NS = "http://www.w3.org/2000/svg";
    const clip = document.createElementNS(NS, "clipPath");
    clip.id = "above-car"; clip.innerHTML = '<rect x="0" y="0" width="400" height="340"/>';
    svg.querySelector("defs").appendChild(clip);
    rings.setAttribute("clip-path", "url(#above-car)");
    [[6, "var(--stop)"], [12, "var(--warning)"], [25, "var(--caution)"]].forEach(([ft, color]) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", CAM.x); c.setAttribute("cy", CAM.y); c.setAttribute("r", ft * PX); c.style.stroke = color;
      const t = document.createElementNS(NS, "text");
      t.setAttribute("x", CAM.x + 6); t.setAttribute("y", CAM.y - ft * PX - 6); t.textContent = ft + " ft";
      rings.append(c, t);
    });

    const sound = (() => {
      let ctx = null, timer = null, osc = null, enabled = false, mode = null;
      const beep = (len) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 1760;
        g.gain.setValueAtTime(.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.12, ctx.currentTime + .01);
        g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + len);
        o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + len + .02);
      };
      const stopAll = () => { clearInterval(timer); timer = null; if (osc) { osc.stop(); osc = null; } };
      const apply = () => {
        stopAll();
        if (!enabled || !mode) return;
        if (mode === "stop") { osc = ctx.createOscillator(); const g = ctx.createGain(); osc.frequency.value = 1760; g.gain.value = .08; osc.connect(g).connect(ctx.destination); osc.start(); }
        else { const every = mode === "fast" ? 230 : 700; beep(.09); timer = setInterval(() => beep(.09), every); }
      };
      return {
        set(m) { mode = m; if (ctx) apply(); },
        enable(on) { enabled = on; if (on && !ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx) apply(); },
      };
    })();

    let pos = { x: 200, y: CAM.y - 8 * PX }, current;
    const update = () => {
      pos.x = clamp(pos.x, B.x1, B.x2); pos.y = clamp(pos.y, B.y1, B.y2);
      person.setAttribute("transform", `translate(${pos.x} ${pos.y})`);
      const ft = Math.hypot(pos.x - CAM.x, pos.y - CAM.y) / PX;
      const inPath = pos.x >= PATH.x1 - 8 && pos.x <= PATH.x2 + 8;
      const tier = inPath ? TIERS.find((t) => ft < t.max) : TIERS[3];
      stateEl.textContent = tier.name;
      detailEl.textContent = `${Math.round(ft)} ft from the car, ${inPath ? "in its path" : "beside its path, so no alert"}`;
      zone.style.setProperty("--state", tier.color);
      pathRect.style.fillOpacity = inPath ? 1 : .4;
      person.setAttribute("aria-valuetext", `${tier.name}. ${Math.round(ft)} feet away, ${inPath ? "in the path" : "off to the " + (pos.x < CAM.x ? "left" : "right")}.`);
      if (current !== tier.sound) { current = tier.sound; sound.set(current); }
    };
    const toSvg = (e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
    let dragging = false;
    svg.addEventListener("pointerdown", (e) => { const p2 = toSvg(e); pos = { x: p2.x, y: p2.y }; update(); dragging = true; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
    svg.addEventListener("pointermove", (e) => { if (!dragging) return; const p2 = toSvg(e); pos = { x: p2.x, y: p2.y }; update(); });
    svg.addEventListener("pointerup", () => { dragging = false; });
    svg.addEventListener("pointercancel", () => { dragging = false; });
    person.addEventListener("keydown", (e) => {
      const st = e.shiftKey ? 36 : 12;
      const m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (!m) return;
      e.preventDefault(); pos.x += m[0]; pos.y += m[1]; update();
    });
    const box = $("#zone-sound");
    box.addEventListener("change", () => sound.enable(box.checked));
    new IntersectionObserver((en) => { if (!en[0].isIntersecting && box.checked) { box.checked = false; sound.enable(false); } }).observe(zone);
    document.addEventListener("visibilitychange", () => { if (document.hidden && box.checked) { box.checked = false; sound.enable(false); } });
    update();
  }

  /* ---------- TypeTracker deck ---------- */
  if (page === "typetracker" && !reduce) {
    const deck = $("#deck"), imgs = $$("#deck-screens img"), steps = $$(".deck__step");
    const N = imgs.length;
    $(".deck__frame").style.overflow = "hidden";
    const frame = () => {
      const t = progress(deck) * (N - 1) * 1.15;
      imgs.forEach((im, k) => {
        const enter = k === 0 ? 1 : ease(clamp(t - (k - 1)));
        const depth = clamp(t - k, 0, N);
        const sc = 1 - Math.min(depth, 2) * .06;
        im.style.transform = `translateY(${(1 - enter) * 110}vh) scale(${sc})`;
        im.style.filter = `brightness(${1 - Math.min(depth, 2) * .3})`;
      });
      const active = clamp(Math.round(t), 0, N - 1);
      steps.forEach((s, i) => s.classList.toggle("is-on", i === active));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
