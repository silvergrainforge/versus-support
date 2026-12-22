document.documentElement.classList.add("js");

// The language menu
const menu = document.querySelector(".languages");
menu.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  try { localStorage.setItem("versus-language", link.hreflang); } catch {}
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) menu.open = false;
});
menu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.open) return;
  menu.open = false;
  menu.querySelector("summary").focus();
});

// The demo: both photos show the same place at the same zoom, as they do in Versus.
const demo = document.querySelector(".demo");
if (demo) {
  const ASPECT = 3 / 2;
  const MAX_ZOOM = 9;
  const EYES = { x: 0.347, y: 0.252, zoom: 5.2 };

  const stage = demo.querySelector(".stage");
  const panes = [...stage.querySelectorAll(".pane")];
  const photos = panes.map((pane) => pane.querySelector(".photo"));
  const slider = demo.querySelector("input");
  const jump = demo.querySelector(".jump");
  const stars = [...demo.querySelectorAll(".star")];
  const status = demo.querySelector(".status");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // The point of the photos at the center of each pane, from 0 to 1, and the zoom relative to the fitted size.
  const view = { x: 0.5, y: 0.5, zoom: 1 };
  let touched = false;
  let animation = 0;

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function fittedSize() {
    const { clientWidth, clientHeight } = panes[0];
    const width = Math.max(clientWidth, clientHeight * ASPECT);
    return { width, height: width / ASPECT, paneWidth: clientWidth, paneHeight: clientHeight };
  }

  function draw() {
    const { width, height, paneWidth, paneHeight } = fittedSize();
    // A page loaded in a hidden panel has no size yet: the observer below draws again once it has one.
    if (!paneWidth || !paneHeight) return;
    view.zoom = clamp(view.zoom, 1, MAX_ZOOM);
    const halfX = paneWidth / 2 / (width * view.zoom);
    const halfY = paneHeight / 2 / (height * view.zoom);
    view.x = clamp(view.x, halfX, 1 - halfX);
    view.y = clamp(view.y, halfY, 1 - halfY);
    const left = paneWidth / 2 - view.x * width * view.zoom;
    const top = paneHeight / 2 - view.y * height * view.zoom;
    for (const photo of photos) {
      photo.style.width = `${width}px`;
      photo.style.height = `${height}px`;
      photo.style.transform = `translate(${left}px, ${top}px) scale(${view.zoom})`;
    }
    slider.value = (Math.log(view.zoom) / Math.log(MAX_ZOOM)) * 100;
    slider.setAttribute("aria-valuetext", `×${view.zoom.toFixed(1)}`);
    jump.textContent = view.zoom > 1.6 ? demo.dataset.whole : demo.dataset.eyes;
  }

  // The place of the photos under a point of the window.
  function locate(clientX, clientY) {
    const pane = panes.find((candidate) => clientX <= candidate.getBoundingClientRect().right) ?? panes[1];
    const box = pane.getBoundingClientRect();
    const { width, height } = fittedSize();
    const offsetX = clientX - box.left - box.width / 2;
    const offsetY = clientY - box.top - box.height / 2;
    return {
      offsetX, offsetY,
      x: view.x + offsetX / (width * view.zoom),
      y: view.y + offsetY / (height * view.zoom),
    };
  }

  // The view that has the given zoom and keeps the same place under the pointer.
  function zoomedAround(point, zoom) {
    const { width, height } = fittedSize();
    const next = clamp(zoom, 1, MAX_ZOOM);
    return { x: point.x - point.offsetX / (width * next), y: point.y - point.offsetY / (height * next), zoom: next };
  }

  function show(next) {
    cancelAnimationFrame(animation);
    Object.assign(view, next);
    draw();
  }

  function animate(next, duration) {
    if (calm.matches) return show(next);
    cancelAnimationFrame(animation);
    const from = { ...view };
    const start = performance.now();
    const step = (now) => {
      const time = clamp((now - start) / duration, 0, 1);
      const eased = time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2;
      const zoom = from.zoom * (next.zoom / from.zoom) ** eased;
      // Moving the center by what the zoom has covered, rather than by the time, keeps one place still.
      const moved = Math.abs(next.zoom / from.zoom - 1) < 0.001
        ? eased
        : (1 - from.zoom / zoom) / (1 - from.zoom / next.zoom);
      Object.assign(view, { zoom, x: from.x + (next.x - from.x) * moved, y: from.y + (next.y - from.y) * moved });
      draw();
      if (time < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }

  // Sharper versions of the photos, loaded once the page is ready.
  const sharper = Promise.all(photos.map(async (photo) => {
    const image = photo.querySelector("img");
    await new Promise((resolve) => (image.complete ? resolve() : image.addEventListener("load", resolve, { once: true })));
    const [whole, detail] = await Promise.all([innerWidth > 820 ? 4200 : 2800, "eyes"].map(async (size) => {
      const loaded = new Image();
      loaded.src = `${image.dataset.full}-${size}.webp`;
      await loaded.decode();
      return loaded;
    }));
    // A new image rather than a new address: the size of the old one depends on its srcset, even once removed.
    whole.alt = image.alt;
    detail.alt = "";
    detail.className = "detail";
    whole.draggable = detail.draggable = false;
    image.replaceWith(whole, detail);
  })).catch(() => {});

  // On arrival, the photos zoom in on the eyes, which tell the two apart, unless the visitor was quicker.
  const seen = new Promise((resolve) => {
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.intersectionRatio > 0.35)) return;
      observer.disconnect();
      resolve();
    }, { threshold: 0.4 }).observe(stage);
  });
  Promise.all([seen, sharper])
    .then(() => new Promise((resolve) => setTimeout(resolve, 1100)))
    .then(() => { if (!touched) animate(EYES, 2200); });

  const touch = () => { touched = true; };

  slider.addEventListener("input", () => {
    touch();
    const zoom = MAX_ZOOM ** (slider.value / 100);
    // From the fitted size, the slider heads for the eyes rather than for the snow in the middle.
    show(view.zoom < 1.05 ? { ...EYES, zoom } : { zoom });
  });

  jump.addEventListener("click", () => {
    touch();
    animate(view.zoom > 1.6 ? { x: 0.5, y: 0.5, zoom: 1 } : EYES, 1100);
  });

  stage.tabIndex = 0;
  stage.addEventListener("keydown", (event) => {
    const step = 0.12 / view.zoom;
    const next = {
      ArrowLeft: { x: view.x - step }, ArrowRight: { x: view.x + step },
      ArrowUp: { y: view.y - step }, ArrowDown: { y: view.y + step },
      "+": { zoom: view.zoom * 1.3 }, "=": { zoom: view.zoom * 1.3 }, "-": { zoom: view.zoom / 1.3 },
    }[event.key];
    if (!next || event.metaKey || event.ctrlKey || event.altKey) return;
    if (view.zoom === 1 && event.key.startsWith("Arrow")) return;
    event.preventDefault();
    touch();
    show(next);
  });

  stage.addEventListener("dblclick", (event) => {
    touch();
    const zoom = event.altKey ? view.zoom / 2.2 : view.zoom * 2.2;
    animate(zoomedAround(locate(event.clientX, event.clientY), zoom), 320);
  });

  // One pointer drags the photos, two pinch them.
  const pointers = new Map();
  const middle = () => {
    const [a, b] = [...pointers.values()];
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) }
      : { x: a.x, y: a.y, spread: 0 };
  };
  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    touch();
    cancelAnimationFrame(animation);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (event.pointerType === "mouse") stage.setPointerCapture(event.pointerId);
    stage.classList.add("dragging");
  });
  stage.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || pointers.size > 2) return;
    const before = middle();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = middle();
    const { width, height } = fittedSize();
    if (before.spread && after.spread) {
      Object.assign(view, zoomedAround(locate(before.x, before.y), view.zoom * (after.spread / before.spread)));
    }
    show({
      x: view.x - (after.x - before.x) / (width * view.zoom),
      y: view.y - (after.y - before.y) / (height * view.zoom),
    });
  });
  for (const name of ["pointerup", "pointercancel"]) {
    window.addEventListener(name, (event) => {
      pointers.delete(event.pointerId);
      if (!pointers.size) stage.classList.remove("dragging");
    });
  }

  // A pinch on a trackpad: Chrome and Firefox send it as a wheel with Control, Safari as gesture events.
  stage.addEventListener("wheel", (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    touch();
    show(zoomedAround(locate(event.clientX, event.clientY), view.zoom * Math.exp(-event.deltaY / 90)));
  }, { passive: false });
  let gestureZoom = 1;
  stage.addEventListener("gesturestart", (event) => {
    event.preventDefault();
    if (pointers.size) return;
    touch();
    gestureZoom = view.zoom;
  });
  stage.addEventListener("gesturechange", (event) => {
    event.preventDefault();
    if (pointers.size) return;
    show(zoomedAround(locate(event.clientX, event.clientY), gestureZoom * event.scale));
  });

  stars.forEach((star, index) => {
    star.addEventListener("click", () => {
      const picked = star.getAttribute("aria-pressed") !== "true";
      stars.forEach((other, place) => other.setAttribute("aria-pressed", String(picked && place === index)));
      status.textContent = picked ? demo.dataset.picked : demo.dataset.prompt;
    });
  });

  new ResizeObserver(draw).observe(stage);
  draw();
}
