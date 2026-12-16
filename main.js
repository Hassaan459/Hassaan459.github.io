(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Before / after ---------- */
  const stage = document.querySelector(".compare__stage");
  const scaler = document.querySelector(".compare__scaler");
  const range = document.getElementById("compare-range");
  const compare = document.getElementById("compare");
  const tagNew = document.querySelector(".compare__tag--new");
  const tagOld = document.querySelector(".compare__tag--old");
  let introRunning = false;
  let userTouched = false;

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const narrow = w < 700;
    compare.classList.toggle("compare--narrow", narrow);
    const designW = narrow ? 600 : 1180;
    const s = w / designW;
    scaler.style.width = designW + "px";
    scaler.style.height = h / s + "px";
    scaler.style.transform = `scale(${s})`;
  }
  new ResizeObserver(fit).observe(stage);

  function setReveal(pct) {
    pct = Math.max(0, Math.min(100, pct));
    compare.style.setProperty("--reveal", pct + "%");
    range.value = Math.round(pct);
    tagNew.classList.toggle("is-hidden", pct < 22);
    tagOld.classList.toggle("is-hidden", pct > 78);
    range.setAttribute("aria-valuetext", `${Math.round(pct)}% FixForFlex`);
  }

  function stopIntro() { userTouched = true; introRunning = false; }

  range.addEventListener("input", () => { stopIntro(); setReveal(+range.value); });

  let dragging = false;
  const fromEvent = (e) => {
    const r = stage.getBoundingClientRect();
    setReveal(((e.clientX - r.left) / r.width) * 100);
  };
  stage.addEventListener("pointerdown", (e) => {
    stopIntro(); dragging = true; stage.setPointerCapture(e.pointerId); fromEvent(e);
  });
  stage.addEventListener("pointermove", (e) => { if (dragging) fromEvent(e); });
  stage.addEventListener("pointerup", () => { dragging = false; });
  stage.addEventListener("pointercancel", () => { dragging = false; });

  function intro() {
    if (reduceMotion || userTouched) { if (!userTouched) setReveal(55); return; }
    introRunning = true;
    // One sweep: the fix washes over the whole page, then settles halfway.
    const keys = [[0, 0], [1500, 100], [2400, 100], [3300, 55]];
    const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const t0 = performance.now();
    (function step(now) {
      if (!introRunning) return;
      const t = now - t0;
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
      const [ta, va] = keys[i], [tb, vb] = keys[i + 1];
      const k = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
      setReveal(va + (vb - va) * ease(k));
      if (t < keys[keys.length - 1][0]) requestAnimationFrame(step);
      else introRunning = false;
    })(t0);
  }
  setReveal(0);
  const io = new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) { io.disconnect(); setTimeout(intro, 500); }
  }, { threshold: 0.3 });
  io.observe(stage);

  /* ---------- Grade planner ---------- */
  const SCALE = [[90, "A+"], [86, "A"], [82, "A-"], [78, "B+"], [74, "B"], [70, "B-"], [66, "C+"], [62, "C"], [58, "C-"], [54, "D+"], [50, "D"], [0, "F"]];
  const gradeFor = (pct) => SCALE.find(([min]) => pct >= min)[1];
  const minFor = (g) => SCALE.find(([, name]) => name === g)[0];
  const inputs = [...document.querySelectorAll("#planner input")];
  const out = { total: p("p-total"), of: p("p-of"), grade: p("p-grade"), pct: p("p-pct"), need: p("p-need") };
  function p(id) { return document.getElementById(id); }
  const fmt = (n) => (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, "");

  function plan() {
    let got = 0, max = 0;
    const finalInput = inputs[inputs.length - 1];
    inputs.forEach((el) => {
      const m = +el.dataset.max;
      const raw = el.value.trim().replace(",", ".");
      if (raw === "") { el.removeAttribute("aria-invalid"); return; }
      const v = Number(raw);
      const bad = !isFinite(v) || v < 0 || v > m;
      el.toggleAttribute("aria-invalid", bad);
      if (bad) { el.setAttribute("aria-invalid", "true"); return; }
      got += v; max += m;
    });
    if (max === 0) {
      out.total.textContent = "0"; out.of.textContent = "/ 0"; out.grade.textContent = "–"; out.pct.textContent = "Enter a mark";
      out.need.textContent = ""; return;
    }
    const pct = (got / max) * 100;
    out.total.textContent = fmt(got);
    out.of.textContent = "/ " + max;
    out.grade.textContent = gradeFor(pct);
    out.pct.textContent = `${pct.toFixed(1)}%${max < 100 ? " so far" : ""}`;

    if (finalInput.value.trim() === "" && max === 50) {
      const needFor = (g) => minFor(g) - got; // out of 100 overall; final is 50 of it
      const a = needFor("A"), b = needFor("B");
      if (a <= 0) out.need.textContent = "You'd keep an A even with a zero in the final.";
      else if (a <= 50) out.need.textContent = `To finish with an A you need ${fmt(a)} / 50 in the final. For a B, ${fmt(Math.max(0, b))}.`;
      else if (b <= 50) out.need.textContent = `An A is out of reach this time. A B needs ${fmt(Math.max(0, b))} / 50 in the final.`;
      else out.need.textContent = "Focus on the final: every mark counts from here.";
    } else if (max === 100) {
      out.need.textContent = `Final total: ${fmt(got)} out of 100.`;
    } else {
      out.need.textContent = "";
    }
  }
  inputs.forEach((el) => el.addEventListener("input", plan));
  plan();

  /* ---------- AllClear loop ---------- */
  const loop = document.getElementById("ac-loop");
  const pauseBtn = document.getElementById("ac-pause");
  if (reduceMotion) { loop.removeAttribute("autoplay"); loop.pause(); }
  const syncPause = () => {
    const paused = loop.paused;
    pauseBtn.textContent = paused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
  };
  pauseBtn.addEventListener("click", () => { loop.paused ? loop.play() : loop.pause(); });
  loop.addEventListener("play", syncPause);
  loop.addEventListener("pause", syncPause);
  syncPause();

  /* ---------- Demo dialog ---------- */
  const dlg = document.getElementById("demo");
  const demo = document.getElementById("demo-video");
  document.getElementById("open-demo").addEventListener("click", () => {
    dlg.showModal(); loop.pause(); demo.play().catch(() => {});
  });
  document.getElementById("close-demo").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { demo.pause(); if (!reduceMotion) loop.play().catch(() => {}); });

  /* ---------- Blind zone demo ---------- */
  const svg = document.getElementById("zone-svg");
  const person = document.getElementById("zone-person");
  const rings = document.getElementById("zone-rings");
  const pathRect = document.getElementById("zone-path");
  const stateEl = document.getElementById("zone-state");
  const detailEl = document.getElementById("zone-detail");
  const zone = document.querySelector(".zone");
  const PX_PER_FT = 12, CAM = { x: 200, y: 340 }, PATH = { x1: 160, x2: 240 };
  const BOUNDS = { x1: 16, x2: 384, y1: 16, y2: 326 };
  const TIERS = [
    { name: "Stop", max: 6, color: "var(--stop)", sound: "stop" },
    { name: "Warning", max: 12, color: "var(--warning)", sound: "fast" },
    { name: "Caution", max: 25, color: "var(--caution)", sound: "slow" },
    { name: "Clear", max: Infinity, color: "var(--clear)", sound: null },
  ];
  const NS = "http://www.w3.org/2000/svg";
  const clip = document.createElementNS(NS, "clipPath");
  clip.id = "above-car";
  clip.innerHTML = '<rect x="0" y="0" width="400" height="340"/>';
  svg.querySelector("defs").appendChild(clip);
  rings.setAttribute("clip-path", "url(#above-car)");
  [[6, "var(--stop)"], [12, "var(--warning)"], [25, "var(--caution)"]].forEach(([ft, color]) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", CAM.x); c.setAttribute("cy", CAM.y); c.setAttribute("r", ft * PX_PER_FT);
    c.style.stroke = color;
    rings.appendChild(c);
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", CAM.x + 6); t.setAttribute("y", CAM.y - ft * PX_PER_FT - 6);
    t.textContent = ft + " ft";
    rings.appendChild(t);
  });

  let pos = { x: 200, y: CAM.y - 8 * PX_PER_FT };
  let current = null;

  function update() {
    pos.x = Math.max(BOUNDS.x1, Math.min(BOUNDS.x2, pos.x));
    pos.y = Math.max(BOUNDS.y1, Math.min(BOUNDS.y2, pos.y));
    person.setAttribute("transform", `translate(${pos.x} ${pos.y})`);
    const ft = Math.hypot(pos.x - CAM.x, pos.y - CAM.y) / PX_PER_FT;
    const inPath = pos.x >= PATH.x1 - 8 && pos.x <= PATH.x2 + 8;
    const tier = inPath ? TIERS.find((t) => ft < t.max) : TIERS[3];
    const where = inPath ? "in its path" : "beside its path, so no alert";
    const side = pos.x < CAM.x - 2 ? "left" : pos.x > CAM.x + 2 ? "right" : "";
    stateEl.textContent = tier.name;
    detailEl.textContent = `${Math.round(ft)} ft from the car, ${where}`;
    zone.style.setProperty("--state", tier.color);
    pathRect.style.fillOpacity = inPath ? 1 : 0.4;
    person.setAttribute("aria-valuetext", `${tier.name}. ${Math.round(ft)} feet away, ${inPath ? "in the path" : `off to the ${side}`}.`);
    if (current !== tier.sound) { current = tier.sound; sound.set(current); }
  }

  const toSvg = (e) => {
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  let drag = false;
  person.addEventListener("pointerdown", (e) => { drag = true; person.setPointerCapture(e.pointerId); e.preventDefault(); });
  person.addEventListener("pointermove", (e) => { if (!drag) return; const p2 = toSvg(e); pos = { x: p2.x, y: p2.y }; update(); });
  person.addEventListener("pointerup", () => { drag = false; });
  person.addEventListener("pointercancel", () => { drag = false; });
  // Tapping elsewhere on the view moves the person there.
  svg.addEventListener("pointerdown", (e) => {
    if (person.contains(e.target)) return;
    const p2 = toSvg(e); pos = { x: p2.x, y: p2.y }; update();
    drag = true; person.setPointerCapture(e.pointerId);
  });
  person.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 36 : 12;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!moves[e.key]) return;
    e.preventDefault();
    pos.x += moves[e.key][0]; pos.y += moves[e.key][1]; update();
  });

  /* Alert sound, off until asked for */
  const sound = (() => {
    let ctx = null, timer = null, osc = null, enabled = false, mode = null;
    const beep = (len) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 1760; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + len);
      o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + len + 0.02);
    };
    const stopAll = () => {
      clearInterval(timer); timer = null;
      if (osc) { osc.stop(); osc = null; }
    };
    const apply = () => {
      stopAll();
      if (!enabled || !mode) return;
      if (mode === "stop") {
        osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.frequency.value = 1760; g.gain.value = 0.08;
        osc.connect(g).connect(ctx.destination); osc.start();
      } else {
        const every = mode === "fast" ? 230 : 700;
        beep(0.09); timer = setInterval(() => beep(0.09), every);
      }
    };
    return {
      set(m) { mode = m; if (ctx) apply(); },
      enable(on) {
        enabled = on;
        if (on && !ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (ctx) apply();
      },
    };
  })();
  const soundBox = document.getElementById("zone-sound");
  soundBox.addEventListener("change", () => sound.enable(soundBox.checked));
  new IntersectionObserver((en) => {
    if (!en[0].isIntersecting && soundBox.checked) { soundBox.checked = false; sound.enable(false); }
  }).observe(zone);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && soundBox.checked) { soundBox.checked = false; sound.enable(false); }
  });

  update();
})();
