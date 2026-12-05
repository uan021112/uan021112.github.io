import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DEFAULT_HIERARCHY_DEPTH, normalizedAncestorId } from './hierarchy.js?v=1';

// Adapted from collectExplosionLeaves / showExplosionTreeNode in the
// 3D-Hierarchal-Annotator. Keep each leaf's real geometry and move its active
// hierarchy group radially away from the selected subtree's bounding-box center.
// The original masks remain untouched; the web assets are sampled derivatives.
const palette = ['#4d91b0', '#ce9b65', '#8d92c7', '#78a58f', '#c27e79', '#aa94b7', '#a7b560', '#65a9ad', '#c992b3', '#8ca4bd', '#c0af89', '#8aaf77'];
export const nodeColor = id => palette[((Number(id) * 7) + 2) % palette.length];

export class SceneViewer {
  constructor(canvas, onPick) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(getComputedStyle(canvas).getPropertyValue('--soft').trim() || '#f6f8fa');
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc0cbd5, 2));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(6, 12, 7);
    this.scene.add(keyLight);
    this.camera = new THREE.PerspectiveCamera(39, 1, 0.01, 250);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 45;
    this.controls.autoRotateSpeed = 0.65;
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.parts = [];
    this.nodes = new Map();
    this.state = { depth: DEFAULT_HIERARCHY_DEPTH, explode: 0, mode: 'parts', shell: false, isolate: false, selected: null };
    this.dirty = true;
    this.visible = true;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Points.threshold = 0.035;
    let pointerStart = null;
    canvas.addEventListener('pointerdown', e => { pointerStart = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', e => {
      if (!pointerStart || Math.hypot(e.clientX - pointerStart[0], e.clientY - pointerStart[1]) > 5) return;
      pointerStart = null;
      const rect = canvas.getBoundingClientRect();
      this.raycaster.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1), this.camera);
      const hit = this.raycaster.intersectObjects(this.parts.filter(p => p.object.visible).map(p => p.object))[0];
      if (hit) onPick(hit.object.userData.nodeId);
    });
    canvas.addEventListener('keydown', e => {
      const orbit = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
      if (e.key === 'ArrowLeft') orbit.theta -= 0.12;
      else if (e.key === 'ArrowRight') orbit.theta += 0.12;
      else if (e.key === 'ArrowUp') orbit.phi -= 0.10;
      else if (e.key === 'ArrowDown') orbit.phi += 0.10;
      else if (e.key === '+' || e.key === '=') orbit.radius *= 0.9;
      else if (e.key === '-') orbit.radius *= 1.1;
      else return;
      e.preventDefault();
      orbit.radius = THREE.MathUtils.clamp(orbit.radius, this.controls.minDistance, this.controls.maxDistance);
      orbit.makeSafe();
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSpherical(orbit));
      this.controls.update();
      this.dirty = true;
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.dirty = true;
    });
    this.visibilityObserver.observe(canvas);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('viewer-context-lost'));
    });
    this.animate();
  }

  resize() {
    const { width, height } = this.canvas.parentElement.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  animate = () => {
    this.animation = requestAnimationFrame(this.animate);
    if (!this.visible || document.hidden) return;
    this.controls.update();
    if (this.dirty || this.controls.autoRotate) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  };

  setData(data, positionBuffer, colorBuffer, indexBuffer) {
    this.parts.forEach(({ object }) => { object.geometry.dispose(); object.material.dispose(); });
    this.group.clear();
    this.parts = [];
    this.data = data;
    this.nodes = new Map(data.nodes.map(node => [node.id, { ...node }]));
    const positions = new Float32Array(positionBuffer);
    const rgb = new Uint8Array(colorBuffer);
    const indices = indexBuffer ? new Uint32Array(indexBuffer) : null;
    if (positions.length !== data.pointCount * 3 || rgb.length !== data.pointCount * 3) throw new Error('Scene geometry is incomplete.');
    const linear = new Float32Array(rgb.length);
    const shading = new Float32Array(rgb.length);
    const lookup = Array.from({ length: 256 }, (_, i) => THREE.ColorManagement.toWorkingColorSpace(new THREE.Color(i / 255, i / 255, i / 255), THREE.SRGBColorSpace).r);
    for (let i = 0; i < rgb.length; i += 3) {
      linear[i] = lookup[rgb[i]];
      linear[i + 1] = lookup[rgb[i + 1]];
      linear[i + 2] = lookup[rgb[i + 2]];
      const value = 0.48 + (rgb[i] + rgb[i + 1] + rgb[i + 2]) / 765 * 0.52;
      shading[i] = shading[i + 1] = shading[i + 2] = value;
    }
    for (const node of this.nodes.values()) {
      node.path = [];
      let current = node;
      while (current) { node.path.unshift(current.id); current = this.nodes.get(current.parent); }
      node.box = new THREE.Box3();
      if (node.bounds) node.box.set(new THREE.Vector3(...node.bounds[0]), new THREE.Vector3(...node.bounds[1]));
    }
    const ordered = [...this.nodes.values()].sort((a, b) => b.depth - a.depth);
    for (const node of ordered) {
      if (node.parent !== null) this.nodes.get(node.parent).box.union(node.box);
    }
    for (const leaf of data.nodes.filter(node => !node.children.length)) {
      const geometry = new THREE.BufferGeometry();
      const start = leaf.start * 3, end = start + leaf.count * 3;
      geometry.setAttribute('position', new THREE.BufferAttribute(positions.subarray(start, end), 3));
      const originalColor = new THREE.BufferAttribute(linear.subarray(start, end), 3);
      const partShading = new THREE.BufferAttribute(shading.subarray(start, end), 3);
      geometry.setAttribute('color', partShading);
      geometry.computeBoundingSphere();
      let material, object;
      if (leaf.renderType === 'mesh') {
        geometry.setIndex(new THREE.BufferAttribute(indices.subarray(leaf.indexStart, leaf.indexStart + leaf.indexCount), 1));
        geometry.computeVertexNormals();
        material = new THREE.MeshStandardMaterial({ color: nodeColor(leaf.id), vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
        object = new THREE.Mesh(geometry, material);
      } else {
        material = new THREE.PointsMaterial({ color: nodeColor(leaf.id), size: 0.105, vertexColors: true, sizeAttenuation: true });
        material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');
        };
        object = new THREE.Points(geometry, material);
      }
      object.userData.nodeId = leaf.id;
      this.group.add(object);
      this.parts.push({ node: this.nodes.get(leaf.id), object, originalColor, partShading });
    }
    this.state = { ...this.state, selected: null, isolate: false, explode: 0, depth: DEFAULT_HIERARCHY_DEPTH, shell: false };
    this.update();
    this.frame();
    this.resize();
  }

  update(next = {}) {
    Object.assign(this.state, next);
    if (!this.data) return;
    const { depth, explode, mode, shell, isolate, selected } = this.state;
    const selection = this.nodes.get(selected);
    const rootBox = this.activeBox(selection);
    const center = rootBox.getCenter(new THREE.Vector3());
    const extent = Math.max(...rootBox.getSize(new THREE.Vector3()).toArray(), 0.2);
    for (const part of this.parts) {
      const { node, object } = part;
      const inside = !selection || node.path.includes(selected);
      // An explicitly selected architectural node is always inspectable.
      object.visible = Boolean((!node.shell || shell || (selection && inside)) && (!isolate || inside));
      // Focused branches start at their immediate components. Other objects
      // keep their own object-to-leaf scale, even when the selection is deep.
      const startIndex = selection && inside ? selection.depth + 1 : 1;
      const ancestorId = normalizedAncestorId(node.path, depth, startIndex);
      const ancestor = this.nodes.get(ancestorId);
      object.userData.cutId = ancestorId;
      object.geometry.setAttribute('color', mode === 'rgb' ? part.originalColor : part.partShading);
      object.material.color.set(mode === 'rgb' ? '#ffffff' : nodeColor(ancestorId));
      object.material.transparent = !inside;
      object.material.opacity = inside ? 1 : 0.1;
      object.material.depthWrite = inside;
      object.renderOrder = inside ? 1 : 0;
      if (object.isPoints) object.material.size = inside ? 0.105 : 0.06;
      object.position.set(0, 0, 0);
      if (explode > 0 && inside) {
        const direction = ancestor.box.getCenter(new THREE.Vector3()).sub(center);
        if (direction.lengthSq() < 1e-8) {
          const angle = Number(ancestorId) * 2.39996;
          direction.set(Math.cos(angle), 0.35, Math.sin(angle));
        }
        object.position.copy(direction.normalize().multiplyScalar(extent * 0.22 * explode));
      }
    }
    this.dirty = true;
  }

  activeBox(selection) {
    const box = new THREE.Box3();
    this.parts.forEach(({ node }) => {
      if (selection ? node.path.includes(selection.id) : (!node.shell || this.state.shell)) box.union(node.box);
    });
    if (box.isEmpty()) box.copy(this.nodes.get(this.data.root).box);
    return box;
  }

  frame(selectionOnly = false) {
    if (!this.data) return;
    const selection = selectionOnly ? this.nodes.get(this.state.selected) : null;
    const box = this.activeBox(selection);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z, 0.15);
    const direction = new THREE.Vector3(...this.data.camera).normalize();
    // Account for narrow phone viewports as well as landscape canvases.
    const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
    const fov = 2 * Math.atan(Math.tan(verticalFov / 2) * Math.min(this.camera.aspect, 1.25));
    const distance = extent / (2 * Math.tan(fov / 2)) * (selection ? 1.65 : 1.5);
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(direction, distance);
    this.camera.lookAt(center);
    this.controls.update();
    this.dirty = true;
  }

  setAutoRotate(enabled) { this.controls.autoRotate = enabled; this.dirty = true; }
}
