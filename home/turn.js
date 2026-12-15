// The cut paper was rendered in 3D. The type on the opening page is live HTML.
(() => {
  const home = document.querySelector('.volume');
  const book = home.querySelector('.book');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const network = navigator.connection;
  if (!/^https?:$/.test(location.protocol) || !window.AbortController || !HTMLImageElement.prototype.decode ||
      network?.saveData || /2g$/.test(network?.effectiveType)) return;

  const description = document.querySelector('meta[name="description"]');
  const original = { main: home, title: document.title, description: description.content };
  const root = new URL('turn/', document.currentScript.src);
  const perSheet = 6;
  const homePath = location.pathname;
  let resources, page, transition;

  async function get(url) {
    const response = await fetch(url, { mode: 'same-origin' });
    if (!response.ok) throw new Error('Could not load ' + url);
    return response;
  }

  // Fetch the compressed artwork after the homepage, then decode it on demand.
  async function load() {
    const size = book.clientWidth <= 580 || network?.effectiveType === '3g' ? 'small' : 'full';
    const camera = await (await get(new URL('camera.json', root))).json();
    const sheets = await Promise.all(Array.from({ length: camera.length / perSheet }, (_, i) =>
      new Promise((resolve, reject) => {
        const image = new Image();
        image.decoding = 'async';
        image.fetchPriority = 'low';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = new URL(size + '-' + i + '.webp', root);
      })
    ));
    return { camera, sheets };
  }

  function prepare() {
    if (!reduced.matches && !resources) resources = load().catch(() => null);
    return resources;
  }
  book.addEventListener('pointerover', prepare);
  book.addEventListener('focusin', prepare);
  window.addEventListener('load', () => {
    if (network?.effectiveType !== '3g') setTimeout(prepare, 400);
  });

  async function read(url) {
    const html = await (await get(url)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return {
      main: document.importNode(doc.querySelector('main.leaf'), true),
      title: doc.title,
      description: doc.querySelector('meta[name="description"]').content
    };
  }

  const mix = (a, b, u) => a + (b - a) * u;
  function ease(t, from, to) {
    const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
    return u * u * (3 - 2 * u);
  }

  function composition(stage, art, leaf, frameWidth) {
    const source = book.getBoundingClientRect();
    const dest = leaf.getBoundingClientRect();
    const { width, height } = stage.getBoundingClientRect();
    // Millimetres in the model. The camera uses a 1000 × 840 reference frame.
    const initial = source.width / 206;
    const open = Math.min(width * .95 / 336, height * .86 / 155, dest.width * .86 / 143);
    const lifted = Math.min(width * .95 / 286, height * .825 / 266, open * 1.2);
    const visible = dest.width * 102 / 143;
    const revealed = Math.max(visible, Math.min(dest.height, height) + 75);
    leaf.style.setProperty('--fold', (visible - 1) + 'px');
    const restX = source.left + source.width * .514;
    const restY = source.top + source.width * .423;

    return (frame, u, push) => {
      const [span, [x, y], [right, top], [left, bottom]] = frame;
      const scale = mix(mix(initial, lifted, ease(u, 0, .33)), open, ease(u, .4, .78));
      const centerX = mix(restX, width * .5, ease(u, 0, .72));
      const centerY = mix(restY, height * .48, ease(u, 0, .45));
      // The final camera move lands exactly on the article's normal CSS box.
      const w = mix(span * scale, dest.width * 1000 / (right - x), push);
      const tx = mix(centerX - span * scale * .5, dest.left - dest.width * x / (right - x), push);
      const ty = mix(centerY - span * scale * .42, dest.top - dest.width * y / (right - x), push);
      art.style.transform = `translate(${tx}px,${ty}px) scale(${w / frameWidth})`;
      art.style.opacity = 1 - ease(push, .17, .8);
      // Match the shadow to the lifted stack and both boards as they open.
      const rise = ease(u, 0, .34) - ease(u, .48, .8);
      const spread = ease(u, .41, .92);
      art.style.setProperty('--shadow',
        `translate(${7 * rise}%,${-28 * rise - 134 * spread}%) scaleX(${1 - .33 * rise + .08 * spread})`);

      // These three projected corners belong to the right-hand sheet.
      const unit = w / 1000;
      const matrix = [
        (right - x) * unit / dest.width, (top - y) * unit / dest.width,
        (left - x) * unit / visible, (bottom - y) * unit / visible,
        tx + x * unit - dest.left, ty + y * unit - dest.top
      ];
      leaf.style.transform = 'matrix(' + matrix + ')';
      leaf.style.opacity = ease(u, .62, .72);
      leaf.style.setProperty('--binding', ease(push, .12, .64));
      const depth = mix(visible, revealed, ease(push, .28, 1));
      leaf.style.setProperty('--depth', depth + 'px');
    };
  }

  async function openBook(leaf, { camera, sheets }, signal) {
    const stage = document.createElement('div');
    stage.className = 'turn';
    stage.inert = true;
    stage.setAttribute('aria-hidden', 'true');
    const art = document.createElement('div');
    art.className = 'spread';
    const frameWidth = sheets[0].naturalWidth / 3;
    art.style.width = frameWidth + 'px';
    const frame = document.createElement('div');
    art.append(frame);
    let raf;
    try {
      home.inert = true;
      home.classList.add('opening');
      const begin = performance.now();
      await Promise.all(sheets.slice(0, 2).map(image => image.decode()));
      if (signal.aborted || reduced.matches) return;
      stage.append(art, leaf);
      document.body.append(stage);
      const place = composition(stage, art, leaf, frameWidth);
      const viewportWidth = innerWidth;
      const start = Math.max(begin, performance.now() - 120);
      let last = -1;
      await new Promise((resolve, reject) => {
        signal.addEventListener('abort', resolve, { once: true });
        function draw(now) {
          const ms = now - start;
          if (reduced.matches || document.hidden || innerWidth !== viewportWidth || ms >= 1390) return resolve();
          if (ms >= 125) {
            const u = Math.min(1, (ms - 125) / 810);
            const index = Math.round(u * (camera.length - 1));
            // Six poses per image, laid out in two rows of three.
            const n = Math.floor(index / perSheet);
            if (index !== last) {
              if (n !== Math.floor(last / perSheet)) {
                frame.style.backgroundImage = `url("${sheets[n].src}")`;
                if (n && sheets[n + 1]) sheets[n + 1].decode().catch(reject);
              }
              frame.style.backgroundPosition = `${(index % 3) * 50}% ${Math.floor((index % perSheet) / 3) * 100}%`;
              if (last < 0) home.classList.add('lifted');
              last = index;
            }
            place(camera[index], index / (camera.length - 1), ease(ms, 930, 1390));
          }
          raf = requestAnimationFrame(draw);
        }
        raf = requestAnimationFrame(draw);
      });
    } finally {
      cancelAnimationFrame(raf);
      stage.remove();
      leaf.removeAttribute('style');
      home.classList.remove('opening', 'lifted');
      home.inert = false;
    }
  }

  function show(sheet) {
    document.querySelector('body > main').replaceWith(sheet.main);
    document.title = sheet.title;
    description.content = sheet.description;
    document.querySelector('meta[property="og:title"]').content = sheet.title;
    (sheet === original ? page.link : sheet.main).focus({ preventScroll: true });
  }

  window.addEventListener('popstate', () => {
    transition?.abort();
    if (page) show(location.pathname === homePath ? original : page);
  });
  window.addEventListener('pagehide', () => transition?.abort());
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') transition?.abort();
  });

  book.addEventListener('click', async event => {
    const link = event.target.closest('a.bookmark');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || reduced.matches) return;
    event.preventDefault();
    if (transition) return;
    transition = new AbortController();
    const { signal } = transition;
    try {
      const [sheet, animation] = await Promise.race([
        Promise.all([read(link.href), prepare()]),
        new Promise((_, reject) => setTimeout(reject, 650))
      ]);
      if (!animation) throw new Error('Animation unavailable');
      if (signal.aborted) return;
      await openBook(sheet.main, animation, signal);
      if (signal.aborted) return;
      page = { ...sheet, link };
      history.pushState({ leaf: link.pathname }, '', link.href);
      show(page);
      scrollTo(0, 0);
    } catch {
      // A slow connection or missing frame must never prevent navigation.
      if (!signal.aborted) location.assign(link.href);
    } finally {
      if (signal.aborted && home.isConnected) link.focus({ preventScroll: true });
      transition = null;
    }
  });
})();
