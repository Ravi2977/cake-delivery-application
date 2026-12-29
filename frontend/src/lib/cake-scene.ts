import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CakeLook } from "@/types";

/**
 * Realistic 3D cake for the builder, drawn with three.js (no React in this file).
 *
 * The cake is generated from a `CakeLook`: tiers are extruded from the chosen outline
 * (round / square / heart), then borders, drips, toppings, the piped message and a cut
 * slice showing the inside are added. `update()` rebuilds the model and animates what changed.
 *
 * Units: 1 = radius of a 1 kg cake. Y is up; the top of the cake stand is y = 0.
 */

export interface CakeScene {
  update(look: CakeLook): void;
  dispose(): void;
}

interface Options {
  /** CSS font-family used for the message piped on the cake. */
  fontFamily: string;
  reducedMotion: boolean;
}

type P2 = THREE.Vector2;

const CHOCO = 0x3a1f17;
const OUTLINE_POINTS = 96;
const STAND_HEIGHT = 0.34;

// ---------------------------------------------------------------------------
// Easing
// ---------------------------------------------------------------------------
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeOutBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
function easeOutBounce(t: number) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

/** Deterministic random numbers so sprinkles do not jump around on every rebuild. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ---------------------------------------------------------------------------
// Outlines
// ---------------------------------------------------------------------------
function makeShape(kind: string, r: number): THREE.Shape {
  if (kind === "heart") {
    const pts: P2[] = [];
    for (let i = 0; i < OUTLINE_POINTS; i += 1) {
      const t = (i / OUTLINE_POINTS) * Math.PI * 2;
      const x = Math.sin(t) ** 3;
      const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
      pts.push(new THREE.Vector2(x * r * 1.08, (y + 0.14) * r * 1.08));
    }
    return new THREE.Shape(pts);
  }
  if (kind === "square") {
    const h = r * 0.9;
    const c = r * 0.16;
    const shape = new THREE.Shape();
    shape.moveTo(-h + c, -h);
    shape.lineTo(h - c, -h);
    shape.quadraticCurveTo(h, -h, h, -h + c);
    shape.lineTo(h, h - c);
    shape.quadraticCurveTo(h, h, h - c, h);
    shape.lineTo(-h + c, h);
    shape.quadraticCurveTo(-h, h, -h, h - c);
    shape.lineTo(-h, -h + c);
    shape.quadraticCurveTo(-h, -h, -h + c, -h);
    return shape;
  }
  return new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false);
}

/** Evenly spaced points on the outline with their outward directions. */
function outlineOf(shape: THREE.Shape) {
  const points = shape.getSpacedPoints(OUTLINE_POINTS).slice(0, OUTLINE_POINTS);
  const normals = points.map((p, i) => {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    const n = new THREE.Vector2(next.y - prev.y, -(next.x - prev.x)).normalize();
    return n.dot(p) < 0 ? n.negate() : n;
  });
  return { points, normals };
}

/** Shape coordinates lie in the XY plane; the cake's top face lies in XZ. */
const onTop = (p: P2, y: number, k = 1) => new THREE.Vector3(p.x * k, y, -p.y * k);

function extrude(shape: THREE.Shape, height: number, bevel: number) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, height - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 6,
    curveSegments: 64,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel, 0);
  return geometry;
}

// ---------------------------------------------------------------------------
// Procedural textures (created once, shared by every rebuild)
// ---------------------------------------------------------------------------
let frostingBump: THREE.CanvasTexture | null = null;
let spongeBump: THREE.CanvasTexture | null = null;

function noiseTexture(size: number, draw: (ctx: CanvasRenderingContext2D, rand: () => number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);
  draw(ctx, seeded(11));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Soft swirls, like cream smoothed with a palette knife. */
function getFrostingBump() {
  frostingBump ??= noiseTexture(256, (ctx, rand) => {
    for (let i = 0; i < 900; i += 1) {
      const v = 110 + Math.floor(rand() * 40);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1 + rand() * 3;
      ctx.beginPath();
      const y = rand() * 256;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + rand() * 10 - 5, 170, y + rand() * 10 - 5, 256, y);
      ctx.stroke();
    }
  });
  return frostingBump;
}

/** Tiny air pockets of a baked sponge. */
function getSpongeBump() {
  spongeBump ??= noiseTexture(256, (ctx, rand) => {
    for (let i = 0; i < 2600; i += 1) {
      const v = 40 + Math.floor(rand() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 0.6 + rand() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return spongeBump;
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
interface Tween {
  start: number;
  duration: number;
  apply: (progress: number) => void;
}

export function createCakeScene(container: HTMLElement, options: Options): CakeScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps frosting colours true to the swatch the customer picked
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;cursor:grab;outline:none";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "3D preview of your custom cake. Drag to rotate.");
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const target = new THREE.Vector3(0, 0.45, 0);
  camera.position.set(0, 2.5, 5.2); // looking down a little, so the top and the message are easy to see

  // Warm key light from the front-left with soft shadows, cool fill from the right.
  const key = new THREE.DirectionalLight(0xfff1e0, 2.1);
  key.position.set(-2.6, 5.2, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 14;
  key.shadow.camera.left = key.shadow.camera.bottom = -3.2;
  key.shadow.camera.right = key.shadow.camera.top = 3.2;
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
  fill.position.set(3.5, 2.5, 2);
  const rim = new THREE.DirectionalLight(0xffd9e6, 0.9);
  rim.position.set(1.5, 3, -4);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xfff6ee, 0xe8d2c0, 0.45));

  // Invisible floor that only shows the shadow, so the page background stays visible.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -STAND_HEIGHT;
  floor.receiveShadow = true;
  scene.add(floor);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.42;
  controls.rotateSpeed = 0.8;
  // Horizontal drags rotate the cake; vertical swipes still scroll the page on phones.
  canvas.style.touchAction = "pan-y";

  let resumeTimer: ReturnType<typeof setTimeout> | undefined;
  // Idle motion: the camera sways gently from side to side, so the message stays readable
  // and the customer sees the cake has depth. Dragging takes over; swaying resumes afterwards.
  const SWAY = 0.38;
  const spherical = new THREE.Spherical();
  let swaying = !options.reducedMotion;
  let swayCentre = 0;
  let swayStart = 0;
  const onStart = () => {
    clearTimeout(resumeTimer);
    swaying = false;
    canvas.style.cursor = "grabbing";
  };
  const onEnd = () => {
    canvas.style.cursor = "grab";
    if (options.reducedMotion) return;
    resumeTimer = setTimeout(() => {
      swayCentre = controls.getAzimuthalAngle();
      swayStart = clock.getElapsedTime();
      swaying = true;
    }, 3000);
  };
  controls.addEventListener("start", onStart);
  controls.addEventListener("end", onEnd);

  const root = new THREE.Group();
  scene.add(root);

  // ---- state -------------------------------------------------------------
  const clock = new THREE.Clock();
  let tweens: Tween[] = [];
  let flames: THREE.Object3D[] = [];
  let candleLight: THREE.PointLight | null = null;
  // Size of everything on the table: used to keep the whole composition in view.
  let bounds = { width: 3.4, height: 2.2, depth: 2.8, centerX: 0 };
  let previous: { structure: string; toppings: Set<string>; outside: THREE.Color; hadMessage: boolean } | null = null;
  let disposed = false;
  let visible = true;
  let frame = 0;

  const tween = (duration: number, delay: number, apply: (p: number) => void) => {
    // No point animating for people who asked for less motion, or in a background tab.
    if (options.reducedMotion || document.hidden) return apply(1);
    apply(0);
    tweens.push({ start: clock.getElapsedTime() + delay, duration, apply });
  };

  function disposeObject(object: THREE.Object3D) {
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const material of materials) {
        const map = (material as THREE.MeshBasicMaterial).map;
        if (map && map !== frostingBump && map !== spongeBump) map.dispose(); // message texture
        material.dispose();
      }
    });
  }

  /** Keep the whole composition in view for any container shape (wide phone strip or tall desktop card). */
  function frameCamera() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const offset = camera.position.clone().sub(controls.target);
    // Looking down from above, the depth of the scene also takes up height on screen.
    const elevation = Math.asin(THREE.MathUtils.clamp(offset.y / offset.length(), 0, 1));
    const seenHeight = bounds.height * Math.cos(elevation) + bounds.depth * Math.sin(elevation);
    const fitHeight = seenHeight / 2 / Math.tan(halfFov);
    const fitWidth = bounds.width / 2 / (Math.tan(halfFov) * camera.aspect);
    const distance = Math.max(fitHeight, fitWidth) + bounds.depth * 0.2; // nearer things look bigger
    target.set(bounds.centerX, bounds.height / 2 - STAND_HEIGHT - 0.08, 0.08);
    offset.setLength(distance);
    controls.target.copy(target);
    camera.position.copy(target).add(offset);
    controls.update();
  }

  // ---- model -------------------------------------------------------------
  function build(look: CakeLook) {
    const structure = `${look.shape}|${look.tiers}|${look.weightKg ?? 1}`;
    const outsideColor = new THREE.Color(look.outside || "#fffdf8");
    const toppings = new Set(look.toppings);
    const structureChanged = !previous || previous.structure !== structure;
    const isNew = (code: string) => Boolean(previous) && !previous!.toppings.has(code);
    const fromColor = previous?.outside ?? outsideColor;

    for (const child of [...root.children]) {
      root.remove(child);
      disposeObject(child);
    }
    tweens = [];
    flames = [];
    candleLight = null;

    const weight = look.weightKg ?? 1;
    const R = THREE.MathUtils.clamp(0.8 + 0.2 * Math.log2(weight / 0.5), 0.75, 1.45);
    const twoTier = look.tiers >= 2;
    const tierSpecs = twoTier
      ? [
          { r: R, height: 0.56 + 0.1 * R },
          { r: R * 0.64, height: 0.5 + 0.08 * R },
        ]
      : [{ r: R, height: 0.66 + 0.16 * R }];
    const hasDrip = toppings.has("drip");
    const message = (look.message || "").trim().slice(0, 28);
    const rand = seeded(7);

    // -- materials --
    const roughness = look.finish === "glossy" ? 0.24 : look.finish === "smooth" ? 0.42 : 0.62;
    const frosting = new THREE.MeshStandardMaterial({ color: fromColor.clone(), roughness, bumpMap: look.finish === "glossy" ? null : getFrostingBump(), bumpScale: look.finish === "smooth" ? 0.25 : 0.7 });
    if (frosting.bumpMap) frosting.bumpMap.repeat.set(3, 1.5);
    const pipingColor = outsideColor.clone().lerp(new THREE.Color(0xffffff), 0.55);
    const piping = new THREE.MeshStandardMaterial({ color: pipingColor, roughness: 0.55 });
    const ganache = new THREE.MeshPhysicalMaterial({ color: CHOCO, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    if (!fromColor.equals(outsideColor)) {
      const from = fromColor.clone();
      tween(0.55, 0, (p) => frosting.color.copy(from).lerp(outsideColor, easeOutCubic(p)));
    }

    // -- cake stand --
    const stand = new THREE.Group();
    const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.5 });
    const plateRadius = R * 1.3 + 0.12;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(plateRadius, plateRadius * 0.96, 0.05, 72), ceramic);
    plate.position.y = -0.025;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, STAND_HEIGHT - 0.09, 40), ceramic);
    neck.position.y = -0.05 - (STAND_HEIGHT - 0.09) / 2;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.04, 56), ceramic);
    foot.position.y = -STAND_HEIGHT + 0.02;
    for (const mesh of [plate, neck, foot]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      stand.add(mesh);
    }
    root.add(stand);

    // -- tiers --
    const cake = new THREE.Group();
    root.add(cake);
    let baseY = 0;
    let top = { y: 0, r: R, outline: outlineOf(makeShape(look.shape, R)) };

    tierSpecs.forEach((spec, t) => {
      const shape = makeShape(look.shape, spec.r);
      const outline = outlineOf(shape);
      const tier = new THREE.Group();
      tier.position.y = baseY;

      const body = new THREE.Mesh(extrude(shape, spec.height, 0.045), frosting);
      body.castShadow = true;
      body.receiveShadow = true;
      tier.add(body);

      // Piped "pearl" border around the bottom (and the top, unless ganache covers it).
      const pearl = new THREE.SphereGeometry(0.048, 14, 10);
      const rows: { y: number; k: number }[] = [{ y: 0.04, k: 1.005 }];
      if (!hasDrip) rows.push({ y: spec.height + 0.012, k: 0.94 });
      const step = Math.max(1, Math.round(OUTLINE_POINTS / (spec.r * 60)));
      const picked = outline.points.filter((_p, i) => i % step === 0);
      const pearls = new THREE.InstancedMesh(pearl, piping, picked.length * rows.length);
      const matrix = new THREE.Matrix4();
      rows.forEach((row, r) => picked.forEach((p, i) => pearls.setMatrixAt(r * picked.length + i, matrix.makeTranslation(p.x * row.k, row.y, -p.y * row.k))));
      pearls.castShadow = true;
      tier.add(pearls);

      if (hasDrip) {
        const drip = new THREE.Group();
        drip.position.y = spec.height;
        const capShape = makeShape(look.shape, spec.r * 1.012);
        const cap = new THREE.Mesh(extrude(capShape, 0.07, 0.03), ganache);
        cap.position.y = -0.045;
        cap.castShadow = true;
        drip.add(cap);

        // Drops running down the side: a stretched cylinder with a round end.
        const every = outline.points.filter((_p, i) => i % 2 === 0).map((p, i) => ({ p, n: outline.normals[i * 2] }));
        const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.043, 0.043, 1, 12), ganache, every.length);
        const ends = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 12, 10), ganache, every.length);
        const dummy = new THREE.Object3D();
        every.forEach(({ p, n }, i) => {
          // Mostly a thin rim of ganache, with a long drop here and there - like real poured ganache.
          const long = rand() > 0.62;
          const length = (long ? 0.22 + rand() * 0.5 : 0.03 + rand() * 0.07) * spec.height;
          const x = p.x + n.x * 0.006;
          const z = -(p.y + n.y * 0.006);
          dummy.position.set(x, -length / 2 - 0.02, z);
          const thick = long ? 1.15 : 0.95;
          dummy.scale.set(thick, length, thick);
          dummy.updateMatrix();
          stems.setMatrixAt(i, dummy.matrix);
          dummy.position.set(x, -length - 0.02, z);
          dummy.scale.set(thick, thick, thick);
          dummy.updateMatrix();
          ends.setMatrixAt(i, dummy.matrix);
        });
        stems.castShadow = ends.castShadow = true;
        drip.add(stems, ends);
        tier.add(drip);
        if (isNew("drip")) tween(0.7, 0.1 + t * 0.12, (p) => drip.scale.set(1, Math.max(0.001, easeOutCubic(p)), 1));
      }

      cake.add(tier);
      baseY += spec.height;
      top = { y: baseY, r: spec.r, outline };
    });

    if (hasDrip) top.y += 0.03;

    // -- message piped on top --
    // A heart narrows towards the front, so its message sits further back and is a little smaller.
    const labelWidth = top.r * (look.shape === "heart" ? 1.12 : 1.3);
    const labelZ = top.r * (look.shape === "heart" ? -0.16 : 0.12);
    const band = message ? { halfX: labelWidth / 2 + 0.03, minZ: labelZ - labelWidth / 8 - 0.1, maxZ: labelZ + labelWidth / 8 + 0.1 } : null;
    const blocked = (x: number, z: number) => Boolean(band) && Math.abs(x) < band!.halfX && z > band!.minZ && z < band!.maxZ;
    if (message) {
      const texture = messageTexture(message, hasDrip || isDark(outsideColor) ? "#fff4e6" : "#4a2018", options.fontFamily);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(labelWidth, labelWidth / 4), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      label.rotation.x = -Math.PI / 2;
      label.position.set(0, top.y + 0.008, labelZ);
      label.renderOrder = 2;
      cake.add(label);
      if (previous && !previous.hadMessage) tween(0.45, 0, (p) => ((label.material as THREE.MeshBasicMaterial).opacity = p));
    }

    // -- toppings --
    const decor = new THREE.Group();
    decor.position.y = top.y;
    cake.add(decor);
    const pop = (object: THREE.Object3D, code: string, index: number) => {
      if (isNew(code)) tween(0.5, 0.05 + index * 0.045, (p) => object.scale.setScalar(Math.max(0.001, easeOutBack(p))));
    };
    /** Points a fraction `k` of the way from the centre to the edge, spread around the cake. */
    const ringPoints = (k: number, count: number, offset = 0) =>
      Array.from({ length: count }, (_v, i) => onTop(top.outline.points[Math.floor(((i + offset) / count) * OUTLINE_POINTS) % OUTLINE_POINTS], 0, k)).filter((v) => !blocked(v.x, v.z));
    const scatter = (count: number) =>
      Array.from({ length: count }, () => onTop(top.outline.points[Math.floor(rand() * OUTLINE_POINTS)], 0, Math.sqrt(rand()) * 0.84)).filter((v) => !blocked(v.x, v.z));

    if (toppings.has("sprinkles")) {
      const colors = [0xe0355f, 0xf2a93b, 0x4fc3f7, 0x7cb342, 0xffffff, 0x9c6ade];
      const spots = scatter(Math.round(90 * top.r));
      const mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.011, 0.05, 3, 8), new THREE.MeshStandardMaterial({ roughness: 0.35 }), spots.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      spots.forEach((v, i) => {
        dummy.position.set(v.x, 0.012, v.z);
        dummy.rotation.set(Math.PI / 2, 0, rand() * Math.PI);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.setHex(colors[i % colors.length]));
      });
      decor.add(mesh);
      pop(mesh, "sprinkles", 0);
    }

    if (toppings.has("chocochips")) {
      const spots = scatter(Math.round(34 * top.r));
      const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.04, 0.055, 12), new THREE.MeshStandardMaterial({ color: 0x2b1510, roughness: 0.35 }), spots.length);
      const matrix = new THREE.Matrix4();
      spots.forEach((v, i) => mesh.setMatrixAt(i, matrix.makeTranslation(v.x, 0.027, v.z)));
      mesh.castShadow = true;
      decor.add(mesh);
      pop(mesh, "chocochips", 0);
    }

    if (toppings.has("cherries")) {
      const skin = new THREE.MeshPhysicalMaterial({ color: 0xb8102f, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
      const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x5c7d33, roughness: 0.7 });
      ringPoints(0.78, Math.max(5, Math.round(8 * top.r)), 0.5).forEach((v, i) => {
        const cherry = new THREE.Group();
        cherry.position.copy(v);
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 18), skin);
        fruit.position.y = 0.08;
        fruit.scale.y = 0.94;
        fruit.castShadow = true;
        const lean = (rand() - 0.5) * 0.16;
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.155, 0), new THREE.Vector3(lean * 0.4, 0.27, 0.02), new THREE.Vector3(lean, 0.36, 0.05));
        const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.008, 6), stemMaterial);
        cherry.add(fruit, stem);
        cherry.rotation.y = rand() * Math.PI * 2;
        decor.add(cherry);
        pop(cherry, "cherries", i);
      });
    }

    if (toppings.has("strawberries")) {
      const profile = [[0.001, 0], [0.075, 0.012], [0.108, 0.07], [0.098, 0.14], [0.058, 0.2], [0.02, 0.232], [0.001, 0.238]].map(([x, y]) => new THREE.Vector2(x, y));
      const berry = new THREE.MeshPhysicalMaterial({ color: 0xd9243f, roughness: 0.32, clearcoat: 0.5, bumpMap: getSpongeBump(), bumpScale: 0.6 });
      ringPoints(0.52, 5, 0.2).forEach((v, i) => {
        const fruit = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), berry);
        fruit.position.copy(v);
        fruit.rotation.set((rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.3);
        fruit.castShadow = true;
        decor.add(fruit);
        pop(fruit, "strawberries", i);
      });
    }

    if (toppings.has("macarons")) {
      const pastel = [0xf6a5c0, 0xb7e3c9, 0xd7c4f0, 0xffe08a];
      const cream = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.6 });
      ringPoints(0.56, 4, 0.62).forEach((v, i) => {
        const macaron = new THREE.Group();
        macaron.position.copy(v);
        const shell = new THREE.MeshStandardMaterial({ color: pastel[i % pastel.length], roughness: 0.5 });
        for (const y of [0.038, 0.104]) {
          const half = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 14), shell);
          half.scale.y = 0.36;
          half.position.y = y;
          half.castShadow = true;
          macaron.add(half);
        }
        const middle = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.034, 24), cream);
        middle.position.y = 0.071;
        macaron.add(middle);
        macaron.rotation.set(0.12, rand() * 6, 0.1);
        decor.add(macaron);
        pop(macaron, "macarons", i);
      });
    }

    if (toppings.has("flowers")) {
      const centre = new THREE.MeshStandardMaterial({ color: 0xf2b21a, roughness: 0.6 });
      const spots = [[-0.74, 0.02], [0.72, -0.06], [-0.5, -0.5]];
      spots.forEach(([fx, fz], i) => {
        const flower = new THREE.Group();
        flower.position.set(fx * top.r, 0, fz * top.r);
        const petal = new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xf7a8c4, roughness: 0.55, side: THREE.DoubleSide });
        for (const [count, radius, lift, size] of [[6, 0.085, 0.03, 1], [5, 0.045, 0.06, 0.72]] as const) {
          for (let k = 0; k < count; k += 1) {
            const angle = (k / count) * Math.PI * 2 + (size < 1 ? 0.5 : 0);
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07 * size, 14, 10), petal);
            leaf.scale.set(1, 0.22, 0.62);
            leaf.position.set(Math.cos(angle) * radius, lift, Math.sin(angle) * radius);
            leaf.rotation.set(0, -angle, 0.5);
            leaf.castShadow = true;
            flower.add(leaf);
          }
        }
        const heart = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), centre);
        heart.position.y = 0.085;
        flower.add(heart);
        flower.rotation.y = rand() * 6;
        decor.add(flower);
        pop(flower, "flowers", i);
      });
    }

    if (toppings.has("candles")) {
      const count = twoTier ? 3 : 5;
      const wax = [0xe0355f, 0x4fc3f7, 0xf2a93b, 0x7cb342, 0x9c6ade];
      const flameMaterial = new THREE.MeshBasicMaterial({ color: 0xffc04d, toneMapped: false });
      const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
      for (let i = 0; i < count; i += 1) {
        const candle = new THREE.Group();
        // A row at the back when there is a message, otherwise a little circle in the middle.
        if (message) candle.position.set((i - (count - 1) / 2) * 0.15, 0, labelZ - labelWidth / 8 - 0.2);
        else candle.position.set(Math.cos((i / count) * Math.PI * 2) * top.r * 0.2, 0, Math.sin((i / count) * Math.PI * 2) * top.r * 0.2);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4, 14), new THREE.MeshStandardMaterial({ color: wax[i % wax.length], roughness: 0.45 }));
        stick.position.y = 0.2;
        stick.castShadow = true;
        const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.035, 6), new THREE.MeshBasicMaterial({ color: 0x2b2b2b }));
        wick.position.y = 0.415;
        const flame = new THREE.Group();
        flame.position.y = 0.43;
        const outer = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), flameMaterial);
        outer.scale.set(1, 2.1, 1);
        outer.position.y = 0.05;
        const inner = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), coreMaterial);
        inner.scale.set(1, 1.9, 1);
        inner.position.y = 0.036;
        flame.add(outer, inner);
        flames.push(flame);
        candle.add(stick, wick, flame);
        decor.add(candle);
        pop(candle, "candles", i);
      }
      candleLight = new THREE.PointLight(0xffc27a, 0.5, 2.2, 2);
      candleLight.position.set(0, 0.62, message ? labelZ - labelWidth / 8 - 0.2 : 0);
      decor.add(candleLight);
    }

    // -- a cut slice on a side plate, so the customer can see the inside --
    const slice = buildSlice(look, frosting, hasDrip ? ganache : null);
    const sliceX = plateRadius + 0.42;
    slice.position.set(sliceX, -STAND_HEIGHT, 0.95);
    root.add(slice);

    // -- animate what changed --
    if (structureChanged && previous) {
      tween(0.9, 0, (p) => {
        cake.position.y = (1 - easeOutBounce(p)) * 0.85;
        const squash = p < 0.36 ? 1 : 1 - Math.sin(Math.min(1, (p - 0.36) / 0.3) * Math.PI) * 0.05;
        cake.scale.set(2 - squash, squash, 2 - squash);
      });
    } else if (!previous) {
      tween(0.9, 0.05, (p) => root.scale.setScalar(Math.max(0.001, easeOutBack(p) * 0.25 + 0.75)));
    }

    const right = sliceX + 0.5;
    bounds = {
      width: plateRadius + right,
      height: top.y + STAND_HEIGHT + (toppings.has("candles") ? 0.7 : 0.4),
      depth: plateRadius * 2,
      centerX: (right - plateRadius) / 2,
    };
    previous = { structure, toppings, outside: outsideColor, hadMessage: Boolean(message) };
    frameCamera();
  }

  function buildSlice(look: CakeLook, frosting: THREE.Material, ganache: THREE.Material | null) {
    const group = new THREE.Group();
    const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.5 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 0.035, 48), ceramic);
    plate.position.y = 0.018;
    plate.castShadow = plate.receiveShadow = true;
    group.add(plate);

    const radius = 0.78;
    const angle = 0.62;
    const sector = new THREE.Shape();
    sector.moveTo(0, 0);
    sector.absarc(0, 0, radius, -angle / 2, angle / 2, false);
    sector.lineTo(0, 0);
    const sponge = new THREE.MeshStandardMaterial({ color: look.sponge, roughness: 0.95, bumpMap: getSpongeBump(), bumpScale: 1.6 });
    const filling = new THREE.MeshStandardMaterial({ color: look.filling, roughness: 0.5 });

    const wedge = new THREE.Group();
    let y = 0;
    const layers: [THREE.Material, number][] = [[sponge, 0.15], [filling, 0.035], [sponge, 0.15], [filling, 0.035], [sponge, 0.15], [ganache ?? frosting, 0.03]];
    for (const [material, height] of layers) {
      const layer = new THREE.Mesh(extrude(sector, height, 0), material);
      layer.position.y = y;
      layer.castShadow = true;
      wedge.add(layer);
      y += height;
    }
    // Frosting on the outer (rounded) side of the slice.
    const back = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.012, radius + 0.012, y, 20, 1, true, Math.PI / 2 - angle / 2, angle), frosting);
    (back.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    back.position.y = y / 2;
    wedge.add(back);

    wedge.position.set(-0.3, 0.036, 0.12);
    wedge.rotation.y = 0.5;
    group.add(wedge);
    return group;
  }

  // ---- loop --------------------------------------------------------------
  function render() {
    frame = 0;
    if (disposed) return;
    const now = clock.getElapsedTime();

    tweens = tweens.filter((t) => {
      if (now < t.start) return true;
      const progress = Math.min(1, (now - t.start) / t.duration);
      t.apply(progress);
      return progress < 1;
    });

    flames.forEach((flame, i) => {
      const flicker = Math.sin(now * 13 + i * 2.1) * 0.5 + Math.sin(now * 23 + i) * 0.5;
      flame.scale.set(1 + flicker * 0.08, 1 + flicker * 0.16, 1 + flicker * 0.08);
      flame.rotation.z = Math.sin(now * 7 + i) * 0.12;
    });
    if (candleLight) candleLight.intensity = 0.5 + Math.sin(now * 17) * 0.08 + Math.sin(now * 29) * 0.05;

    if (swaying) {
      spherical.setFromVector3(camera.position.clone().sub(controls.target));
      spherical.theta = swayCentre + Math.sin((now - swayStart) * 0.55) * SWAY;
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    }
    controls.update();
    renderer.render(scene, camera);
    schedule();
  }

  function schedule() {
    if (!frame && visible && !disposed && !document.hidden) frame = requestAnimationFrame(render);
  }

  const resizeObserver = new ResizeObserver(() => {
    frameCamera();
    renderer.render(scene, camera);
    schedule();
  });
  resizeObserver.observe(container);
  // Stop drawing while the preview is scrolled out of view or the tab is in the background.
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  intersectionObserver.observe(container);
  document.addEventListener("visibilitychange", schedule);

  return {
    update(look) {
      if (disposed) return;
      build(look);
      renderer.render(scene, camera); // draw immediately, even if the tab is in the background
      schedule();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      controls.dispose();
      disposeObject(scene);
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

const isDark = (color: THREE.Color) => color.r * 0.299 + color.g * 0.587 + color.b * 0.114 < 0.5;

/** The message, drawn like icing piped from a bag (a darker edge gives it a raised look). */
function messageTexture(text: string, color: string, fontFamily: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  let size = 150;
  const font = () => `700 ${size}px ${fontFamily}, cursive`;
  ctx.font = font();
  while (ctx.measureText(text).width > 960 && size > 50) {
    size -= 6;
    ctx.font = font();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillText(text, 512 + 4, 128 + 6);
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
