/* Hero packet field. Three.js, loaded only when WebGL exists and motion is allowed.
   Two clusters are the machines. The bridge drifts from one to the other.
   The pointer pushes nearby points, the same idea as the reference hero shader. */

export async function start(canvas) {
  const THREE = await import("../vendor/three/three.module.min.js");

  const hash = (a, b) => {
    let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const pts = [];
  const gap = 0.0155;
  for (let ny = gap * 0.5; ny < 1; ny += gap) {
    for (let nx = gap * 0.5; nx < 1; nx += gap) {
      const left = Math.exp(-((nx - 0.05) ** 2) / 0.011 - ((ny - 0.4) ** 2) / 0.085);
      const right = Math.exp(-((nx - 0.95) ** 2) / 0.011 - ((ny - 0.6) ** 2) / 0.085);
      const bridge = Math.exp(-((ny - 0.5) ** 2) / 0.0034) * Math.exp(-((nx - 0.5) ** 2) / 0.055);
      const clear = Math.exp(-((nx - 0.5) ** 2) / 0.055) * Math.exp(-((ny - 0.34) ** 2) / 0.032);
      const density = Math.max(0, left * 0.95 + right * 0.95 + bridge * 0.85 - clear * 1.25);
      if (hash(nx * 1000, ny * 1000) > density) continue;
      const onBridge = bridge > left && bridge > right && bridge > 0.05;
      pts.push({
        nx,
        ny,
        speed: onBridge ? 0.055 + hash(ny * 1000, nx * 1000) * 0.06 : 0,
        bridge: onBridge,
      });
    }
  }
  if (!pts.length) return () => {};

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 2;

  const positions = new Float32Array(pts.length * 3);
  const colors = new Float32Array(pts.length * 3);
  const ink = new THREE.Color("#141414");
  const send = new THREE.Color("#f26b4a");
  pts.forEach((p, i) => {
    const c = p.bridge ? send : ink;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 3.1,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: false,
    depthWrite: false,
  });
  scene.add(new THREE.Points(geo, mat));

  let aspect = 1;
  const fit = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    aspect = w / h;
    camera.left = -aspect;
    camera.right = aspect;
    camera.top = 1;
    camera.bottom = -1;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
  };
  fit();

  const mouse = { x: 0.5, y: 0.42, tx: 0.5, ty: 0.42, on: 0 };
  const hero = canvas.parentElement || canvas;
  const onMove = (event) => {
    const r = hero.getBoundingClientRect();
    mouse.tx = (event.clientX - r.left) / Math.max(r.width, 1);
    mouse.ty = (event.clientY - r.top) / Math.max(r.height, 1);
    mouse.on = 1;
  };
  const onLeave = () => { mouse.on = 0; };
  hero.addEventListener("pointermove", onMove);
  hero.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", fit);

  const attr = geo.getAttribute("position");
  let running = true;
  let last = performance.now();
  let raf = 0;

  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    const influence = mouse.on ? 1 : 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.speed) {
        p.nx += p.speed * dt;
        if (p.nx > 0.86) p.nx = 0.14;
      }
      let x = p.nx;
      let y = p.ny;
      const dx = x - mouse.x;
      const dy = y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (influence && d2 < 0.045) {
        const push = (0.045 - d2) * 14;
        x += dx * push;
        y += dy * push;
      }
      positions[i * 3] = (x * 2 - 1) * aspect;
      positions[i * 3 + 1] = (1 - y) * 2 - 1;
      positions[i * 3 + 2] = 0;
    }
    attr.needsUpdate = true;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  const io = new IntersectionObserver((entries) => {
    const on = entries.some((e) => e.isIntersecting);
    if (on && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!on) {
      running = false;
      cancelAnimationFrame(raf);
    }
  });
  io.observe(hero);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  });

  raf = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    hero.removeEventListener("pointermove", onMove);
    hero.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("resize", fit);
    geo.dispose();
    mat.dispose();
    renderer.dispose();
  };
}
