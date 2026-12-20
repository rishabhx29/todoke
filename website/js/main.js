/* Todoke landing motion.
   Timings are the ones measured on the reference:
   power3.out 0.8s, stagger 0.06, letters from y -16,
   sections rise 28px, swaps are 0.6s power3.inOut,
   the step panel uses back.out(1.8) / 0.5s in and 0.3s out,
   cards take a turn every 2.6s, the product floats on sine.inOut over 8s.
   Lenis eases the wheel. Three.js draws the packet field. */

import Lenis from "../vendor/lenis/lenis.mjs";

document.documentElement.classList.add("js");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const forced = new URLSearchParams(location.search).has("motion");
const automated = (navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent)) && !forced;
const motion = !reduced && !automated && window.gsap;
const gsap = window.gsap;

const year = document.getElementById("year");
if (year) year.textContent = String(new Date().getFullYear());

const IN = { duration: 0.8, ease: "power3.out" };
const SWAP = { duration: 0.6, ease: "power3.inOut" };

/* ---------------------------------------------------------------- smooth scroll */
let lenis = null;
if (motion) {
  lenis = new Lenis({
    duration: 1.05,
    easing: (t) => 1 - Math.pow(1 - t, 3),
    smoothWheel: true,
    smoothTouch: false,
  });
  lenis.on("scroll", ({ scroll }) => {
    document.documentElement.classList.toggle("is-scrolled", scroll > 60);
  });
  gsap.ticker.add((time) => { lenis.raf(time * 1000); });
  gsap.ticker.lagSmoothing(0);

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href");
    if (!id || id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    event.preventDefault();
    const pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--scroll-pad")) || 88;
    lenis.scrollTo(el, { offset: -pad });
  });
}

/* ---------------------------------------------------------------- packet field */
const dots = document.getElementById("dots");
function webglOK() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}
function drawStatic(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const hash = (c, r) => {
    let n = Math.imul(c, 374761393) + Math.imul(r, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w < 2 || h < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const gap = w < 700 ? 16 : 13;
    const cols = Math.ceil(w / gap);
    const rows = Math.ceil(h / gap);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * gap + gap * 0.5;
        const y = r * gap + gap * 0.5;
        const nx = x / w;
        const ny = y / h;
        const left = Math.exp(-((nx - 0.04) ** 2) / 0.012 - ((ny - 0.4) ** 2) / 0.09);
        const right = Math.exp(-((nx - 0.96) ** 2) / 0.012 - ((ny - 0.62) ** 2) / 0.09);
        const bridge = Math.exp(-((ny - 0.5) ** 2) / 0.0032) * Math.exp(-((nx - 0.5) ** 2) / 0.055);
        const clear = Math.exp(-((nx - 0.5) ** 2) / 0.09) * Math.exp(-((ny - 0.4) ** 2) / 0.055);
        const density = Math.max(0, left * 0.92 + right * 0.92 + bridge * 0.55 - clear * 1.35);
        if (hash(c, r) > density) continue;
        const onBridge = bridge > left && bridge > right;
        ctx.fillStyle = onBridge ? "rgba(242,107,74,0.9)" : "rgba(20,20,20,0.45)";
        ctx.beginPath();
        ctx.arc(x, y, onBridge ? 1.7 : 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  draw();
  if ("ResizeObserver" in window) new ResizeObserver(draw).observe(canvas.parentElement || canvas);
  else window.addEventListener("resize", draw, { passive: true });
}
if (dots) {
  if (motion && webglOK()) {
    import("./field.js").then((mod) => mod.start(dots)).catch(() => drawStatic(dots));
  } else {
    drawStatic(dots);
  }
}

/* ---------------------------------------------------------------- hero intro */
const h1 = document.getElementById("hero-h");
const shotImg = document.querySelector(".shot img");
if (motion && h1) {
  const text = h1.textContent.trim();
  h1.setAttribute("aria-label", text);
  h1.replaceChildren();
  const chars = [...text].map((ch) => {
    const span = document.createElement("span");
    span.className = "ch";
    span.setAttribute("aria-hidden", "true");
    span.textContent = ch;
    h1.append(span);
    return span;
  });
  const lede = document.querySelector(".hero__lede");
  const quiet = document.querySelector(".hero__quiet");
  const cta = document.querySelector(".hero__cta");
  gsap.set(chars, { opacity: 0, y: -16 });
  gsap.set([lede, quiet, cta], { opacity: 0, y: 28 });
  if (shotImg) gsap.set(shotImg, { opacity: 0, y: 28 });
  const tl = gsap.timeline();
  tl.to(chars, { opacity: 1, y: 0, ...IN, stagger: { each: 0.06, from: "end" } }, 0.3);
  tl.to(lede, { opacity: 1, y: 0, ...IN }, 0.55);
  tl.to([quiet, cta], { opacity: 1, y: 0, ...IN, stagger: 0.06 }, 0.7);
  if (shotImg) {
    tl.to(shotImg, { opacity: 1, y: 0, ...IN }, 0.9);
    tl.to(shotImg, { y: -12, duration: 8, ease: "sine.inOut", yoyo: true, repeat: -1 }, 1.8);
  }
}

/* ---------------------------------------------------------------- pointer tilt on the product shot */
if (motion && fine && shotImg) {
  const turnY = gsap.quickTo(shotImg, "rotationY", { duration: SWAP.duration, ease: "power2.out" });
  const turnX = gsap.quickTo(shotImg, "rotationX", { duration: SWAP.duration, ease: "power2.out" });
  const stage = shotImg.closest(".shot");
  stage?.addEventListener("pointermove", (event) => {
    const r = stage.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width - 0.5;
    const y = (event.clientY - r.top) / r.height - 0.5;
    turnY(x * -8);
    turnX(y * 6);
  });
  stage?.addEventListener("pointerleave", () => {
    turnY(0);
    turnX(0);
  });
}

/* ---------------------------------------------------------------- scroll rises */
if (motion) {
  const els = [...document.querySelectorAll(
    ".kicker, .sec h2, .subh, .lead, .card, .fact, .wire, .receipt, .faq details, .send h2, .send__lede, .os, .send__steps, .send__note, .giant"
  )];
  els.forEach((el) => gsap.set(el, { opacity: 0, y: 28 }));
  const seen = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    const hit = entries.filter((e) => e.isIntersecting).map((e) => e.target).filter((el) => !seen.has(el));
    hit.forEach((el) => { seen.add(el); io.unobserve(el); });
    hit.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    hit.forEach((el, i) => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        ...IN,
        delay: i * 0.06,
        clearProps: "transform",
        onComplete: () => { el.style.opacity = ""; },
      });
      const num = el.querySelector?.(".fact__v");
      if (num) {
        const to = Number(num.dataset.to);
        const state = { n: 0 };
        gsap.to(state, {
          n: to,
          ...IN,
          delay: i * 0.06,
          onUpdate: () => { num.textContent = Math.round(state.n).toLocaleString("en-US"); },
        });
      }
      const fill = el.querySelector?.(".wire__fill");
      if (fill) {
        gsap.from(fill, { scaleX: 0, transformOrigin: "left center", ...IN, delay: i * 0.06 });
      }
    });
  }, { threshold: 0.15 });
  els.forEach((el) => io.observe(el));

  const cards = [...document.querySelectorAll(".card")];
  if (cards.length) {
    let hot = 0;
    const mark = () => {
      cards.forEach((card, i) => card.classList.toggle("is-hot", i === hot));
      hot = (hot + 1) % cards.length;
    };
    mark();
    window.setInterval(mark, 2600);
  }
}

/* ---------------------------------------------------------------- copy */
const cmd = document.querySelector(".cmd");
if (cmd) {
  const label = cmd.querySelector(".cmd__copy");
  let timer = 0;
  cmd.addEventListener("click", async () => {
    const text = cmd.getAttribute("data-copy") || "";
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
    if (!label) return;
    label.textContent = ok ? "Copied" : "Select it";
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { label.textContent = "Copy"; }, reduced ? 0 : 1400);
  });
}

/* ---------------------------------------------------------------- steps */
const tabs = [...document.querySelectorAll(".step")];
const frames = [...document.querySelectorAll(".stage__frame img")];
const cap = document.querySelector(".stage__cap");
const panel = document.getElementById("how-panel");
const CAPS = [
  "Listening. The empty list is the feature working.",
  "330 MiB queued. One click sends it.",
  "Arrived. Every file has a BLAKE3 hash.",
];
function showFrame(index) {
  frames.forEach((img, j) => {
    const on = j === index;
    img.classList.toggle("is-on", on);
    img.toggleAttribute("aria-hidden", !on);
    if (!motion) return;
    if (on) {
      gsap.fromTo(img,
        { opacity: 0, y: 8, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.8)", overwrite: true });
    } else {
      gsap.to(img, { opacity: 0, y: 8, scale: 0.96, duration: 0.3, ease: "power3.inOut", overwrite: true });
    }
  });
}
function selectStep(index) {
  const i = (index + tabs.length) % tabs.length;
  tabs.forEach((tab, j) => {
    const on = j === i;
    tab.setAttribute("aria-selected", on ? "true" : "false");
    tab.tabIndex = on ? 0 : -1;
  });
  showFrame(i);
  if (cap && CAPS[i]) cap.textContent = CAPS[i];
  if (panel && tabs[i]) panel.setAttribute("aria-labelledby", tabs[i].id);
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => selectStep(i));
  tab.addEventListener("keydown", (event) => {
    const next = event.key === "ArrowDown" || event.key === "ArrowRight";
    const prev = event.key === "ArrowUp" || event.key === "ArrowLeft";
    if (!next && !prev) return;
    event.preventDefault();
    const n = prev ? (i - 1 + tabs.length) % tabs.length : (i + 1) % tabs.length;
    selectStep(n);
    tabs[n].focus();
  });
});

/* ---------------------------------------------------------------- this computer */
const ua = navigator.userAgent || "";
if (!/Android|iPhone|iPad|Mobile/i.test(ua)) {
  const os = /Windows/i.test(ua) ? "windows" : /Mac OS X|Macintosh/i.test(ua) ? "macos" : /Linux|X11/i.test(ua) ? "linux" : "";
  const tile = os && document.querySelector(`.os a[data-os="${os}"]`);
  const meta = tile && tile.querySelector(".os__meta");
  if (tile && meta && !/this one/.test(meta.textContent)) {
    tile.classList.add("is-you");
    meta.textContent = `${meta.textContent} · this one`;
  }
}

/* ---------------------------------------------------------------- GitHub stars + downloads */
const REPO = "rishabhx29/todoke";
const STATS_KEY = "todoke.repo-stats";
const STATS_TTL_MS = 10 * 60 * 1000;
const INSTALLER = /\.(exe|dmg|AppImage|deb)$/i;

function formatCount(n) {
  return Number(n).toLocaleString("en-US");
}

function installerDownloads(releases) {
  let total = 0;
  for (const release of releases) {
    for (const asset of release.assets || []) {
      if (INSTALLER.test(asset.name || "")) total += Number(asset.download_count) || 0;
    }
  }
  return total;
}

function paintStats({ stars, downloads }) {
  const starLabel = stars === 1 ? "star" : "stars";
  document.querySelectorAll('[data-stat="stars"]').forEach((el) => {
    el.textContent = formatCount(stars);
    el.hidden = false;
  });
  document.querySelectorAll('[data-stat-label="stars"]').forEach((el) => {
    el.textContent = starLabel;
  });
  document.querySelectorAll('[data-stat="downloads"]').forEach((el) => {
    el.textContent = formatCount(downloads);
  });
  const github = document.querySelector('.pill-links a[href="https://github.com/rishabhx29/todoke"]');
  if (github) github.setAttribute("aria-label", `Todoke on GitHub, ${formatCount(stars)} ${starLabel}`);
  const band = document.getElementById("repo-stats");
  if (band) band.hidden = false;
}

function readCachedStats() {
  try {
    const raw = sessionStorage.getItem(STATS_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (!cached || Date.now() - cached.at > STATS_TTL_MS) return null;
    if (!Number.isFinite(cached.stars) || !Number.isFinite(cached.downloads)) return null;
    return cached;
  } catch {
    return null;
  }
}

async function loadRepoStats() {
  const cached = readCachedStats();
  if (cached) {
    paintStats(cached);
    return;
  }
  const headers = { Accept: "application/vnd.github+json" };
  const [repoRes, releasesRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${REPO}`, { headers }),
    fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`, { headers }),
  ]);
  if (!repoRes.ok || !releasesRes.ok) return;
  const repo = await repoRes.json();
  const releases = await releasesRes.json();
  if (!Array.isArray(releases)) return;
  const stats = {
    stars: Number(repo.stargazers_count) || 0,
    downloads: installerDownloads(releases),
    at: Date.now(),
  };
  try { sessionStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch { /* private mode */ }
  paintStats(stats);
}

loadRepoStats().catch(() => { /* keep the band hidden if GitHub is unreachable */ });
