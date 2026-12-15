# neurorj.com

The site is plain HTML with no build step. To preview it locally, run
`python3 -m http.server 4179 --bind 127.0.0.1` from this directory and visit
[the homepage](http://127.0.0.1:4179/).

- `index.html` has two bookmark links, Research CV and Demos and Tutorials.
  The labels and resting curves are in the HTML. `home/book.css` positions the
  artwork and `home/bookmarks.js` animates the ribbons.
- `home/turn.js` opens the book to the selected page. It positions that page’s
  `main.leaf` on the paper using the camera coordinates and WebP frames in
  `home/turn/`. Keep new links inside the page root-relative or absolute.
  The bookmarks work as ordinary links with reduced motion or JavaScript off.
  `home/volume.css` styles the pages. See `home/CREDITS.txt` for artwork and fonts.
- `research/index.html` is the Research CV. Each paper is an `<li>` with a linked
  title, authors paragraph and italic venue paragraph.
- `demos/index.html` lists the demos and tutorials. Add a section there for each new demo.
- `demos/gct/` is the interactive Generative Causal Testing tutorial.
- `demos/brain/` is the in-browser GPT-2 encoding model demo. Its files include
  `demo.js` (page logic), `tokenizer.js` (GPT-2 BPE), `gpt2_layer8_int8.onnx` (model),
  `weights.bin` (patch ridge weights and normalization) and the UTS03 flatmap layers.
- `CNAME` makes GitHub Pages serve at neurorj.com. Do not delete it.

Push to `main` to deploy.
