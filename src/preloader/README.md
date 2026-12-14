# Fire Light Films match preloader

The homepage runs directly from `public/`. The Hostinger ZIP is ready to extract into the domain's web root, usually `public_html/`. It needs no build step or Node.js on the server. The separate source ZIP is a patch for the existing Fire Light Films project.

## Build and connect

1. Edit `start.html`, `fragment.html`, `preloader.css`, `Preloader.ts`, `effects.js` or `flame.frag.glsl` here. From the full project root run `node src/preloader/build.mjs` with Node 24 or newer. Repeat after changing opening assets, fonts or scripts. The build measures their file sizes, updates the inline style and match markers in `public/index.html` and generates `public/assets/app/{preloader,match-effects}.js`. For a separate static build, copy the contents of `public/` to the site's output folder.
2. Keep the first-paint script and markup at the start of the body. The homepage imports `assets/app/preloader.js`. It calls `preloader.start()` before importing `main.js`, then calls `init(preloader, mobile)`. The poster, logo, font readiness and module download use tracked promises. This site opens with interactive Three.js artwork and a local compressed still. There is no separate streaming hero video or external asset host.
3. In `main.js`, connect the GSAP ticker and the Three.js manager. The bundled vendor module exposes the manager constructor through TextureLoader. Each finished opening texture reports its URL once. Keep the filename list in `build.mjs` aligned with the opening set in CinematicStage.

```js
preloader.upgrade(gsap.ticker);
const LoadingManager = new TextureLoader().manager.constructor;
const manager = new LoadingManager(undefined, preloader.report);
await stage.loadAssets(manager);
stage.renderStep(0, 1, false);
await new Promise(resolve => stage.afterDraw(resolve));
```

4. Let `init` resolve after shader warm-up and the first GPU frame. The controller calls `preloader.complete()` when the tracked promises settle. Keep Lenis stopped until the `flf:revealed` event runs `startFilm`. That event follows removal of the overlay and unlocks the existing chapter sequence, beginning with The Spark. Later artwork loads as visitors approach or select the corresponding chapters.

## Check the experience

Serve over HTTP. A fresh session shows the full ignition. A fast reload in the same tab uses the shorter strike when the measured assets load quickly. Remove `flf:match:v1` from session storage to repeat the full version. Reduced motion uses a progress fill and illustrated chapters. At 12 seconds a stalled load can reveal the poster while the scene finishes. The inline watchdog also releases the page if the module cannot start.