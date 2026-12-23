// Small pictures of structures, rendered from the same model the design tool and the site plan use.
import * as THREE from 'three';
import { resolveDesign, modelOf, buildDesignModel } from '../shared/design.js';

const W = 320, H = 220;
let rig = null;
const cache = new Map();

function setup() {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9382, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 8); scene.add(sun);
  const group = new THREE.Group(); scene.add(group);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 500);
  return { canvas, renderer, scene, group, camera };
}

// Returns a data URL, or null where WebGL isn't available.
export function thumbOf(st) {
  const key = JSON.stringify([st.dims, st.design || null, st.mat?.walls, st.mat?.roof]);
  if (cache.has(key)) return cache.get(key);
  let url = null;
  try {
    rig ||= setup();
    const { renderer, scene, group, camera, canvas } = rig;
    const m = modelOf(resolveDesign(st));
    const inner = new THREE.Group(); inner.position.y = m.floorP.elev; group.add(inner);
    buildDesignModel(inner, m);
    const size = Math.max(m.L, m.W, m.top * 1.6) + 2 * (m.roofP?.over || 0), d = size * 2.15;
    camera.position.set(d * 0.55, d * 0.42 + m.top * 0.4, d * 0.72); camera.lookAt(0, m.top * 0.4, 0);
    renderer.render(scene, camera);
    url = canvas.toDataURL('image/png');
    group.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); group.clear();
  } catch (e) { url = null; }
  cache.set(key, url);
  return url;
}
