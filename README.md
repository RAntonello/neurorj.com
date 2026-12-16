# neurorj.com

The site is plain HTML with no build step. To preview it locally, run
`python3 -m http.server 4179 --bind 127.0.0.1` from this directory and visit
[the homepage](http://127.0.0.1:4179/).

- `index.html` has two bookmark links, Research CV and Demos and Tutorials.
  The labels and resting curves are in the HTML. `home/book.css` positions the
  artwork and `home/bookmarks.js` animates the ribbons.
- `home/turn.js` plays the poses in `home/turn/` in both directions, projecting
  the live `main.leaf` onto the right page. Each leaf loads the same script and
  styles as the homepage so its `a.return` link can close the book on direct visits.
  Keep links root-relative or absolute. With reduced motion or JavaScript off,
  the bookmarks and return links work as ordinary links.
  `home/volume.css` styles the pages. See `home/CREDITS.txt` for artwork and fonts.
- `research/index.html` is the Research CV. Each paper is an `<li>` with a linked
  title, authors paragraph and italic venue paragraph.
- `demos/index.html` lists the demos and tutorials. Add a section there for each new demo.
- `demos/gct/` is the interactive Generative Causal Testing tutorial.
- `demos/brain/` is the in-browser GPT-2 encoding model demo. Its files include
  `demo.js` (page logic), `tokenizer.js` (GPT-2 BPE), `gpt2_layer8_int8.onnx` (model),
  `weights.bin` (patch ridge weights and normalization) and the UTS03 flatmap layers.
- `home/visits.js` counts visits at [GoatCounter](https://rantonello.goatcounter.com), without
  cookies and only after the page has loaded. It also counts homepage page turns and two
  tutorial events, `gct-last-panel` and `gct-open-paper`. Add its script tag to the head of each
  new public page. Localhost is never counted. Keep it off `desk/`, `atieh/` and `games/`.
- `CNAME` makes GitHub Pages serve at neurorj.com. Do not delete it.

Push to `main` to deploy.
