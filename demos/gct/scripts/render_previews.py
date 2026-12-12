"""Export the tutorial's three initial views directly from its WebGL renderer."""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8877/demos/gct/'

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page()
    # Reuse the site's own assets without starting the scrollytelling page.
    page.route(URL, lambda route: route.fulfill(body='<!doctype html><body></body>', content_type='text/html'))
    page.goto(URL)
    images = page.evaluate("""async () => {
        const { BrainView, loadSurface } = await import('./brain3d.js');
        const { createFeedbackBrain } = await import('./feedback-brain.js');
        const json = async name => (await fetch(name + '.json')).json();
        const data = await json('predictions'), paragraph = await json('paragraph-prediction');
        const anatomy = await json('brain-unfold'), geometry = await loadSurface(anatomy);
        const capture = canvas => canvas.toDataURL('image/webp', .92).split(',')[1];
        function resize(canvas, width, height) {
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
        }
        const canvas = document.createElement('canvas'), second = document.createElement('canvas');
        document.body.append(canvas, second);
        resize(canvas, 520, 520);
        const view = new BrainView(canvas, geometry, data);
        view.paint(data.snippets.find(s => s.id === 'places').whole);
        const opening = capture(canvas);

        await view.prepareUnfold();
        resize(canvas, 1080, Math.round(1080 * anatomy.flatSize[1] / anatomy.flatSize[0]));
        view.resize();
        view.setUnfold(1, 1);
        const flatmap = capture(canvas);

        resize(second, 624, 480);
        const feedback = createFeedbackBrain(second, () => {}, paragraph, geometry);
        feedback.paint(paragraph.whole);
        return { opening, flatmap, feedback: capture(second) };
    }""")
    for name, payload in images.items():
        path = ROOT / 'assets' / f'brain-{name}.webp'
        path.write_bytes(base64.b64decode(payload))
        print(path.name, path.stat().st_size, 'bytes')
    browser.close()
