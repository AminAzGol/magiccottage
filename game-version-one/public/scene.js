import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const canvas = document.getElementById("view");
const bubble = document.getElementById("cast-bubble");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c0a09);
scene.fog = new THREE.Fog(0x0c0a09, 8, 18);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 40);
const loader = new GLTFLoader();
const clock = new THREE.Clock();
const headPoint = new THREE.Vector3();

const hemi = new THREE.HemisphereLight(0x8aa0b8, 0x2a2118, 0.18);
const ambient = new THREE.AmbientLight(0x6b5a48, 0.12);
const key = new THREE.DirectionalLight(0xffe2b0, 0.28);
key.position.set(2, 6, 3);
scene.add(hemi, ambient, key);

const lampLights = [];
const mixers = [];
const colliders = [];
const room = {
  half: 4.2,
};

const state = {
  lit: false,
  crateMoved: false,
  doorOpen: false,
  stunned: false,
};

const player = {
  root: null,
  mixer: null,
  idle: null,
  walk: null,
  x: 0,
  z: 2.35,
  yaw: Math.PI,
  moving: false,
  height: 1.55,
};
let cameraYaw = Math.PI;

let trunk = null;
let doorRoot = null;
let doorMixer = null;
let doorOpenClip = null;
let doorOpened = false;
let trunkBaseY = 0;

window.GameInput = window.GameInput || { x: 0, y: 0 };

function unifyMaterials(root) {
  root.traverse(function (child) {
    if (!child.isMesh || !child.material) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach(function (material) {
      if (material.map) {
        material.map.colorSpace = THREE.SRGBColorSpace;
        material.map.magFilter = THREE.NearestFilter;
        material.map.minFilter = THREE.NearestFilter;
      }
      if ("roughness" in material) material.roughness = 0.86;
      if ("metalness" in material) material.metalness = 0.04;
      material.needsUpdate = true;
    });
  });
}

function loadModel(url) {
  return new Promise(function (resolve, reject) {
    loader.load(url, resolve, undefined, reject);
  });
}

function addCollider(x, z, radius) {
  colliders.push({ x: x, z: z, radius: radius });
}

function place(gltf, x, y, z, yaw, reuse) {
  const root = reuse ? cloneSkinned(gltf.scene) : gltf.scene;
  unifyMaterials(root);
  root.position.set(x, y, z);
  if (yaw) root.rotation.y = yaw;
  scene.add(root);
  const animations = gltf.animations || [];
  if (animations.length) {
    const mixer = new THREE.AnimationMixer(root);
    mixers.push(mixer);
    return { root: root, mixer: mixer, animations: animations };
  }
  return { root: root, mixer: null, animations: [] };
}

function clip(animations, name) {
  return animations.find(function (item) {
    return item.name === name;
  });
}

function measureHeight(root) {
  const box = new THREE.Box3().setFromObject(root);
  return Math.max(0.05, box.max.y - box.min.y);
}

function resize() {
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}

function blocked(nx, nz) {
  if (nx < -room.half + 0.55 || nx > room.half - 0.55 || nz < -room.half + 0.7 || nz > room.half - 0.45) {
    return true;
  }
  for (const item of colliders) {
    const dx = nx - item.x;
    const dz = nz - item.z;
    if (dx * dx + dz * dz < item.radius * item.radius) return true;
  }
  if (!state.crateMoved && trunk) {
    const dx = nx - trunk.position.x;
    const dz = nz - trunk.position.z;
    if (dx * dx + dz * dz < 0.8 * 0.8) return true;
  }
  if (!state.doorOpen && doorRoot && nz < doorRoot.position.z + 0.55 && Math.abs(nx) < 0.85) {
    return true;
  }
  return false;
}

function setLampPower(on) {
  hemi.intensity = on ? 0.95 : 0.22;
  ambient.intensity = on ? 0.42 : 0.16;
  key.intensity = on ? 1.15 : 0.34;
  scene.background.set(on ? 0x241c16 : 0x0c0a09);
  scene.fog.color.set(on ? 0x241c16 : 0x0c0a09);
  scene.fog.near = on ? 14 : 9;
  scene.fog.far = on ? 28 : 18;
  lampLights.forEach(function (light) {
    light.intensity = on ? 3.4 : 0.04;
  });
}

function applyPuzzle(next, stunned) {
  state.lit = Boolean(next && next.lit);
  state.crateMoved = Boolean(next && next.crateMoved);
  state.doorOpen = Boolean(next && next.doorOpen);
  state.stunned = Boolean(stunned);
  setLampPower(state.lit);
  if (trunk) {
    trunk.visible = true;
    trunk.position.y = state.crateMoved ? trunkBaseY + 1.15 : trunkBaseY;
    trunk.position.x = state.crateMoved ? -1.85 : 0;
    trunk.rotation.z = state.crateMoved ? -0.28 : 0;
  }
  if (state.doorOpen && !doorOpened && doorMixer && doorOpenClip && doorRoot) {
    doorOpened = true;
    doorMixer.stopAllAction();
    const action = doorMixer.clipAction(doorOpenClip);
    action.reset();
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
  }
  const label = document.getElementById("door-label");
  if (label) label.textContent = state.doorOpen ? "Open" : "Locked";
}

function placeBubble() {
  if (!bubble || bubble.hidden || !player.root) return;
  headPoint.set(player.x, player.height + 0.28, player.z);
  headPoint.project(camera);
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  let x = (headPoint.x * 0.5 + 0.5) * width;
  let y = (-headPoint.y * 0.5 + 0.5) * height;
  const pad = 10;
  const half = Math.min(bubble.offsetWidth || 160, width - pad * 2) / 2;
  const topHud = document.getElementById("hud-top");
  const bottomHud = document.getElementById("hud-bottom");
  const topLimit =
    (topHud ? topHud.getBoundingClientRect().bottom : 0) + pad + (bubble.offsetHeight || 64);
  const bottomLimit =
    (bottomHud ? bottomHud.getBoundingClientRect().top : height) - pad;
  x = Math.max(pad + half, Math.min(width - pad - half, x));
  y = Math.max(topLimit, Math.min(bottomLimit, y));
  bubble.style.left = x + "px";
  bubble.style.top = y + "px";
}

function updatePlayer(dt) {
  if (!player.root) return;
  const input = window.GameInput || { x: 0, y: 0 };
  const mag = Math.hypot(input.x, input.y);
  player.moving = mag > 0.12 && !state.stunned;
  if (player.moving) {
    const speed = 2.4;
    const forwardX = Math.sin(cameraYaw);
    const forwardZ = Math.cos(cameraYaw);
    const rightX = -Math.cos(cameraYaw);
    const rightZ = Math.sin(cameraYaw);
    const dx = rightX * input.x + forwardX * input.y;
    const dz = rightZ * input.x + forwardZ * input.y;
    const nx = player.x + dx * speed * dt;
    const nz = player.z + dz * speed * dt;
    if (!blocked(nx, player.z)) player.x = nx;
    if (!blocked(player.x, nz)) player.z = nz;
    if (Math.hypot(dx, dz) > 0.001) player.yaw = Math.atan2(dx, dz);
  }
  player.root.position.set(player.x, 0, player.z);
  player.root.rotation.y = player.yaw;
  if (player.mixer) {
    if (player.moving && player.walk) {
      if (player.idle) player.idle.stop();
      player.walk.play();
    } else if (player.idle) {
      if (player.walk) player.walk.stop();
      player.idle.play();
    }
    player.mixer.update(dt);
  }

  const back = 4.15;
  const height = Math.max(2.15, player.height + 0.95);
  let yawDelta = player.yaw - cameraYaw;
  while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  const follow = player.moving ? 0.42 : 0.015;
  cameraYaw += yawDelta * (1 - Math.pow(follow, dt));
  camera.position.set(
    player.x - Math.sin(cameraYaw) * back,
    height,
    player.z - Math.cos(cameraYaw) * back
  );
  camera.lookAt(player.x, player.height * 0.55, player.z);
  placeBubble();
}

async function boot() {
  const [
    wall,
    trunkGltf,
    doorGltf,
    lampA,
    lampB,
    keeper,
    human,
    candle,
    bowl,
  ] = await Promise.all([
    loadModel("/models/graveyard/brick-wall.glb"),
    loadModel("/models/graveyard/trunk.glb"),
    loadModel("/models/graveyard/crypt-large-door.glb"),
    loadModel("/models/graveyard/lantern-candle.glb"),
    loadModel("/models/graveyard/lantern-glass.glb"),
    loadModel("/models/graveyard/character-keeper.glb"),
    loadModel("/models/mini/character-human.glb"),
    loadModel("/models/graveyard/candle.glb"),
    loadModel("/models/graveyard/detail-bowl.glb"),
  ]);

  const wallBox = new THREE.Box3().setFromObject(wall.scene);
  const wallSize = new THREE.Vector3();
  wallBox.getSize(wallSize);
  const wallScale = 2.45 / Math.max(wallSize.y, 0.1);
  const span = Math.max(wallSize.x, 0.4) * wallScale;
  room.half = span * 2.15;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(room.half * 2.6, room.half * 2.6),
    new THREE.MeshStandardMaterial({ color: 0x3a3128, roughness: 0.92, metalness: 0.02 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  for (let i = -2; i <= 2; i += 1) {
    const north = place(wall, i * span, 0, -room.half, 0, true);
    const south = place(wall, i * span, 0, room.half, Math.PI, true);
    const west = place(wall, -room.half, 0, i * span, Math.PI / 2, true);
    const east = place(wall, room.half, 0, i * span, -Math.PI / 2, true);
    north.root.scale.setScalar(wallScale);
    south.root.scale.setScalar(wallScale);
    west.root.scale.setScalar(wallScale);
    east.root.scale.setScalar(wallScale);
  }

  const doorZ = -room.half + 0.35;
  const door = place(doorGltf, 0, 0, doorZ, 0, false);
  doorRoot = door.root;
  doorMixer = door.mixer;
  doorOpenClip = clip(door.animations, "open") || clip(door.animations, "open-and-close");
  const doorHeight = measureHeight(doorRoot);
  doorRoot.scale.setScalar(2.15 / Math.max(doorHeight, 0.1));

  const trunkZ = doorZ + 1.15;
  const trunkPlaced = place(trunkGltf, 0, 0, trunkZ, 0.2, false);
  trunk = trunkPlaced.root;
  const trunkHeight = measureHeight(trunk);
  trunk.scale.setScalar(0.78 / Math.max(trunkHeight, 0.1));
  trunkBaseY = 0;

  const miraX = -1.85;
  const miraZ = trunkZ + 0.85;
  const miraPlaced = place(keeper, miraX, 0, miraZ, 0.55, false);
  const miraHeight = measureHeight(miraPlaced.root);
  miraPlaced.root.scale.setScalar(1.55 / Math.max(miraHeight, 0.1));
  if (miraPlaced.mixer) {
    const idle = clip(miraPlaced.animations, "idle");
    if (idle) miraPlaced.mixer.clipAction(idle).play();
  }
  addCollider(miraX, miraZ, 0.55);

  const lampY = 1.55;
  const lampZ = -room.half + 0.28;
  const lampLeft = place(lampA, -2.35, lampY, lampZ, 0, false);
  const lampRight = place(lampB, 2.35, lampY, lampZ, 0, false);
  const lampHeight = measureHeight(lampLeft.root);
  const lampScale = 0.62 / Math.max(lampHeight, 0.05);
  lampLeft.root.scale.setScalar(lampScale);
  lampRight.root.scale.setScalar(lampScale);
  [-2.35, 2.35].forEach(function (x) {
    const light = new THREE.PointLight(0xffc27a, 0.04, 9, 2);
    light.position.set(x, lampY + 0.2, lampZ + 0.35);
    scene.add(light);
    lampLights.push(light);
  });

  const candlePlaced = place(candle, 2.05, 0, -0.4, 0.3, false);
  candlePlaced.root.scale.setScalar(1.4);
  const bowlPlaced = place(bowl, 2.25, 0, 0.7, 0, false);
  bowlPlaced.root.scale.setScalar(0.7);

  const hero = place(human, player.x, 0, player.z, player.yaw, false);
  player.root = hero.root;
  player.mixer = hero.mixer;
  const heroHeight = measureHeight(hero.root);
  if (heroHeight < 1.2) hero.root.scale.setScalar(1.55 / heroHeight);
  player.height = measureHeight(hero.root);
  if (hero.mixer) {
    const idleClip = clip(hero.animations, "idle");
    const walkClip = clip(hero.animations, "walk");
    player.idle = idleClip ? hero.mixer.clipAction(idleClip) : null;
    player.walk = walkClip ? hero.mixer.clipAction(walkClip) : null;
    if (player.idle) player.idle.play();
  }

  setLampPower(false);
  resize();
  cameraYaw = player.yaw;
  camera.position.set(
    player.x - Math.sin(cameraYaw) * 4.15,
    player.height + 0.95,
    player.z - Math.cos(cameraYaw) * 4.15
  );
  camera.lookAt(player.x, player.height * 0.55, player.z);

  window.GameScene = {
    ready: true,
    setPuzzle: applyPuzzle,
    getPlayer: function () {
      return {
        x: player.x,
        z: player.z,
        yaw: player.yaw,
        moving: player.moving,
        height: player.height,
      };
    },
    getPuzzle: function () {
      return { lit: state.lit, crateMoved: state.crateMoved, doorOpen: state.doorOpen };
    },
    getHeadScreen: function () {
      placeBubble();
      if (!bubble) return null;
      return {
        left: bubble.style.left,
        top: bubble.style.top,
        hidden: bubble.hidden,
      };
    },
  };

  renderer.setAnimationLoop(function () {
    const dt = Math.min(clock.getDelta(), 0.05);
    mixers.forEach(function (mixer) {
      if (mixer !== player.mixer) mixer.update(dt);
    });
    updatePlayer(dt);
    renderer.render(scene, camera);
  });
}

window.addEventListener("resize", resize);
boot().catch(function (err) {
  console.error(err);
  const status = document.getElementById("room-status");
  if (status) status.textContent = "The storeroom models could not load.";
});
