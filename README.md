# Oral Atlas

An interactive 3D dental atlas. It fades in on a bare upper and lower arch:
click any tooth for its name and timing, scrub from birth to adulthood, study a
cutaway tooth, apply plaque/decay to any tooth, inspect gum conditions, and use
the two-minute brushing timer.

The model is intentionally a dental cutaway: there are no lips, tongue, palate,
or throat, and no lip frame. The gums are a continuous denture-style base whose
margin is fitted to each crown at its true cervical height. The base sits behind
the enamel at the sides, so it never projects in front of the teeth. The decay
lesson steps through three common cavity sites with the arrow keys, and the gum
lesson renders gingivitis, periodontitis and canker sores as soft-tissue lesions.

## Growth

- Five search-friendly guides live under `learn/`, each with a lazy-loaded 3D
  embed of the relevant state.
- `assets/share.png` is the 1200×630 Open Graph / Twitter card.
- `sitemap.xml` and `robots.txt` cover the atlas and the guides.
- Pageviews are collected by Counter.dev through `js/analytics.js`; embeds are
  excluded. The account is `seanoralatlas` (credentials are kept outside this
  repository).

## Share

- Permanent site: <https://seanmckay09-design.github.io/oral-atlas/>
- Source: <https://github.com/seanmckay09-design/oral-atlas>

Updates are published by committing and pushing to `main`; GitHub Pages rebuilds
the site automatically.

## Run

```sh
cd ~/workspace/oral-atlas
python3 serve.py 4174
```

Open <http://localhost:4174/?v=10>. `serve.py` sends no-store headers so the
browser never keeps an old build. The older `python3 -m http.server` also serves
the files, but use the versioned `?v=10` URL after an update.

## What is here

- `index.html` — page shell, sidebar, timeline, panels, anatomy modal
- `js/data.js` — 20 primary and 32 permanent teeth, FDI numbers, eruption and
  shedding ages, and the educational copy
- `js/geometry.js` — procedural crowns, roots, cusps, crown cross-sections, and
  the cutaway tooth
- `js/mouth.js` — the scalloped gingival base, fitted per tooth, with
  interdental papillae
- `js/lesions.js` — plaque, white-spot lesions, and cavity/pulp meshes
- `js/scene.js` — renderer, placement, age animation, picking, camera moves,
  decay stages, and surface-conforming gum lesions
- `js/anatomy.js` — the layered side-cut and top-slice viewer
- `js/main.js` — timeline playback, sidebar modes, care guide, timer, toasts
- `css/style.css` — layout, type, and responsive rules
- `css/learn.css` — the guide pages
- `learn/` — five dental guides with embedded 3D states
- `js/analytics.js` — privacy-friendly Counter.dev pageviews, skipped in embeds
- `assets/share.png` — social share card
- `serve.py` — cache-free local development server
- `vendor/` — local Three.js and OrbitControls

## Handy URL states

- `?age=6.5` — open at a specific age
- `?view=front|close|top|side|far` — alternate camera checks
- `?demo=care|anatomy|decay|gums|wisdom&stage=0..3` — open a feature directly; in Cavity/Pulp use ← → to move the lesion
- `?fdi=36&age=14` — select a tooth by FDI number
- `?gums=0` or `?teeth=0` — hide layers for inspection
- `?embed=1` — hide the atlas UI for an iframe or kiosk

## Note

This is an educational model, not a diagnosis. Anatomy is simplified and not to
scale. If something hurts, see a dentist.
