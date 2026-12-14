import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Shared clipping plane for the cutaway view. constant 999 = off, 0 = cut at x = 0.
export const cutPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 999);
const clip = [cutPlane];

export const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, clippingPlanes: clip, ...opts });

const shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; };

export function box(parent, [w, h, d], material, [x, y, z]) {
  const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function mesh(parent, geometry, material, [x, y, z]) {
  const m = shadow(new THREE.Mesh(geometry, material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// A box stretched between two points (rafters, roof sheets, pipes).
// width runs along the box's local X, which stays horizontal.
export function beam(parent, p1, p2, width, thickness, material) {
  const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(width, thickness, p1.distanceTo(p2)), material));
  m.position.copy(p1).add(p2).multiplyScalar(0.5);
  parent.add(m);
  // lookAt takes a world-space target, so convert p2 out of the parent's frame.
  parent.updateWorldMatrix(true, false);
  m.lookAt(parent.localToWorld(p2.clone()));
  return m;
}

const dummy = new THREE.Object3D();

// Many copies of one shape. points: [[x, y, z, rotationY?], ...]
export function instances(parent, geometry, material, points) {
  const im = shadow(new THREE.InstancedMesh(geometry, material, points.length));
  points.forEach(([x, y, z, ry = 0], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  parent.add(im);
  return im;
}

export const SIDES = [-1, 1];
