// The cut paper was rendered in 3D. The type on the moving page is live HTML.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const network = navigator.connection;
  if (!/^https?:$/.test(location.protocol) || !window.AbortController || !HTMLImageElement.prototype.decode ||
      network?.saveData || /2g$/.test(network?.effectiveType)) return;

  const description = document.querySelector('meta[name="description"]');
  const ogTitle = document.querySelector('meta[property="og:title"]');
  const root = new URL('turn/', document.currentScript.src);
  const perSheet = 6;
  const restoration = history.scrollRestoration;
  const path = url => url.pathname.replace(/index\.html$/, '');
  let current = {
    main: document.querySelector('body > main'), path: path(location),
    title: document.title, description: description.content
  };
  const views = new Map([[current.path, current]]);
  let resources, transition;
  const home = () => views.get('/');

  async function get(url) {
    const response = await fetch(url, { mode: 'same-origin' });
    if (!response.ok) throw new Error('Could not load ' + url);
    return response;
  }

  // Fetch the compressed artwork once. Decode just ahead of the turn in either direction.
  async function load() {
    const width = home()?.main.querySelector('.book').clientWidth || innerWidth;
    const size = width <= 580 || network?.effectiveType === '3g' ? 'small' : 'full';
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

  // On direct visits, wait for interest in the return link before loading the artwork.
  if (home() && network?.effectiveType !== '3g') {
    window.addEventListener('load', () => setTimeout(prepare, 400));
  }
  for (const type of ['pointerover', 'focusin']) {
    document.addEventListener(type, event => {
      if (event.target.closest('.book, .leaf .return')) prepare();
    });
  }

  async function read(url) {
    const html = await (await get(url)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const source = doc.querySelector('main.volume, main.leaf');
    const main = document.importNode(source, true);
    if (main.matches('.volume')) {
      await Promise.all([...main.querySelectorAll('img')].map(image => image.decode()));
    }
    return {
      main, path: path(url),
      title: doc.title,
      description: doc.querySelector('meta[name="description"]').content
    };
  }

  const mix = (a, b, u) => a + (b - a) * u;
  function ease(t, from, to) {
    const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
    return u * u * (3 - 2 * u);
  }

  function composition(stage, art, leaf, frameWidth, scroll) {
    const book = home().main.querySelector('.book');
    const source = book.getBoundingClientRect();
    // When leaving a long article, keep the current lines in view as the page lifts.
    const top = leaf.getBoundingClientRect().top;
    const skip = Math.max(0, scroll - top - 24);
    const targetTop = top - scroll + skip;
    leaf.style.setProperty('--skip', skip + 'px');
    const dest = leaf.getBoundingClientRect();
    const { width, height } = stage.getBoundingClientRect();
    // Millimetres in the model. The camera uses a 1000 × 840 reference frame.
    const initial = source.width / 206;
    const open = Math.min(width * .95 / 336, height * .86 / 155, dest.width * .86 / 143);
    const lifted = Math.min(width * .95 / 286, height * .825 / 266, open * 1.2);
    const visible = dest.width * 102 / 143;
    leaf.style.setProperty('--model-strip', dest.width * .26 + 'px');
    leaf.style.setProperty('--fold', visible + 'px');
    const restX = source.left + source.width * .506;
    const restY = source.top + source.width * .4179;

    return (frame, u, push) => {
      const [span, [x, y], [right, top], [left, bottom]] = frame;
      const scale = mix(mix(initial, lifted, ease(u, 0, .33)), open, ease(u, .4, .78));
      const centerX = mix(restX, width * .5, ease(u, 0, .72));
      const centerY = mix(restY, height * .48, ease(u, 0, .45));
      // The final camera move lands exactly on the article's normal CSS box.
      const w = mix(span * scale, dest.width * 1000 / (right - x), push);
      const tx = mix(centerX - span * scale * .5, dest.left - dest.width * x / (right - x), push);
      const ty = mix(centerY - span * scale * .42, targetTop - dest.width * y / (right - x), push);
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
      // Slide the seam along the silk so the model and the real page never show two tails.
      const seam = 1.1 - 1.25 * ease(push, .025, .25);
      art.classList.toggle('zoom', push > 0);
      stage.style.setProperty('--seam', seam);
      const depth = mix(visible, dest.height, ease(push, .26, 1));
      leaf.style.setProperty('--depth', depth + 'px');
    };
  }

  async function turn(sheet, { camera, sheets }, closing, signal) {
    const volume = home().main;
    const leaf = sheet.main;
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
      volume.inert = true;
      volume.classList.add('opening');
      if (closing) {
        volume.classList.add('lifted');
        leaf.replaceWith(volume);
        scrollTo(0, home().y || 0);
      }
      stage.append(art, leaf);
      document.body.append(stage);
      const place = composition(stage, art, leaf, frameWidth, sheet.y);
      const viewportWidth = innerWidth;
      const start = performance.now();
      const end = camera.length - 1;
      const direction = closing ? -1 : 1;
      let last = -1;
      await new Promise((resolve, reject) => {
        signal.addEventListener('abort', resolve, { once: true });
        function draw(now) {
          const ms = Math.max(0, now - start);
          if (reduced.matches || document.hidden || innerWidth !== viewportWidth) return resolve();
          // Pull out of the page first. Close at a slightly brisker pace than opening.
          const u = closing ? 1 - (ms - 335) / 750 : (ms - 125) / 810;
          const push = closing ? 1 - ease(ms, 0, 340) : ease(ms, 930, 1390);
          if (closing || u >= 0) {
            const index = Math.max(0, Math.min(end, Math.round(u * end)));
            if (index !== last) {
              // Six poses per sheet. Only decode the next one in our direction of travel.
              const n = Math.floor(index / perSheet);
              if (n !== Math.floor(last / perSheet)) {
                frame.style.backgroundImage = `url("${sheets[n].src}")`;
                if (last >= 0) sheets[n + direction]?.decode().catch(reject);
              }
              frame.style.backgroundPosition = `${(index % 3) * 50}% ${Math.floor((index % perSheet) / 3) * 100}%`;
              if (last < 0) volume.classList.add('lifted');
              last = index;
            }
            place(camera[index], index / end, push);
          }
          if (closing ? u <= 0 : push >= 1) return resolve();
          raf = requestAnimationFrame(draw);
        }
        draw(start);
      });
    } finally {
      cancelAnimationFrame(raf);
      stage.remove();
      leaf.removeAttribute('style');
      volume.classList.remove('opening', 'lifted');
      volume.inert = false;
    }
  }

  let needsWaves = !home();
  function show(view, leafPath) {
    const main = document.querySelector('body > main');
    if (main !== view.main) main.replaceWith(view.main);
    document.title = view.title;
    description.content = view.description;
    if (ogTitle) ogTitle.content = view.title;
    scrollTo(0, view.y || 0);
    if (view === home()) {
      if (needsWaves) {
        needsWaves = false;
        import('./bookmarks.js').catch(() => {}); // The static links work without the breeze.
      }
      const bookmark = [...view.main.querySelectorAll('.bookmark')].find(a => path(a) === leafPath);
      bookmark?.focus({ preventScroll: true });
    } else {
      view.main.focus({ preventScroll: true });
    }
    current = view;
  }

  async function ready(url, closing) {
    const [view, animation] = await Promise.all([views.get(path(url)) || read(url), prepare()]);
    if (!animation) throw new Error('Animation unavailable');
    const { sheets } = animation;
    await Promise.all((closing ? sheets.slice(-2) : sheets.slice(0, 2)).map(image => image.decode()));
    return { view, animation };
  }

  async function navigate(url, link) {
    const closing = path(url) === '/';
    const traversal = !link;
    const controller = new AbortController();
    const { signal } = controller;
    transition = controller;
    current.y = scrollY;
    // Browser history changes the URL before the turn. Keep its scroll restoration
    // from moving the old page out from under the camera.
    if (traversal) history.scrollRestoration = 'manual';
    let timer;
    try {
      if (traversal && (reduced.matches || document.hidden)) return;
      const { view, animation } = await Promise.race([
        ready(url, closing),
        new Promise((_, reject) => {
          timer = setTimeout(reject, 800);
          signal.addEventListener('abort', reject, { once: true });
        })
      ]);
      if (signal.aborted) return;
      views.set(view.path, view);
      if (!closing && link) view.y = 0;
      await turn(closing ? current : view, animation, closing, signal);
      if (link && !signal.aborted) {
        history.pushState(closing ? null : { leaf: view.path }, '', url);
      }
    } catch {
      // Don't let a missing image, slow connection, or failed decode trap a reader.
      if (link && !signal.aborted) location.assign(url);
    } finally {
      clearTimeout(timer);
      transition = null;
      // A second Back/Forward or Escape may have interrupted either direction.
      // The browser's actual URL always wins, including an interrupted popstate.
      show(views.get(path(location)) || current, closing ? current.path : path(url));
      if (traversal) history.scrollRestoration = restoration;
    }
  }

  window.addEventListener('popstate', () => {
    if (transition) return transition.abort();
    if (path(location) === current.path) return; // Native section navigation.
    if (!views.has(path(location))) return location.reload();
    navigate(new URL(location.href));
  });
  window.addEventListener('pagehide', () => transition?.abort());
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') transition?.abort();
  });

  document.addEventListener('click', event => {
    const link = event.target.closest('.book a.bookmark, .leaf a.return');
    if (!link || link.origin !== location.origin || event.defaultPrevented || event.button ||
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || reduced.matches) return;
    event.preventDefault();
    if (transition) return;
    // Undo our own entry when possible. A shared URL still has a real home link.
    if (link.matches('.return') && home() && history.state?.leaf === current.path) {
      history.back();
    } else {
      navigate(new URL(link.href), link);
    }
  });
})();
