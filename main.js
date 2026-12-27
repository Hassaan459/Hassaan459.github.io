{
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touchUI = matchMedia("(hover: none)").matches;
  if (touchUI) {
    const rh = document.querySelector(".ringpage__hint"); if (rh) rh.textContent = "Swipe to spin. Tap a card to open it.";
    const th = document.querySelector("#tt-hint"); if (th) th.textContent = "Tap here to start";
    const zp = document.querySelectorAll(".zone__copy p")[1]; if (zp) zp.textContent = "Drag the person around the car with your finger.";
    const hw = document.querySelector("#tt-howto"); if (hw) hw.textContent = "Tap the words and start typing. The clock starts on your first letter.";
  }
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

  // Live FixForFlex numbers, refreshed by a scheduled GitHub Action (data/stats.json)
  if ($("[data-stat], [data-what-users]")) {
    fetch("data/stats.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((s) => {
      if (!s) return;
      const date = s.updated ? new Date(s.updated + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
      const vals = { users: s.usersRounded, rating: s.chrome && s.chrome.rating != null ? s.chrome.rating.toFixed(1) : null, ratings: s.chrome && s.chrome.ratings, updated: date };
      $$("[data-stat]").forEach((el) => { const v = vals[el.dataset.stat]; if (v != null && v !== "") el.textContent = v; });
      // Ring cards carry their blurb in data-what; swap the live count in there too.
      if (vals.users) $$("[data-what-users]").forEach((el) => {
        const old = el.dataset.what; el.dataset.what = old.replace(/\d[\d,]*\+/, vals.users);
        const now = $("#now-what"); if (now && now.textContent === old) now.textContent = el.dataset.what;
      });
    }).catch(() => {});
  }

  // Screenshot rails
  $$("[data-rail]").forEach((b) => b.addEventListener("click", () => {
    const rail = $("#rail");
    const card = rail.querySelector("figure");
    rail.scrollBy({ left: (+b.dataset.rail) * (card.offsetWidth + 20), behavior: reduce ? "auto" : "smooth" });
  }));
  // Only show the arrows when the screenshots don't all fit, and never on touch screens (swipe instead)
  const railEl = $("#rail"), railNav = $(".rail__nav");
  if (railEl && railNav) {
    const touch = matchMedia("(hover: none)").matches;
    const fit = () => { railNav.hidden = touch || railEl.scrollWidth <= railEl.clientWidth + 2; };
    fit(); addEventListener("resize", fit); addEventListener("load", fit);
  }

  /* ---------- Home ---------- */
  if (page === "home") {
    requestAnimationFrame(() => setTimeout(() => $(".cover").classList.add("is-in"), 60));

    // Proof strip: count up once the hero is in. FixForFlex users come live from data/stats.json.
    const counters = $$(".proof [data-count]");
    const countUp = () => counters.forEach((el) => {
      const to = +el.dataset.count;
      if (reduce) { el.textContent = to; return; }
      const t0 = performance.now(), dur = to > 20 ? 1600 : 900;
      const tick = (t) => { const k = clamp((t - t0) / dur); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); };
      el.textContent = 0; requestAnimationFrame(tick);
    });
    const usersEl = $('.proof [data-proof="users"]');
    const statsReady = fetch("data/stats.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((s) => {
      const n = s && parseInt(s.usersRounded, 10); if (n && usersEl) usersEl.dataset.count = n;
    }).catch(() => {});
    Promise.race([statsReady, new Promise((r) => setTimeout(r, 700))]).then(() => setTimeout(countUp, reduce ? 0 : 300));

    // Tagline typed out like a TypeTracker test, one slip included, with a live wpm readout.
    const line = $("#typeline"), wpmEl = $("#wpm"), accEl = $("#acc");
    if (line && !reduce) {
      const text = line.textContent;
      line.setAttribute("aria-label", text);
      line.innerHTML = "";
      const chars = [...text].map((c) => { const s = document.createElement("span"); s.className = "ch"; s.setAttribute("aria-hidden", "true"); s.textContent = c; line.append(s); return s; });
      const typoAt = text.indexOf("software") + 6; // "softwa" then a wrong key, then backspace
      let i = 0, keys = 0, bad = 0, t0 = 0, slipped = false;
      const caret = (k) => { chars.forEach((c) => c.classList.remove("caret")); if (chars[k]) chars[k].classList.add("caret"); };
      const show = () => {
        const min = (performance.now() - t0) / 60000;
        if (i > 8) wpmEl.textContent = String(Math.round(i / 5 / min)).padStart(3, "0");
        accEl.textContent = Math.round(((keys - bad) / Math.max(1, keys)) * 100) + "%";
      };
      const step = () => {
        if (i === typoAt && !slipped) {
          slipped = true; keys++; bad++;
          const c = chars[i]; const real = c.textContent; c.textContent = "e"; c.classList.add("bad"); caret(i + 1); show();
          setTimeout(() => { c.textContent = real; c.classList.remove("bad"); caret(i); setTimeout(step, 140); }, 320);
          return;
        }
        chars[i].classList.add("on"); i++; keys++; caret(i); show();
        if (i >= chars.length) { line.classList.add("done"); const end = document.createElement("span"); end.className = "ch on caret"; line.append(end); return; }
        const c = text[i - 1];
        setTimeout(step, 55 + Math.random() * 60 + (c === " " ? 50 : 0) + (c === "," ? 120 : 0));
      };
      caret(0);
      setTimeout(() => { t0 = performance.now(); step(); }, 1100);
    }
  }

  /* ---------- Projects ring ---------- */
  if (page === "projects") {
    const stage = $("#stage"), ring = $("#ring");
    const cards = $$(".card", ring);
    const N = cards.length, step = 360 / N;
    let R = 0, rot = 0, vel = 0, target = null, hover = false, drag = null, moved = 0, front = -1;
    const auto = reduce ? 0 : 7; // degrees per second

    const layout = () => {
      const cw = Math.min(560, innerWidth * (innerWidth < 640 ? .72 : .42), (innerHeight - 490) * 1.45);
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
    // Mouse wheel over the ring turns it one card per notch instead of scrolling the page
    let wheelAcc = 0, wheelAt = 0;
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      hover = true;
      wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const now = performance.now();
      if (Math.abs(wheelAcc) < 40 || now - wheelAt < 260) return;
      const dir = Math.sign(wheelAcc);
      wheelAcc = 0; wheelAt = now;
      const from = target !== null ? Math.round(-target / step) : front;
      goTo(((from + dir) % N + N) % N);
    }, { passive: false });
    addEventListener("resize", layout);
    layout(); render();
    requestAnimationFrame(tick);
  }

  /* ---------- FixForFlex: the glow-up ---------- */
  if (page === "fixforflex") {
    const glow = $("#glow"), steps = $$(".step"), hero = $("#glow-top");
    requestAnimationFrame(() => setTimeout(() => glow.classList.add("is-in"), 60));
    const frame = () => {
      const p = progress(glow);
      const st = glow.style;
      // 1. Title alone, then it recedes and the page comes up
      const t = ease(range(p, .01, .12));
      st.setProperty("--tio", 1 - t);
      st.setProperty("--tis", lerp(1, 1.3, t));
      hero.inert = t > .9;
      st.setProperty("--sto", ease(range(p, .08, .2)));
      // 2. A lime line sweeps across and repaints FLEX into FixForFlex
      const x = ease(range(p, .38, .68));
      st.setProperty("--x", (x * 100).toFixed(2) + "%");
      st.setProperty("--so", x > 0 && x < 1 ? 1 : 0);
      // 3. Captions sit beside the screen, never on it
      const q = Math.max(p, .0001);
      steps.forEach((el) => el.classList.toggle("is-on", q > +el.dataset.in && q <= +el.dataset.out));
      st.setProperty("--overview", ease(range(p, .70, .80)));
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
    let userPaused = false, wantPlay = false;
    requestAnimationFrame(() => setTimeout(() => film.classList.add("is-in"), 60));
    const setPlaying = (on) => {
      if (on === wantPlay) return;
      wantPlay = on;
      if (on && !userPaused) loop.play().catch(() => {}); else if (!on) loop.pause();
    };
    const filmFrame = () => {
      const p = progress(film);
      const st = film.style;
      // 1. Title alone, then it recedes
      const t = range(p, .01, .13);
      st.setProperty("--tio", 1 - ease(t));
      st.setProperty("--tis", lerp(1, 1.35, ease(t)));
      // 2. Footage grows from a card to full screen and starts playing
      const v = ease(range(p, .1, .42));
      st.setProperty("--vo", range(p, .09, .17));
      st.setProperty("--ciy", lerp(30, 0, v) + "%");
      st.setProperty("--cix", lerp(30, 0, v) + "%");
      st.setProperty("--cr", lerp(24, 0, v) + "px");
      st.setProperty("--vs", lerp(1.15, 1, v));
      setPlaying(p > .08 && film.getBoundingClientRect().bottom > 0);
      // 3. Footage fades back, details come up over it
      const f = ease(range(p, .5, .64));
      st.setProperty("--vb", lerp(1, .32, f));
      st.setProperty("--vsat", lerp(1, .6, f));
      st.setProperty("--so", f);
      st.setProperty("--to", range(p, .58, .7));
      st.setProperty("--to2", range(p, .64, .76));
      st.setProperty("--to3", range(p, .7, .82));
      if (p < .62) text.setAttribute("inert", ""); else text.removeAttribute("inert");
      requestAnimationFrame(filmFrame);
    };
    if (!reduce) requestAnimationFrame(filmFrame);

    const sync = () => { pauseBtn.textContent = loop.paused ? "Play footage" : "Pause footage"; pauseBtn.setAttribute("aria-pressed", String(loop.paused)); };
    pauseBtn.addEventListener("click", () => { userPaused = !loop.paused; if (loop.paused) loop.play().catch(() => {}); else loop.pause(); });
    loop.addEventListener("play", sync); loop.addEventListener("pause", sync); sync();

    const dlg = $("#demo"), demo = $("#demo-video");
    $("#open-demo").addEventListener("click", () => { dlg.showModal(); loop.pause(); demo.play().catch(() => {}); });
    $("#close-demo").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { demo.pause(); if (wantPlay && !userPaused) loop.play().catch(() => {}); });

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

  /* ---------- TypeTracker: 15-second trial ---------- */
  if ($("#tt-box")) {
    const WORDS = ("the be of and a to in he have it that for they with as not on she at by this we you do but from or which one would all will there say who make when can more if no man out other so what time up go about than into could state only new year some take come these know see use get like then first any work now may such give over think most even find day also after way many must look before great back through long where much should well people down own just because good each those feel seem how high too place little world very still nation hand old life tell write become here show house both between need mean call develop under last right move thing general school never same another begin while number part turn real leave might want point form off child few small since against ask late home interest large person end open public follow during present without again hold govern around possible head consider word program problem however lead system set order eye plan run keep face fact group play stand increase early course change help line").split(" ");
    const LEVELS = [[110, "Elite", "#ff6e9c"], [90, "Pro", "#b388ff"], [70, "Advanced", "#4fc3f7"], [50, "Good", "#a8dc6f"], [40, "Average", "#fbbc04"], [20, "Below Average", "#f28b82"], [0, "Beginner", "#9aa0a6"]];
    const trial = $(".trial"), box = $("#tt-box"), wordsEl = $("#tt-words"), input = $("#tt-input");
    const timeEl = $("#tt-time"), liveEl = $("#tt-live"), result = $("#tt-result");
    const DURATION = 15;
    let words, typed, idx, start, timer, done, keys, misses;

    const pick = () => Array.from({ length: 70 }, () => WORDS[Math.floor(Math.random() * WORDS.length)]);
    const render = () => {
      wordsEl.innerHTML = words.map((w, i) => {
        const t = typed[i] || "", cur = i === idx;
        let html = "";
        for (let k = 0; k < Math.max(w.length, t.length); k++) {
          const ch = k < w.length ? w[k] : t[k];
          let cls = k >= w.length ? "extra" : k < t.length ? (t[k] === w[k] ? "ok" : "bad") : "";
          if (cur && k === t.length) cls += " caret";
          html += `<span class="${cls.trim()}">${ch}</span>`;
        }
        if (cur && t.length >= w.length) html = html.replace(/<span class="([^"]*)">([^<]*)<\/span>$/, '<span class="$1 caret after">$2</span>');
        const miss = i < idx && t !== w ? " miss" : "";
        return `<span class="w${miss}">${html}</span>`;
      }).join("");
      const curEl = wordsEl.children[idx];
      if (curEl) {
        const lineH = curEl.offsetHeight;
        const top = curEl.offsetTop;
        wordsEl.style.transform = `translateY(${-Math.max(0, top - lineH)}px)`;
      }
    };
    const stats = (elapsed) => {
      let chars = 0;
      for (let i = 0; i < idx; i++) if (typed[i] === words[i]) chars += words[i].length + 1;
      const cur = typed[idx] || "";
      if (cur && words[idx].startsWith(cur)) chars += cur.length;
      return Math.round(chars / 5 / (elapsed / 60));
    };
    const reset = () => {
      clearInterval(timer);
      words = pick(); typed = [""]; idx = 0; start = 0; done = false; keys = { ok: 0, all: 0 }; misses = {};
      timeEl.textContent = DURATION; liveEl.textContent = "0";
      result.hidden = true; input.value = ""; input.disabled = false; $("#tt-hint").textContent = touchUI ? "Tap here to start" : "Click here to start";
      trial.classList.remove("is-typing");
      render();
    };
    const finish = () => {
      done = true; clearInterval(timer); input.disabled = true; trial.classList.remove("is-typing");
      const wpm = stats(DURATION);
      const acc = keys.all ? Math.round(keys.ok / keys.all * 100) : 0;
      const lv = LEVELS.find(([min]) => wpm >= min);
      $("#tt-wpm").textContent = wpm;
      $("#tt-acc").textContent = acc + "%";
      const lvEl = $("#tt-level"); lvEl.textContent = lv[1]; lvEl.style.setProperty("--c", lv[2]);
      const weak = Object.entries(misses).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k.toUpperCase());
      $("#tt-weak").textContent = weak.length ? weak.join(" ") : "None";
      result.hidden = false; $("#tt-hint").textContent = "Press Restart to go again";
      liveEl.textContent = wpm; timeEl.textContent = 0;
    };
    input.addEventListener("input", () => {
      if (done) return;
      if (!start) {
        start = performance.now(); trial.classList.add("is-typing");
        timer = setInterval(() => {
          const el = (performance.now() - start) / 1000;
          timeEl.textContent = Math.max(0, Math.ceil(DURATION - el));
          liveEl.textContent = el < 2 ? "0" : stats(el);
          if (el >= DURATION) finish();
        }, 100);
      }
      // Phone keyboards can insert a whole word (or several) at once, so split on spaces
      const v = input.value;
      const parts = v.split(/\s+/);
      const endsSpace = /\s$/.test(v);
      const partial = endsSpace ? "" : parts.pop();
      const complete = parts.filter(Boolean);
      let prev = typed[idx] || "";
      const count = (s) => {
        for (let k = prev.length; k < s.length; k++) {
          const want = words[idx][k];
          keys.all++;
          if (s[k] === want) keys.ok++; else if (want) misses[want] = (misses[want] || 0) + 1;
        }
      };
      for (const w of complete) {
        if (idx >= words.length - 1) break;
        count(w); typed[idx] = w; idx++; typed[idx] = ""; prev = "";
        keys.all++; keys.ok++;
      }
      count(partial);
      typed[idx] = partial;
      if (input.value !== partial) input.value = partial;
      render();
    });
    input.addEventListener("focus", () => trial.classList.add("is-focus"));
    input.addEventListener("blur", () => trial.classList.remove("is-focus"));
    $("#tt-restart").addEventListener("click", () => { reset(); input.focus(); });
    reset();
  }

  /* ---------- CodeCity: load the live city on request ---------- */
  if ($("#cc-load")) {
    // A phone screen is too small for the app inside a frame: open it full screen instead
    const small = matchMedia("(max-width: 700px)");
    const label = () => { $("#cc-load").firstChild.textContent = small.matches ? "Open the live city " : "Load the live city "; };
    label(); small.addEventListener("change", label);
    $("#cc-load").addEventListener("click", () => {
      if (small.matches) { location.href = "https://hassaan459.github.io/codecity/?repo=pallets/flask"; return; }
      const f = document.createElement("iframe");
      f.src = "https://hassaan459.github.io/codecity/?repo=pallets/flask";
      f.title = "CodeCity, showing pallets/flask as a 3D city";
      f.allow = "fullscreen";
      $("#cc-live").replaceChildren(f);
      f.focus();
    });
  }
}
