import * as THREE from 'three';
import { mat } from './helpers.js';

export const M = {
  steel: mat(0x5b6168, { metalness: 0.5, roughness: 0.5 }),
  concrete: mat(0xb9b6ae),
  chb: mat(0xd4d0c6),                                   // concrete hollow block
  gi: mat(0xa7adb3, { metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), // galvanized iron sheet
  red: mat(0xe0392b, { roughness: 0.5 }),
  yellow: mat(0xf2c200, { roughness: 0.5 }),
  manure: mat(0x6b4f33, { roughness: 1 }),
  slat: mat(0x79c043, { roughness: 0.6 }),
  fence: mat(0x8fd14f, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  wireMesh: mat(0x888888, { transparent: true, opacity: 0.12, depthWrite: false }),
  tarp: mat(0x1f6fd1, { transparent: true, opacity: 0.92, side: THREE.DoubleSide, roughness: 0.6 }),
  solar: mat(0x1b3558, { metalness: 0.4, roughness: 0.25 }),
  solarFrame: mat(0xc8ccd0, { metalness: 0.6 }),
  bulb: mat(0xfff1c8, { emissive: 0xffc45a, emissiveIntensity: 1.6 }),
  fanBlade: mat(0x9aa1a8, { metalness: 0.4 }),
  tank: mat(0x1c5fae, { roughness: 0.5 }),
  tankLid: mat(0x174d8e),
  pipe: mat(0x3a7bd5),
  genset: mat(0xf2b705, { roughness: 0.5 }),
  gensetTop: mat(0x2b2f33),
  footbath: mat(0x5aa0d8, { roughness: 0.2 }),
  bird: mat(0xffffff, { roughness: 0.9 }),
  comb: mat(0xd8312a),
};
