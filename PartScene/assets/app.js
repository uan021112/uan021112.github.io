import { resources } from './config.js?v=2';
import { DEFAULT_HIERARCHY_DEPTH } from './hierarchy.js?v=1';

const $ = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('[data-scene]')];
const status = $('viewer-status');
const tree = $('hierarchy-tree');
const cache = new Map();
// Resolve assets beside this module, including when an SSH preview changes the page URL.
const assetURL = path => new URL(path, import.meta.url);
let viewer, activeData, activeNodes, loadId = 0, selected = null;
let expanded = new Set();
let colorFor = () => '#6699aa';
let mode = 'parts';
let controller;
let viewerModule;

for (const [key, url] of Object.entries(resources)) {
  if (!url || !/^https?:\/\//.test(url)) continue;
  document.querySelectorAll(`[data-resource="${key}"]`).forEach(button => {
    if (button.tagName === 'A') {
      button.href = url;
      return;
    }
    const link = document.createElement('a');
    link.className = button.className.replace('unavailable', '').trim();
    link.href = url;
    link.innerHTML = button.innerHTML;
    const sub = link.querySelector('.resource-sub');
    if (sub) sub.textContent = key === 'code' ? 'Annotation & test sets' : 'Get the benchmark';
    else link.textContent = key === 'code' ? 'View code' : 'Get dataset';
    button.replaceWith(link);
  });
}

class SceneRequestError extends Error {}

function setDepthControl(percent) {
  const control = $('level');
  control.value = percent;
  const label = `${control.value}%`;
  $('level-output').value = label;
  control.setAttribute('aria-valuetext', label);
  return Number(control.value) / 100;
}

async function request(url, signal, binary = false) {
  try {
    const response = await fetch(url, { signal, cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
    return await (binary ? response.arrayBuffer() : response.json());
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new SceneRequestError(`${url}\n${error.message}`, { cause: error });
  }
}

function showError(message, retry = false, detail = '') {
  status.replaceChildren();
  status.classList.add('error');
  status.hidden = false;
  const text = document.createElement('span');
  text.textContent = message;
  status.append(text);
  if (detail) {
    const details = document.createElement('details');
    details.className = 'load-error-details';
    const summary = document.createElement('summary');
    summary.textContent = 'Error details';
    const explanation = document.createElement('pre');
    explanation.textContent = detail;
    details.append(summary, explanation);
    status.append(details);
  }
  if (retry) {
    const button = document.createElement('button');
    button.className = 'text-button';
    button.textContent = 'Retry loading';
    button.onclick = () => loadScene(tabs.find(tab => tab.classList.contains('active')).dataset.scene);
    status.append(button);
  }
}

async function loadScene(id) {
  const version = ++loadId;
  controller?.abort();
  controller = new AbortController();
  tabs.forEach(tab => {
    const active = tab.dataset.scene === id;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  $('scene-panel').setAttribute('aria-labelledby', `tab-${id}`);
  $('scene-panel').setAttribute('aria-busy', 'true');
  status.classList.remove('error');
  status.innerHTML = '<span class="loading-ring"></span>Loading scene…';
  status.hidden = false;
  $('viewer-poster').src = assetURL(`images/${id}.webp`).href;
  $('viewer-poster').hidden = false;
  activeData = null;
  activeNodes = null;
  tree.replaceChildren();
  $('selection-path').textContent = 'Loading hierarchy…';
  $('selection-meta').textContent = '';
  try {
    const base = path => assetURL(`scenes/${id}/${path}`);
    let loaded = cache.get(id);
    if (!loaded) {
      const data = await request(base('scene.json'), controller.signal);
      const [positions, colors, indices] = await Promise.all([
        request(base('positions.bin'), controller.signal, true),
        request(base('colors.bin'), controller.signal, true),
        data.hasMeshes ? request(base('indices.bin'), controller.signal, true) : Promise.resolve(null),
      ]);
      loaded = { data, positions, colors, indices };
      cache.set(id, loaded);
    }
    if (version !== loadId) return;
    activeData = loaded.data;
    activeNodes = new Map(activeData.nodes.map(n => [n.id, n]));
    selected = null;
    const firstBranch = activeData.nodes.find(n => n.parent === activeData.root && n.children.length);
    expanded = new Set([activeData.root, ...(firstBranch ? [firstBranch.id] : [])]);
    $('node-search').value = '';
    const depth = setDepthControl(DEFAULT_HIERARCHY_DEPTH * 100);
    $('explode').value = 0;
    $('explode-output').value = '0%';
    $('show-shell').checked = false;
    $('isolate').checked = false;
    $('node-stats').textContent = `${activeData.nodeCount} nodes · ${activeData.leafCount} leaves`;
    $('scene-source').textContent = activeData.dataset.toUpperCase();
    $('scene-id').textContent = id;
    renderTree();
    selectionDetails();
    try {
      viewerModule ??= import('./viewer.js?v=4');
      const module = await viewerModule;
      if (version !== loadId) return;
      colorFor = module.nodeColor;
      viewer ??= new module.SceneViewer($('scene-canvas'), id => selectNode(id, true));
      viewer.setData(loaded.data, loaded.positions, loaded.colors, loaded.indices);
      viewer.update({ mode, depth });
      renderTree();
      $('viewer-poster').hidden = true;
      status.hidden = true;
      $('scene-panel').dataset.loaded = id;
    } catch (error) {
      console.error(error);
      const webglUnavailable = /webgl|graphics context/i.test(error.message);
      showError(webglUnavailable
        ? 'The 3D viewer needs WebGL. You can still explore the complete annotation hierarchy alongside the scene preview.'
        : 'The scene could not be displayed. Try reloading it.', !webglUnavailable, error.message);
    }
  } catch (error) {
    if (version !== loadId || error.name === 'AbortError') return;
    console.error(error);
    showError(error instanceof SceneRequestError
      ? 'A scene file could not be loaded. Retry, or check the file listed below.'
      : 'The scene viewer could not start. Reload the page to get the latest version.', true, error.message);
  } finally {
    if (version === loadId) $('scene-panel').setAttribute('aria-busy', 'false');
  }
}

function descendantCount(node) {
  return node.children.reduce((sum, id) => sum + 1 + descendantCount(activeNodes.get(id)), 0);
}

function pathFor(id) {
  const path = [];
  let node = activeNodes?.get(id);
  while (node) { path.unshift(node); node = activeNodes.get(node.parent); }
  return path;
}

function renderTree() {
  if (!activeData) return;
  const scroll = tree.scrollTop;
  tree.replaceChildren();
  const query = $('node-search').value.trim().toLowerCase();
  const included = new Set();
  if (query) {
    activeData.nodes.filter(n => n.name.toLowerCase().includes(query) || String(n.id) === query).forEach(n => pathFor(n.id).forEach(p => included.add(p.id)));
    if (!included.size) {
      const empty = document.createElement('p');
      empty.className = 'tree-empty';
      empty.textContent = `No nodes match “${$('node-search').value.trim()}”. Try chair, table, or a node ID.`;
      tree.append(empty);
      return;
    }
  }
  const list = document.createElement('ul');
  list.className = 'tree-list';
  function appendNode(id, parent) {
    if (query && !included.has(id)) return;
    const node = activeNodes.get(id);
    const item = document.createElement('li');
    const row = document.createElement('div');
    row.className = 'tree-row' + (selected === id ? ' selected' : '');
    row.dataset.nodeId = id;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tree-toggle';
    toggle.disabled = !node.children.length;
    const open = query ? true : expanded.has(id);
    toggle.setAttribute('aria-label', `${open ? 'Collapse' : 'Expand'} ${node.name}`);
    if (node.children.length) toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = '<span class="chevron" aria-hidden="true">›</span>';
    toggle.onclick = () => {
      open ? expanded.delete(id) : expanded.add(id);
      renderTree();
      tree.querySelector(`[data-node-id="${id}"] .tree-toggle`)?.focus({ preventScroll: true });
    };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'node-button';
    button.setAttribute('aria-pressed', String(selected === id));
    button.setAttribute('aria-label', `${id === activeData.root ? 'Scene' : node.name}, node ${id}, ${node.children.length ? descendantCount(node) + ' descendants' : 'leaf part'}`);
    button.title = `${node.name} · Node ${id}`;
    const dot = document.createElement('span');
    dot.className = 'node-dot';
    dot.style.backgroundColor = colorFor(id);
    const name = document.createElement('span');
    name.className = 'node-name';
    name.textContent = id === activeData.root ? 'Scene' : node.name.replaceAll('_', ' ');
    button.append(dot, name);
    if (node.children.length) {
      const count = document.createElement('span');
      count.className = 'node-count';
      count.textContent = node.children.length;
      button.append(count);
    }
    button.onclick = () => {
      selectNode(id);
      tree.querySelector(`[data-node-id="${id}"] .node-button`)?.focus({ preventScroll: true });
    };
    row.append(toggle, button);
    item.append(row);
    if (node.children.length && open) {
      const children = document.createElement('ul');
      children.className = 'tree-list tree-children';
      node.children.forEach(child => appendNode(child, children));
      item.append(children);
    }
    parent.append(item);
  }
  appendNode(activeData.root, list);
  tree.append(list);
  tree.scrollTop = scroll;
}

function selectNode(id, reveal = false) {
  if (!activeData) return;
  selected = id === activeData.root ? null : id;
  if (selected !== null) {
    pathFor(id).forEach(node => expanded.add(node.id));
    if (reveal) $('node-search').value = '';
  }
  viewer?.update({ selected });
  renderTree();
  selectionDetails();
  if (reveal) {
    const row = tree.querySelector(`[data-node-id="${id}"]`);
    if (row) tree.scrollTop += row.getBoundingClientRect().top - tree.getBoundingClientRect().top - 14;
  }
}

function selectionDetails() {
  if (!activeData) return;
  const path = selected === null ? [] : pathFor(selected);
  $('selection-path').textContent = path.length ? path.map((n, i) => i ? n.name.replaceAll('_', ' ') : 'Scene').join(' › ') : 'Scene';
  const node = activeNodes.get(selected);
  $('selection-meta').textContent = node ? `Node ${node.id} · Depth ${node.depth} · ${node.children.length ? descendantCount(node) + ' descendants' : 'Leaf part'}` : 'Select a node to highlight its geometry.';
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => loadScene(tab.dataset.scene));
  tab.addEventListener('keydown', e => {
    let next;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (e.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    e.preventDefault();
    tabs[next].focus();
    loadScene(tabs[next].dataset.scene);
  });
});
$('node-search').addEventListener('input', renderTree);
$('expand-tree').onclick = () => { if (!activeData) return; expanded = new Set(activeData.nodes.map(n => n.id)); renderTree(); };
$('collapse-tree').onclick = () => { if (!activeData) return; expanded = new Set([activeData.root]); renderTree(); };
$('clear-selection').onclick = () => { if (activeData) selectNode(activeData.root); };
$('explode').addEventListener('input', e => { $('explode-output').value = e.target.value + '%'; viewer?.update({ explode: Number(e.target.value) / 100 }); });
$('level').addEventListener('input', e => {
  if (!activeData) return;
  const depth = setDepthControl(e.target.value);
  viewer?.update({ depth });
});
$('show-shell').onchange = e => viewer?.update({ shell: e.target.checked });
$('isolate').onchange = e => viewer?.update({ isolate: e.target.checked });
$('focus-selection').onclick = () => viewer?.frame(true);
$('rotate-view').onclick = () => {
  const enabled = $('rotate-view').getAttribute('aria-pressed') !== 'true';
  $('rotate-view').setAttribute('aria-pressed', String(enabled));
  viewer?.setAutoRotate(enabled);
};
$('reset-view').onclick = () => {
  if (!activeData) return;
  $('explode').value = 0; $('explode-output').value = '0%';
  const depth = setDepthControl(DEFAULT_HIERARCHY_DEPTH * 100);
  $('show-shell').checked = false; $('isolate').checked = false;
  $('rotate-view').setAttribute('aria-pressed', 'false');
  viewer?.setAutoRotate(false);
  selected = null;
  $('node-search').value = '';
  expanded = new Set([activeData.root]);
  viewer?.update({ selected, explode: 0, depth, shell: false, isolate: false });
  viewer?.frame();
  renderTree(); selectionDetails();
};
document.querySelectorAll('[data-mode]').forEach(button => {
  button.onclick = () => {
    mode = button.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
    viewer?.update({ mode });
  };
});
$('fullscreen-view').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('scene-panel').requestFullscreen();
  } catch { $('fullscreen-view').title = 'Fullscreen is unavailable in this browser.'; }
};
if (!$('scene-panel').requestFullscreen) $('fullscreen-view').hidden = true;
document.addEventListener('viewer-context-lost', () => {
  $('viewer-poster').hidden = false;
  showError('The browser paused the 3D graphics context. Reload this page to resume; the hierarchy is still available.');
});

// Expose read-only diagnostics for reproducible browser checks, not data mutation.
Object.defineProperty(window, 'partsceneStatus', { get: () => ({
  scene: activeData?.id, selected, nodeCount: activeData?.nodeCount,
  renderedParts: viewer?.parts.filter(p => p.object.visible === true).length,
  explodedParts: viewer?.parts.filter(p => p.object.visible === true && p.object.position.lengthSq() > 0).length,
  visibilityIsBoolean: viewer?.parts.every(p => typeof p.object.visible === 'boolean'),
  explode: viewer?.state.explode, depth: viewer?.state.depth, mode,
  camera: viewer?.camera.position.toArray(),
  hierarchyGroups: viewer?.parts.map(({ node, object }) => ({
    leafId: node.id, ancestorId: object.userData.cutId, visible: object.visible,
    position: object.position.toArray(),
  })),
}) });
loadScene('room_0');
