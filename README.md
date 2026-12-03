# Horalis Sundial website

The project homepage for Horalis Sundial: what it is, screenshots, downloads, and the privacy and code signing policy that SignPath requires on the project's home page. It's two static pages with no build step.

## Files

| Path | What it is |
|---|---|
| `index.html` | The home page. Search details (title, description, structured data, social preview) are in its `<head>`. |
| `setup.html` | The setup guide, with tabs for the parent website and the kids' PCs (Windows and Linux). Links like `setup.html#linux` open the right tab. |
| `styles.css` | Styles, including dark mode and phone layouts. |
| `assets/` | Logo, banner, screenshots and 3D models. The screenshots in `assets/shots/` were taken from a demo family (Ava and Leo). |
| `js/` | Scroll effects (`motion.js`), the live sundial (`sundial.js`), the viewer for other 3D models (`model.js`) and the setup guide's tabs and Copy buttons (`setup.js`). |
| `vendor/three/` | Three.js, the 3D library, with its license. |
| `assets/icons/` | Header icons. Features, Screenshots and Set up reuse Sundial's own icons; Download is drawn to match. The GitHub mark is from [Primer Octicons](https://github.com/primer/octicons) (MIT license). |
| Credits | The pattern in the lock screen picture is "Terrazzo - 1" from [pattern.monster](https://pattern.monster/) (MIT license), built from its open-source pattern data. |
| `robots.txt`, `sitemap.xml` | Tell search engines what to index. |
| `.nojekyll` | Makes GitHub Pages serve the files as they are. |

## Preview

The 3D models and scripts don't load from a file opened straight from the disk, so preview it through a small local server. From the workspace folder:

```powershell
node preview-site.mjs
```

Then open http://localhost:4173. Press Ctrl+C to stop it.

## Scrolling and 3D

- **Reveal:** anything with `data-reveal` fades up as it scrolls into view. Items inside `data-reveal-group` appear one after another.
- **Tilt-in:** `.tilt-in` with `data-scroll-progress` starts tilted back and flattens as it scrolls into place.
- **Parallax:** `data-parallax="0.12"` moves an element at a different speed from the page.
- **Scroll story:** `data-story` pins the screenshot frame while the steps scroll past, and flips to each step's screenshot.
- **Hover tilt:** `data-hover-tilt` tilts cards toward the mouse.
- **Reduced motion:** all of this turns off for visitors who ask their system for reduced motion.

The code is in `js/motion.js` and `js/model.js`. 3D uses [Three.js](https://threejs.org/) (MIT license), stored in `vendor/three/` so the site doesn't depend on another server.

## The sundial

The hero shows the sundial from `assets/logo-3d/Banner.blend` in real time (`js/sundial.js`), lit the way the `.blend` is:
- the same sun (strength 3.15, warm white, sharp shadows)
- the deep orange world color, reflected by the copper
- AgX color, like Blender's view transform
- black silhouette outlines and white crease lines, like the Freestyle line sets

As you scroll from the top of the page to the bottom, the sun follows its real path at 40° N from **noon to 6 PM**, and the gnomon's shadow sweeps across the afternoon hour lines. The light warms as the sun gets low. Once the hero scrolls away, a small copy of the dial docks in the bottom-right corner with the "time", so you can keep watching the shadow move.

- To see a fixed hour, add `?hour=15` (or any hour) to the address.
- Visitors who ask their system for reduced motion see it fixed at 3 PM, the logo's look.
- The hour range, latitude, sun and outline settings are constants at the top of `js/sundial.js`.

**After editing `Banner.blend`,** re-export the web model from the workspace folder:

```powershell
& "C:Program FilesBlender FoundationBlender 5.3lender.exe" -b assetslogo-3dBanner.blend --python assetslogo-3dexport-web.py -- siteassetsmodelssundial.glb
```

It exports the Plate, HourMarks and Gnomon objects with their materials, and doesn't change the `.blend`.

## 3D models

Put other models in `assets/models/`. Each slot tries its files in order, and shows the picture inside it if none loads or the browser can't do 3D.

| Slot | File | Until it exists |
|---|---|---|
| Phone over the big screenshot | `phone.glb` | the phone screenshot |
| Child's PC | `pc.glb` | the lock screen screenshot |

**Exporting from Blender:** File → Export → glTF 2.0, format **glTF Binary (.glb)**.
- Turn on **+Y Up** and **Apply Modifiers**.
- Under Materials, choose **Export**, and leave images on **Automatic** so textures are inside the file.
- Leave **Draco compression** off, because the site doesn't include the Draco decoder.
- Keep each file under about 5 MB.

**Size and position don't matter.** The model is centered and zoomed to fit its slot automatically. Point the front of the model toward Blender's **-Y** view (front view, numpad 1), which becomes the side facing the visitor.

**Screens:** name a material (or the mesh) **Screen**, and the slot's screenshot is shown on it, unlit and at full brightness. Unwrap the screen face to fill the whole 0–1 UV square, right side up.

**Tuning a slot** in `index.html`:
- `data-rotation="x,y,z"` sets the resting angle in degrees.
- `data-scroll-spin` sets how many degrees it turns while scrolling one screen height.
- `data-auto-spin` sets a slow constant spin in degrees per second.
- `data-exposure` makes it brighter or darker (1 is normal).
- `data-fov` sets the camera angle (30 by default; smaller is flatter).

## Publish on GitHub Pages

The site lives in the [`horalis1/sundial`](https://github.com/horalis1/sundial) repository and is served at https://horalis1.github.io/sundial/.

1. Create a public repository named `sundial` (no README, license or .gitignore).
2. From the workspace root, run `.\publish-site.ps1 -Message "Describe the change"`. It checks that every local link points to a real file, copies this folder's contents (not the `site` folder itself) into `.publish\sundial`, commits and pushes. `-StageOnly` copies without committing.
3. The first time, open **Settings → Pages** in the repository and choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. After a minute, the site is at https://horalis1.github.io/sundial/.
5. Add it to [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters), and submit `https://horalis1.github.io/sundial/sitemap.xml`, so it shows up in searches sooner. Search engines only read `robots.txt` at the root of a domain, so submitting the sitemap by hand matters here.

Keep every link relative (`assets/...`, not `/assets/...`), because the site is in the `/sundial/` folder. If the address changes, update it in `index.html` and `setup.html` (canonical link, `og:` tags and structured data), `robots.txt`, `sitemap.xml` and `publish-site.ps1`.
