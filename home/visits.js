// Counts visits with GoatCounter (rantonello.goatcounter.com), without cookies.
// Starts only after the page has loaded, so a slow or blocked counter can't hold anything up.
// goatcounter.js is an unmodified copy of https://gc.zgo.at/count.js.
(() => {
  const counter = window.goatcounter = {
    endpoint: 'https://rantonello.goatcounter.com/count',
    no_onload: true,
    path: path => path.split('?')[0].replace(/index\.html$/, '')
  };
  const send = vars => { try { counter.count(vars); } catch { /* Counting never affects the page. */ } };
  const event = (path, title) => send({ path, title, event: true });

  function start() {
    let path;
    const visit = () => {
      if (document.visibilityState !== 'visible' || location.pathname === path) return;
      const referrer = path && location.origin + path;
      path = location.pathname;
      send(referrer ? { referrer } : undefined);
    };
    visit();
    // Pages opened in a background tab count once they are seen.
    document.addEventListener('visibilitychange', visit);
    // turn.js changes the title once a page has turned, without a new page load.
    new MutationObserver(visit).observe(document.querySelector('title'), { childList: true });

    // The tutorial: who gets to the last panel, and who opens the paper.
    const last = document.getElementById('paper-panel');
    if (!last) return;
    const finished = new MutationObserver(check);
    function check() {
      if (last.getAttribute('aria-hidden') !== 'false') return;
      finished.disconnect();
      event('gct-last-panel', 'Tutorial: reached the last panel');
    }
    finished.observe(last, { attributeFilter: ['aria-hidden'] });
    check();
    for (const type of ['click', 'auxclick']) {
      document.addEventListener(type, e => {
        if (e.button < 2 && e.target.closest?.('a[href*="s41593-026-02526-3"]')) event('gct-open-paper', 'Tutorial: opened the paper');
      });
    }
  }

  function load() {
    const script = document.createElement('script');
    script.src = '/home/goatcounter.js';
    script.onload = start;
    document.head.append(script);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load, { once: true });
})();
