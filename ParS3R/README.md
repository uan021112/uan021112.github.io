# ParS3R project page

Website: [uan021112.github.io/ParS3R/](https://uan021112.github.io/ParS3R/)

A static academic project page inspired by [mip-NeRF 360](https://jonbarron.info/mipnerf360/). The page uses HTML, CSS, and JavaScript; no build step is required. GitHub Pages publishes it alongside the existing homepage from the repository's `main` branch.

- `index.html`: Project title, overview, resource links, method, qualitative comparisons, and video.
- `assets/styles.css`: Desktop and mobile layout.
- `assets/app.js`: Four scenes, synchronized local videos, hierarchy selection, comparison tabs, and figure enlargement.
- `assets/figures/`: WebP figures converted from the supplied PDFs.
- `assets/posters/`: Video posters for static previews and reduced-motion mode.
- `videos/3d/`: The supplied Truck, Building, Replica, and ScanNet++ animations.
- `videos/pars3r-overview-en.mp4`: The 60-second English overview of nine scenes, displayed first below the project header.
- `assets/posters/pars3r-overview-en.webp`: The English overview poster.
- The BibTeX section at `#citation` displays the author-supplied arXiv citation using the key `luan2026pars3r` and is linked from the section navigation. Its **Copy BibTeX** button copies the displayed entry and shows success feedback. If automatic copying is unavailable, the citation is selected for manual copying. Keep its displayed entry in sync with the PartScene page.
- `assets/citation.js`: Copies the displayed BibTeX to the clipboard and announces the result. The citation remains selectable without JavaScript.

The header lists **AAAI 2027** and the authors **Tianchi Luan, Yuze Wang, Yue Qi**. Tianchi Luan is the sole first author; only Yue Qi carries the corresponding-author marker (†).

The English overview below the project header includes narration, on-screen subtitles, and native playback controls. The video opens with Ramen input and reconstruction views, followed by Teatime. It shows nine selected scenes with synchronized RGB and part-feature views. Later indoor and outdoor results retain all three coarse, medium, and fine comparisons while enlarging each level in turn; the closing gallery also cycles through all three levels. It loads on demand and preserves the full 16:9 frame on mobile. The name is pronounced “parser”; the page and video retain the spelling ParS3R. The [YouTube walkthrough](https://youtu.be/Rh4_QUzuR-c) remains available farther down the page. The [code](https://github.com/uan021112/ParS3R) and [PartScene benchmark](https://uan021112.github.io/PartScene/) links are live. The header's Paper link and the resource section's Read paper button open the [arXiv PDF](https://arxiv.org/pdf/2612.09524). The resource section also links to the [arXiv abstract and citation metadata](https://arxiv.org/abs/2612.09524). The current Overview is based on the code repository.

Replica provides Fine and Coarse levels. The original filename `002-corase.mp4` is intentionally preserved in the scene mapping. All other scenes have Fine, Medium, and Coarse levels.

When updating the page, keep asset links relative to this directory and preserve the canonical URL and sharing-image metadata. Commit changes under `ParS3R/` and push to `main`; GitHub Pages will publish them automatically.
