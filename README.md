# uan021112.github.io

A static academic homepage based on [Jon Barron's website](https://jonbarron.info/) and its [source code](https://github.com/jonbarron/jonbarron.github.io). No build tools are required.

## Editing content

- `index.html`: Homepage structure, including the English and Chinese names, biography, laboratory and advisor links, and contact details. Publications contains papers and shared authorship notes. Services lists ICASSP 2027 under Conference Reviewer. Add journal reviewing experience separately under Journal Reviewer when applicable. The Misc. section below introduces the design background and links to Art & Design.
- `stylesheet.css`: Centered layout, typography, links, and responsive styles.
- `favicon.svg`: Blue rounded-square browser tab icon with a white TC monogram, shared by the homepage and Art & Design. The letters use vector paths without a font dependency. `favicon.ico` provides 16, 32, and 48 px fallbacks; regenerate it with `convert -background none -density 384 favicon.svg -resize 256x256 -define icon:auto-resize=48,32,16 favicon.ico` after changing the SVG.
- `avatar.js`: Avatar interaction. The first four activations keep the original image; the fifth switches to `images/hi.png`; the sixth restores the original and resets the counter. Mouse, touch, and keyboard Enter/Space share the same counter, which resets on reload.
- `pronunciation.js`: The small `!` beside the name displays the standard Pinyin `Tiānchí Luán` and IPA pronunciation. It supports hover, click/touch, and keyboard focus. Escape, moving focus away, or clicking outside closes the tooltip; moving the pointer away also closes it when the trigger is not focused.
- The `show selected / show all` controls beside Publications use native radio inputs and CSS, so they also work when opening `index.html` directly or with JavaScript disabled. Selected papers are shown by default, and the active option is underlined. Only ParS3R (AAAI 2027) is selected, marked with `data-selected` on its `.publication` entry. The controls support clicking, tapping, and keyboard navigation with Tab and the arrow keys.
- `images/avatar.png`: Original profile photo. Displayed at up to 200px on desktop and 160px on mobile, with a circular crop that preserves space above the head without changing the source image.
- `images/hi.png`: Alternate avatar, displayed in the same circular area as the original.
- `images/wechat.jpg`: Original WeChat QR code, kept in JPEG format and opened through the WeChat contact link.
- `images/parser.jpg`: ParS3R figure showing the input photographs and the reconstructed 3D point cloud with hierarchical labels. The publication thumbnail links to this original JPEG.
- `images/feed-forward-ar-teaser.png`: Illustration for the mobile AR paper, taken from the [original used in the project README](https://github.com/uan021112/Feed-forward_model_meets_AR/blob/main/assets/teaser.png). The image appears beside the text on desktop and above it on mobile. Its full aspect ratio is preserved, and clicking the thumbnail opens the original.
- `images/varrecsplat.png`: VarRecSplat figure comparing single-view 2D question answering with multi-view 3D scene question answering. The publication thumbnail links to this original PNG.
- `art-design/index.html`: Art & Design gallery at `/art-design/`, sharing the homepage stylesheet and providing a link back home. The gallery uses two columns on desktop and one on mobile, with the dormitory bed labels spanning the full row. The complete recruitment graphic is available in a height-limited scrolling region that also supports keyboard scrolling when focused.
- `images/art-design/`: Original artwork with English filenames: `dormitory-bed-labels.jpg`, `youth-league-recruitment.jpg`, and `freshman-welcome-poster.jpg`.
- `youth-league-recruitment-preview.jpg` and `freshman-welcome-poster-preview.jpg`: Lightweight gallery previews in the same artwork directory. They do not overwrite the originals. Each work links to its original image; the recruitment original is approximately 64 MB and loads only when its full-image link is opened.
- When changing the name, update the page `title`, avatar `alt`, and the Pinyin and IPA in the pronunciation tooltip. Replace `images/avatar.png` to update the profile photo, and use only valid personal links.
- Contact links are in `.profile-links`: Email, CV, Google Scholar, WeChat, and GitHub. To update the CV, run `latexmk -pdf -outdir=build main.tex` inside the local `PhD_Application_CV/` directory, then copy `build/main.pdf` to [PhD_Application_CV.pdf](PhD_Application_CV.pdf) at the repository root. The editable LaTeX project and its original ZIP stay local; only the PDF is published.
- Keep the footer attribution and its links to Jon Barron's website and source repository.
- Paper entries in Publications are inside `.publications`. Venue lines in `.publication-status` italicize concise conference or journal names with years (*AAAI 2027*, *ICXR 2026* (Oral); under review at *Computers & Graphics*, and *IEEE ICME 2026*), keeping presentation and review notes roman and unlinked. Resource links in `.publication-links` use unified semantic labels in the order `Project Page` / `Paper` / `Code` (omitting unavailable items), and each paper title links to its primary resource (`Project Page` when available, otherwise `Paper`): ParS3R links to its [project homepage](https://uan021112.github.io/ParS3R/), [arXiv paper](https://arxiv.org/abs/2612.09524), and [code repository](https://github.com/uan021112/ParS3R); the mobile AR entry links to its [SSRN preprint](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7619744) and [code repository](https://github.com/uan021112/Feed-forward_model_meets_AR); VarRecSplat links to its [IEEE Xplore paper](https://ieeexplore.ieee.org/document/11791894). For a paper without a thumbnail, use `.publication-details` alone; it spans the full row.
- Authors are listed in `.publication-authors` in the confirmed order. Tianchi Luan is bold black text; the remaining authors are blue. Add links for known homepages and leave other names as plain text.
- Tianchi Luan is the sole first author of ParS3R. `.authorship-legend` provides shared notation for Publications: `†` means Corresponding author. Chen Wang appears before Minghuan Liu and is marked with `†`; Yuze Wang and Yue Qi are marked with `†` on VarRecSplat. Add symbols only for confirmed authorship roles.

The site retains the template's Lato font, loaded from Google Fonts, with system fonts as a fallback.

## Local preview

```sh
python3 -m http.server 10924 --bind 0.0.0.0
```

Open <http://127.0.0.1:10924/> on this machine. Other devices on the same network can use `http://YOUR_LAN_IP:10924/`. The Art & Design gallery is at `/art-design/`. GitHub Pages can serve the site directly from the repository root without installing dependencies.
