"use strict";

// Each entry maps to a supplied video. Replica has two hierarchy levels.
const scenes = {
  truck: { label: "Truck", levels: { fine: "002-fine", medium: "003-medium", coarse: "004-coarse" } },
  building: { label: "Building", levels: { fine: "002-fine", medium: "003-medium", coarse: "004-coarse" } },
  replica: { label: "Replica", levels: { fine: "003-fine", coarse: "002-corase" } },
  scannet: { label: "ScanNet++", levels: { fine: "004-fine", medium: "003-medium", coarse: "002-coarse" } },
};
const levelNames = { fine: "Fine", medium: "Medium", coarse: "Coarse" };
const viewer = document.getElementById("scene-viewer");
const videos = ["scene-rgb", "scene-pca", "scene-parts"].map((id) => document.getElementById(id));
const levelSelect = document.getElementById("hierarchy-level");
const playButton = document.getElementById("playback-toggle");
const progress = document.getElementById("video-progress");
const status = document.getElementById("viewer-status");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let currentScene = "truck";
let currentLevel = "fine";
let wantsPlayback = !reducedMotion.matches;
let inView = false;
let hasLoaded = false;
let loading = false;
let loadVersion = 0;

function updatePlaybackButton() {
  const playing = videos.some((video) => !video.paused);
  const label = loading ? "Loading" : playing ? "Pause" : "Play";
  playButton.querySelector("span").textContent = label;
  playButton.querySelector("use").setAttribute("href", playing ? "#icon-pause" : "#icon-play");
  playButton.setAttribute("aria-label", `${label} scene animations`);
  playButton.disabled = loading;
  progress.disabled = loading || !hasLoaded;
}

function updateSceneLabels() {
  const scene = scenes[currentScene];
  document.querySelectorAll("[data-scene]").forEach((button) => {
    const selected = button.dataset.scene === currentScene;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  levelSelect.replaceChildren(...Object.keys(scene.levels).map((level) => {
    const option = new Option(levelNames[level], level);
    option.selected = level === currentLevel;
    return option;
  }));
  document.getElementById("level-caption").textContent = `${levelNames[currentLevel]} granularity`;
  status.textContent = `${scene.label} · ${levelNames[currentLevel]}`;
  ["RGB reconstruction", "part feature PCA", `${currentLevel} parts`].forEach((label, index) => {
    videos[index].setAttribute("aria-label", `${scene.label}: ${label}`);
  });
}

async function syncPlayback() {
  if (!hasLoaded || loading || !wantsPlayback || !inView || document.hidden) {
    videos.forEach((video) => video.pause());
    updatePlaybackButton();
    return;
  }
  const version = loadVersion;
  const results = await Promise.allSettled(videos.map((video) => video.play()));
  if (version !== loadVersion) return;
  if (results.some((result) => result.status === "rejected")) {
    videos.forEach((video) => video.pause());
    wantsPlayback = false;
    status.textContent = "Press Play to start.";
  }
  updatePlaybackButton();
}

function loadVideo(video, basename) {
  return new Promise((resolve) => {
    let timeout;
    function finish(success) {
      clearTimeout(timeout);
      video.removeEventListener("loadeddata", ready);
      video.removeEventListener("error", failed);
      resolve(success);
    }
    const ready = () => finish(true);
    const failed = () => finish(false);
    video.addEventListener("loadeddata", ready, { once: true });
    video.addEventListener("error", failed, { once: true });
    timeout = setTimeout(failed, 15000);
    video.poster = `assets/posters/${currentScene}-${basename}.webp`;
    video.src = `videos/3d/${currentScene}/${basename}.mp4`;
    video.muted = true;
    video.preload = "auto";
    video.load();
  });
}

async function loadScene() {
  const version = ++loadVersion;
  loading = true;
  hasLoaded = false;
  videos.forEach((video) => video.pause());
  progress.value = "0";
  progress.setAttribute("aria-valuetext", "0%");
  updateSceneLabels();
  updatePlaybackButton();
  const sources = ["000-rgb", "001-pca", scenes[currentScene].levels[currentLevel]];
  const results = await Promise.all(videos.map((video, index) => loadVideo(video, sources[index])));
  if (version !== loadVersion) return;
  loading = false;
  hasLoaded = results.every(Boolean);
  if (!hasLoaded) {
    status.textContent = "Unable to load. Press Play to retry.";
    updatePlaybackButton();
    return;
  }
  videos.forEach((video) => { video.currentTime = 0; });
  await syncPlayback();
}

document.querySelectorAll("[data-scene]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.scene === currentScene) return;
    currentScene = button.dataset.scene;
    if (!scenes[currentScene].levels[currentLevel]) currentLevel = "fine";
    loadScene();
  });
});

levelSelect.addEventListener("change", () => {
  currentLevel = levelSelect.value;
  loadScene();
});

playButton.addEventListener("click", () => {
  wantsPlayback = videos.every((video) => video.paused);
  status.textContent = `${scenes[currentScene].label} · ${levelNames[currentLevel]}`;
  if (!hasLoaded) loadScene();
  else syncPlayback();
});

progress.addEventListener("input", () => {
  const fraction = Number(progress.value) / 1000;
  videos.forEach((video) => {
    if (Number.isFinite(video.duration)) video.currentTime = fraction * Math.max(0, video.duration - 0.01);
  });
  progress.setAttribute("aria-valuetext", `${Math.round(fraction * 100)}%`);
});

videos[0].addEventListener("timeupdate", () => {
  const master = videos[0];
  if (loading || !hasLoaded || !Number.isFinite(master.duration)) return;
  progress.value = String(Math.round(master.currentTime / master.duration * 1000));
  progress.setAttribute("aria-valuetext", `${Math.round(master.currentTime / master.duration * 100)}%`);
  // Correct drift and loop boundaries without forcing a seek on every frame.
  videos.slice(1).forEach((video) => {
    if (video.readyState >= 2 && Math.abs(video.currentTime - master.currentTime) > 0.15) {
      video.currentTime = master.currentTime;
    }
  });
});

if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && !hasLoaded && !loading) loadScene();
    else syncPlayback();
  }, { threshold: 0.1 }).observe(viewer);
} else {
  inView = true;
  loadScene();
}
document.addEventListener("visibilitychange", syncPlayback);
reducedMotion.addEventListener("change", (event) => {
  if (event.matches) { wantsPlayback = false; syncPlayback(); }
});
updatePlaybackButton();

const comparisons = {
  segmentation: {
    file: "compare", width: 2200, height: 1296,
    alt: "Part segmentation comparisons showing RGB images, ground truth, OmniSeg3D, THGS, SAGA, IGGT, and ParS3R.",
    caption: "Qualitative part segmentation alongside ground truth and the baselines shown in the supplied comparison figure.",
  },
  reconstruction: {
    file: "more3d", width: 2200, height: 1639,
    alt: "ParS3R and IGGT reconstructions of outdoor and indoor scenes, with RGB, feature PCA, and three hierarchy levels.",
    caption: "Multi-view 3D reconstructions with RGB appearance, feature PCA, and hierarchical region assignments. ParS3R and IGGT are shown for each scene.",
  },
  challenging: {
    file: "ood", width: 2200, height: 992,
    conditions: ["Dark", "Blur", "Dynamic"],
    alt: "Reconstruction under challenging conditions. Top row: a dark scene. Middle row: blurry input images. Bottom row: a dynamic scene. Columns show input images, RGB, feature PCA, and three hierarchy levels.",
    caption: "Top to bottom: dark scenes, blurry images, and dynamic scenes. Each row shows input images, RGB reconstruction, part-feature PCA, and three levels of hierarchical segmentation.",
  },
  ablation: {
    file: "ablation", width: 2200, height: 1171,
    alt: "Feature visualizations comparing appearance-only, geometry-only, flat supervision, per-view supervision, and the full model.",
    caption: "Ablation visualizations for appearance, geometry, flat supervision, and per-view supervision, alongside the full model.",
  },
};
const comparisonTabs = [...document.querySelectorAll("[data-comparison]")];
function selectComparison(tab) {
  comparisonTabs.forEach((button) => {
    const selected = button === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  const entry = comparisons[tab.dataset.comparison];
  const img = document.getElementById("comparison-image");
  img.src = `assets/figures/${entry.file}.webp`;
  img.alt = entry.alt;
  img.width = entry.width;
  img.height = entry.height;
  const conditions = entry.conditions ?? [];
  const rowLabels = document.getElementById("condition-row-labels");
  rowLabels.replaceChildren(...conditions.map((condition) => {
    const label = document.createElement("span");
    label.textContent = condition;
    return label;
  }));
  rowLabels.hidden = conditions.length === 0;
  document.getElementById("comparison-panel").classList.toggle("has-condition-labels", conditions.length > 0);
  document.getElementById("comparison-panel").setAttribute("aria-labelledby", tab.id);
  document.getElementById("comparison-caption").textContent = entry.caption;
  document.getElementById("comparison-enlarge").dataset.caption = entry.caption;
}
comparisonTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectComparison(tab));
  tab.addEventListener("keydown", (event) => {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % comparisonTabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + comparisonTabs.length) % comparisonTabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = comparisonTabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    selectComparison(comparisonTabs[next]);
    comparisonTabs[next].focus();
  });
});

const dialog = document.getElementById("figure-dialog");
document.querySelectorAll("[data-lightbox]").forEach((button) => {
  button.addEventListener("click", () => {
    const source = button.querySelector("img");
    const image = document.getElementById("lightbox-image");
    image.src = source.getAttribute("src");
    image.alt = source.alt;
    document.getElementById("lightbox-caption").textContent = button.dataset.caption;
    dialog.showModal();
  });
});
document.getElementById("lightbox-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});

document.getElementById("load-video").addEventListener("click", () => {
  const iframe = document.createElement("iframe");
  iframe.src = "https://www.youtube-nocookie.com/embed/Rh4_QUzuR-c?autoplay=1&rel=0";
  iframe.title = "ParS3R project video";
  iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.allowFullscreen = true;
  document.getElementById("youtube-player").replaceChildren(iframe);
  iframe.focus();
});


// Keep the first-page overview idle until the visitor explicitly starts it.
// Without JavaScript, the video's native controls remain available.
const overviewVideo = document.querySelector("#intro-video video");
const overviewPlay = document.getElementById("play-overview");
if (overviewVideo && overviewPlay) {
  overviewVideo.controls = false;
  overviewPlay.hidden = false;
  overviewPlay.addEventListener("click", async () => {
    overviewPlay.hidden = true;
    overviewVideo.controls = true;
    try {
      await overviewVideo.play();
    } catch {
      overviewVideo.controls = false;
      overviewPlay.hidden = false;
      overviewPlay.querySelector(".intro-play-label").textContent = "Try again";
    }
  });
}
