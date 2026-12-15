// The SVG paths trace the resting ribbons, from the fold to the V-cut.
// Bend short, fixed-length sections below the fold and print along the same curve.
(async () => {
  const book = document.querySelector(".book");
  const home = book.closest(".volume");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = matchMedia("(hover: hover)");
  const count = 24;

  function ribbon(link, index) {
    const silk = link.querySelector("img");
    const path = link.querySelector("path");
    const arrow = link.querySelector(".cue");
    const original = path.getAttribute("d");
    const cue = arrow.getAttribute("transform");
    const length = path.getTotalLength();
    const rest = Array.from({ length: count + 1 }, (_, i) => path.getPointAtLength(length * i / count));
    // Continue the last bend through the two points beyond the notch.
    rest.push({ x: rest[count].x, y: 500 });

    const cloth = document.createElement("canvas");
    cloth.width = silk.naturalWidth;
    // Leave room past the fishtail when a link is pulled.
    cloth.height = Math.ceil(silk.naturalHeight * 1.06);
    cloth.setAttribute("aria-hidden", "true");
    const ctx = cloth.getContext("2d");
    if (!ctx) return null;
    const scale = cloth.width / 180;
    const phase = index * 2.1;
    let pull = 0;

    function draw(time, elapsed, freedom) {
      const selected = link.matches(":focus-visible") || (pointer.matches && link.matches(":hover"));
      pull += (Number(selected) - pull) * (1 - Math.exp(-elapsed * 7));
      const tension = pull * freedom;
      const breeze = time * (0.82 + 0.06 * index) + phase;
      const ripple = time * 1.37 - phase;
      let { x, y } = rest[0];
      let line = `M${x} ${y}`;
      ctx.resetTransform();
      ctx.clearRect(0, 0, cloth.width, cloth.height);
      const fold = Math.round(y * scale);
      ctx.drawImage(silk, 0, 0, cloth.width, fold, 0, 0, cloth.width, fold);

      for (let i = 1; i < rest.length; i++) {
        const a = rest[i - 1], b = rest[i];
        const u = Math.min(1, i / count);
        // The free end lags behind the fold. A gentle pull quiets the movement.
        const bend = u * freedom * (1 - tension * 0.8) *
          (0.087 * Math.sin(breeze - 2.3 * u) + 0.052 * Math.sin(ripple - 5.5 * u));
        const angle = Math.atan2(b.x - a.x, b.y - a.y) * (1 - tension * 0.32) + bend;
        const span = Math.hypot(b.y - a.y, b.x - a.x) * (1 + 0.045 * tension);
        const nextX = x + span * Math.sin(angle);
        const nextY = y + span * Math.cos(angle);

        // Draw on whole rows to avoid seams between adjacent strips.
        const top = Math.round(y * scale);
        const height = Math.round(nextY * scale) - top;
        const ratio = (b.y - a.y) / (nextY - y);
        const offset = (x - a.x) * scale;
        const shear = ((nextX - b.x) * scale - offset) / height;
        const start = a.y * scale + (top - y * scale) * ratio;
        ctx.setTransform(1, 0, shear, 1, offset, top);
        ctx.drawImage(silk, 0, start, cloth.width, height * ratio, 0, 0, cloth.width, height);

        x = nextX;
        y = nextY;
        if (i <= count) line += ` L${x.toFixed(2)} ${y.toFixed(2)}`;
        if (i === (index === 0 ? 21 : 22)) {
          arrow.setAttribute("transform", `translate(${x} ${y}) rotate(${-angle * 180 / Math.PI})`);
        }
      }
      path.setAttribute("d", line);
      if (!cloth.isConnected) silk.replaceWith(cloth);
    }

    function reset() {
      cloth.replaceWith(silk);
      path.setAttribute("d", original);
      arrow.setAttribute("transform", cue);
    }
    return { draw, reset };
  }

  if (!("IntersectionObserver" in window)) return;
  const links = [...book.querySelectorAll(".bookmark")];
  try {
    await Promise.all(links.map(link => link.querySelector("img").decode()));
  } catch {
    // Keep the original links and SVG lettering if a texture is unavailable.
    return;
  }
  const ribbons = links.map(ribbon);
  if (ribbons.includes(null)) return;

  function animate() {
    let frame, last = 0, time = 0, freedom = 0;
    let visible = true;

    function tick(now) {
      frame = requestAnimationFrame(tick);
      // The closed pose in the film has the ribbons at rest.
      if (home.classList.contains("lifted")) {
        freedom = 0;
        return;
      }
      if (now - last < 32) return;
      const elapsed = Math.min((now - last) / 1000, 0.08);
      last = now;
      time += elapsed;
      // Ease both tails back to the opening animation's first pose.
      freedom = home.classList.contains("opening")
        ? Math.max(0, freedom - elapsed * 9)
        : Math.min(1, freedom + elapsed * 3);
      for (const strip of ribbons) strip.draw(time, elapsed, freedom);
    }

    function update() {
      cancelAnimationFrame(frame);
      if (reduced.matches) {
        for (const strip of ribbons) strip.reset();
      } else if (visible && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(book);
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
  }
  animate();
})();
