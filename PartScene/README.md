# PartScene benchmark homepage

Website: [uan021112.github.io/PartScene/](https://uan021112.github.io/PartScene/)

PartScene is a benchmark introduced in [ParS3R](https://uan021112.github.io/ParS3R/) for hierarchical 3D scene understanding. This static project page presents the benchmark, its annotation and test-set generation tools, and four interactive scene annotations.

## Files

- `index.html`: benchmark overview, scene explorer, evaluation example, and resource links.
- `assets/app.js` and `assets/viewer.js`: scene loading, hierarchy navigation, and interactive 3D rendering.
- `assets/scenes/`: complete annotation trees and simplified geometry for the four web previews.
- `assets/config.js`: code and full-dataset release URLs. These are intentionally blank until those resources are published.
- `assets/vendor/`: locally bundled three.js, orbit controls, and license notices.

The preview geometry is simplified for browser display; the original annotation tree and node IDs are retained. These assets are visualization examples, not the full evaluation dataset. The original source-dataset licenses apply.

## Preview

From this directory, run `python -m http.server 8086` and open `http://localhost:8086/`. The viewer loads its scene files over HTTP. When working over SSH, forward the server port to your browser.

GitHub Pages publishes this directory from the repository's `main` branch. Keep asset paths relative so the site continues to work under `/PartScene/`.
