import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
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

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 50);
const loader = new GLTFLoader();
const clock = new THREE.Clock();
const headPoint = new THREE.Vector3();

const hemi = new THREE.HemisphereLight(0x8aa0b8, 0x2a2118, 0.18);
const ambient = new THREE.AmbientLight(0x6b5a48, 0.12);
const key = new THREE.DirectionalLight(0xffe2b0, 0.28);
key.position.set(2, 6, 3);
scene.add(hemi, ambient, key);

const mixers = [];
const lampLights = [];
const roomGroups = {};
const aims = [];
const hazards = [];

const puzzleView = {
  room: "storeroom",
  storeroom: { lit: false, crateMoved: false, doorOpen: false },
  orchard: { lit: false, keyDown: false, holdingKey: false, gateOpen: false, pearDown: false, gloveDown: false },
  briar: { lit: false, vines: [false, false, false], gateOpen: false },
  yard: { dummyStunned: false, wandDropped: false, holdingWand: false, wandReturned: false, gateOpen: false },
  annex: { lit: false, charmEnded: false, doorOpen: false },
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
let currentRoom = "storeroom";
let lastNear = "";
let dummyPhase = "idle";
let dummyTimer = 0;
let dummyArm = null;
let bumpLock = 0;

const refs = {};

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

function loadBookcase() {
  return new Promise(function (resolve, reject) {
    const mtl = new MTLLoader();
    mtl.setPath("/models/furniture/");
    mtl.load(
      "bookcaseClosed.mtl",
      function (materials) {
        materials.preload();
        const obj = new OBJLoader();
        obj.setMaterials(materials);
        obj.setPath("/models/furniture/");
        obj.load("bookcaseClosed.obj", resolve, undefined, reject);
      },
      undefined,
      reject
    );
  });
}

function group(name) {
  const g = new THREE.Group();
  g.visible = name === "storeroom";
  scene.add(g);
  roomGroups[name] = g;
  return g;
}

function place(parent, gltf, x, y, z, yaw, reuse) {
  const root = reuse ? cloneSkinned(gltf.scene) : gltf.scene;
  unifyMaterials(root);
  root.position.set(x, y, z);
  if (yaw) root.rotation.y = yaw;
  parent.add(root);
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

function scaleTo(root, height) {
  root.scale.setScalar(height / Math.max(measureHeight(root), 0.05));
}

function addAim(room, id, x, z) {
  aims.push({ room: room, id: id, x: x, z: z });
}

function resize() {
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
}

const roomSize = {
  storeroom: 4.2,
  annex: 5.2,
};

function roomBounds() {
  if (currentRoom === "storeroom") {
    const half = roomSize.storeroom;
    return {
      minX: -half + 0.55,
      maxX: half - 0.55,
      minZ: puzzleView.storeroom.doorOpen ? -half - 1.4 : -half + 0.7,
      maxZ: half - 0.45,
    };
  }
  if (currentRoom === "orchard") return { minX: -6.2, maxX: 6.2, minZ: puzzleView.orchard.gateOpen ? -8.4 : -6.4, maxZ: 9.2 };
  if (currentRoom === "briar") return { minX: -5.4, maxX: 5.4, minZ: puzzleView.briar.gateOpen ? -7.6 : -4.6, maxZ: 8.6 };
  if (currentRoom === "yard") return { minX: -6.4, maxX: 6.4, minZ: puzzleView.yard.gateOpen ? -8.2 : -6.2, maxZ: 9.0 };
  const half = roomSize.annex;
  return {
    minX: -half + 0.55,
    maxX: half - 0.55,
    minZ: puzzleView.annex.doorOpen ? -half - 1.3 : -half + 0.7,
    maxZ: half - 0.45,
  };
}

function blocked(nx, nz) {
  const bounds = roomBounds();
  if (nx < bounds.minX || nx > bounds.maxX || nz < bounds.minZ || nz > bounds.maxZ) return true;
  if (currentRoom === "storeroom") {
    if (!puzzleView.storeroom.crateMoved && refs.trunk) {
      const dx = nx - refs.trunk.position.x;
      const dz = nz - refs.trunk.position.z;
      if (dx * dx + dz * dz < 0.64) return true;
    }
    if (!puzzleView.storeroom.doorOpen && nz < -roomSize.storeroom + 1.05 && Math.abs(nx) < 0.85) return true;
    if (refs.mira) {
      const dx = nx - refs.mira.position.x;
      const dz = nz - refs.mira.position.z;
      if (dx * dx + dz * dz < 0.3) return true;
    }
  }
  if (currentRoom === "orchard" && refs.nessa) {
    const dx = nx - refs.nessa.position.x;
    const dz = nz - refs.nessa.position.z;
    if (dx * dx + dz * dz < 0.28) return true;
  }
  if (currentRoom === "briar") {
    if (!puzzleView.briar.gateOpen && nz < -3.7 && Math.abs(nx) < 1.6) return true;
    for (const hazard of hazards) {
      if (hazard.cut) continue;
      const dx = nx - hazard.x;
      const dz = nz - hazard.z;
      if (dx * dx + dz * dz < 0.55) return true;
    }
  }
  if (currentRoom === "yard") {
    if (refs.ellis) {
      const dx = nx - refs.ellis.position.x;
      const dz = nz - refs.ellis.position.z;
      if (dx * dx + dz * dz < 0.28) return true;
    }
    if (!puzzleView.yard.gateOpen && nz < -5.3 && Math.abs(nx) < 1.1) return true;
  }
  if (currentRoom === "annex") {
    if (refs.ivo) {
      const dx = nx - refs.ivo.position.x;
      const dz = nz - refs.ivo.position.z;
      if (dx * dx + dz * dz < 0.28) return true;
    }
    if (!puzzleView.annex.charmEnded && refs.bookcase) {
      const dx = nx - refs.bookcase.position.x;
      const dz = nz - refs.bookcase.position.z;
      if (dx * dx + dz * dz < 0.7) return true;
    }
    if (!puzzleView.annex.doorOpen && nz < -roomSize.annex + 0.8 && Math.abs(nx) < 0.9) return true;
  }
  return false;
}

function setLampPower(on, dimColor, litColor) {
  hemi.intensity = on ? 0.95 : 0.22;
  ambient.intensity = on ? 0.42 : 0.16;
  key.intensity = on ? 1.15 : 0.34;
  scene.background.set(on ? litColor : dimColor);
  scene.fog.color.set(on ? litColor : dimColor);
  scene.fog.near = on ? 14 : 8;
  scene.fog.far = on ? 30 : 18;
  lampLights.forEach(function (light) {
    if (light.userData.room && light.userData.room !== currentRoom) {
      light.intensity = 0;
      return;
    }
    light.intensity = on ? 3.2 : 0.05;
  });
}

function roomLit() {
  if (currentRoom === "storeroom") return puzzleView.storeroom.lit;
  if (currentRoom === "orchard") return puzzleView.orchard.lit;
  if (currentRoom === "briar") return puzzleView.briar.lit;
  if (currentRoom === "yard") return true;
  return puzzleView.annex.lit;
}

function showRoom(name) {
  currentRoom = name;
  Object.keys(roomGroups).forEach(function (keyName) {
    roomGroups[keyName].visible = keyName === name;
  });
  const canvasEl = document.getElementById("view");
  if (canvasEl) {
    const labels = {
      storeroom: "Mira Vale's storeroom",
      orchard: "Nessa Quill's orchard",
      briar: "Bram Hollow's briar gate",
      yard: "Ellis Ward's practice yard",
      annex: "Ivo Marsh's charm annex",
    };
    canvasEl.setAttribute("aria-label", labels[name] || name);
  }
}

function spawnFor(room) {
  if (room === "storeroom") return { x: 0, z: 2.35, yaw: Math.PI };
  if (room === "orchard") return { x: 0, z: 4.2, yaw: Math.PI };
  if (room === "briar") return { x: 0, z: 3.6, yaw: Math.PI };
  if (room === "yard") return { x: 0, z: 4.1, yaw: Math.PI };
  return { x: 0, z: 2.0, yaw: Math.PI };
}

function applyPuzzle(next, stunned) {
  const state = next || {};
  puzzleView.room = state.room || "storeroom";
  puzzleView.storeroom = Object.assign(puzzleView.storeroom, state.storeroom || {
    lit: state.lit,
    crateMoved: state.crateMoved,
    doorOpen: state.doorOpen,
  });
  if (state.orchard) puzzleView.orchard = Object.assign(puzzleView.orchard, state.orchard);
  if (state.briar) puzzleView.briar = Object.assign(puzzleView.briar, state.briar);
  if (state.yard) puzzleView.yard = Object.assign(puzzleView.yard, state.yard);
  if (state.annex) puzzleView.annex = Object.assign(puzzleView.annex, state.annex);
  puzzleView.stunned = Boolean(stunned);

  if (puzzleView.room !== currentRoom) {
    showRoom(puzzleView.room);
    const spawn = spawnFor(puzzleView.room);
    player.x = spawn.x;
    player.z = spawn.z;
    player.yaw = spawn.yaw;
    cameraYaw = spawn.yaw;
  }

  const lit = roomLit();
  if (currentRoom === "yard") setLampPower(true, 0x1a2218, 0x243024);
  else if (currentRoom === "orchard") setLampPower(lit, 0x0b100c, 0x1c2618);
  else if (currentRoom === "briar") setLampPower(lit, 0x0c0d0a, 0x1e2218);
  else if (currentRoom === "annex") setLampPower(lit, 0x0c0a09, 0x241c16);
  else setLampPower(lit, 0x0c0a09, 0x241c16);

  if (refs.trunk) {
    refs.trunk.position.y = puzzleView.storeroom.crateMoved ? 1.15 : 0;
    refs.trunk.position.x = puzzleView.storeroom.crateMoved ? -1.85 : 0;
    refs.trunk.rotation.z = puzzleView.storeroom.crateMoved ? -0.28 : 0;
  }
  if (puzzleView.storeroom.doorOpen && refs.doorMixer && refs.doorClip && !refs.doorOpened) {
    refs.doorOpened = true;
    refs.doorMixer.stopAllAction();
    const action = refs.doorMixer.clipAction(refs.doorClip);
    action.reset();
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
  }

  if (refs.key) {
    if (puzzleView.orchard.holdingKey) {
      refs.key.visible = true;
      refs.key.position.set(player.x + 0.25, 0.9, player.z);
    } else if (puzzleView.orchard.keyDown && !puzzleView.orchard.keyGiven) {
      refs.key.visible = true;
      refs.key.position.set(0.15, 0.12, -2.4);
    } else if (puzzleView.orchard.keyGiven) {
      refs.key.visible = false;
    } else {
      refs.key.visible = true;
      refs.key.position.set(0.95, 2.2, -2.95);
    }
  }
  if (refs.pear) refs.pear.visible = !puzzleView.orchard.pearDown;
  if (refs.pearDown) refs.pearDown.visible = puzzleView.orchard.pearDown;
  if (refs.glove) refs.glove.position.y = puzzleView.orchard.gloveDown ? 0.08 : 0.02;
  if (refs.orchardGate) refs.orchardGate.rotation.y = puzzleView.orchard.gateOpen ? 1.2 : 0;

  hazards.forEach(function (hazard, index) {
    hazard.cut = Boolean(puzzleView.briar.vines[index]);
    if (hazard.root) hazard.root.visible = !hazard.cut;
    if (hazard.extra) hazard.extra.visible = !hazard.cut;
  });
  if (refs.briarGate) refs.briarGate.rotation.y = puzzleView.briar.gateOpen ? 1.15 : 0;
  if (refs.bramInside) refs.bramInside.visible = !puzzleView.briar.gateOpen;
  if (refs.bramOpen) refs.bramOpen.visible = puzzleView.briar.gateOpen;

  if (refs.dummy) {
    refs.dummy.rotation.x = puzzleView.yard.dummyStunned ? 1.15 : 0;
    refs.dummy.position.y = puzzleView.yard.dummyStunned ? 0.15 : 0;
  }
  if (refs.heldWand) {
    refs.heldWand.visible = !puzzleView.yard.wandDropped && !puzzleView.yard.holdingWand && !puzzleView.yard.wandReturned;
  }
  if (refs.groundWand) {
    refs.groundWand.visible = puzzleView.yard.wandDropped && !puzzleView.yard.holdingWand && !puzzleView.yard.wandReturned;
  }
  if (refs.playerWand) refs.playerWand.visible = puzzleView.yard.holdingWand;
  if (refs.yardGate) refs.yardGate.rotation.y = puzzleView.yard.gateOpen ? 1.2 : 0;

  if (refs.bookcase) {
    refs.bookcase.position.y = puzzleView.annex.charmEnded ? 0 : 1.35;
    refs.bookcase.rotation.z = puzzleView.annex.charmEnded ? 0 : 0.08;
  }
  if (refs.shield) refs.shield.visible = !puzzleView.annex.charmEnded;
  if (refs.annexDoor) refs.annexDoor.rotation.y = puzzleView.annex.doorOpen ? 1.2 : 0;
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

function getAim() {
  const fx = Math.sin(player.yaw);
  const fz = Math.cos(player.yaw);
  let best = null;
  let bestDist = 99;
  for (const item of aims) {
    if (item.room !== currentRoom) continue;
    if (item.id.indexOf("vine-") === 0) {
      const index = Number(item.id.slice(5));
      if (puzzleView.briar.vines[index]) continue;
    }
    if (item.id === "key" && puzzleView.orchard.keyDown) continue;
    if (item.id === "pear" && puzzleView.orchard.pearDown) continue;
    const dx = item.x - player.x;
    const dz = item.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 8 || dist < 0.04) continue;
    const dot = (dx / dist) * fx + (dz / dist) * fz;
    if (dot < 0.42) continue;
    if (dist < bestDist) {
      bestDist = dist;
      best = item.id;
    }
  }
  return best;
}

function nearest(points) {
  let best = null;
  let bestDist = 1.15;
  for (const point of points) {
    const dist = Math.hypot(player.x - point.x, player.z - point.z);
    if (dist < bestDist) {
      bestDist = dist;
      best = point.id;
    }
  }
  return best;
}

function getNear() {
  if (currentRoom === "orchard") {
    if (puzzleView.orchard.keyDown && !puzzleView.orchard.holdingKey && !puzzleView.orchard.keyGiven) {
      const keyNear = nearest([{ id: "key", x: 0.15, z: -2.4 }]);
      if (keyNear) return keyNear;
    }
    return nearest([{ id: "nessa", x: refs.nessa ? refs.nessa.position.x : -1.7, z: refs.nessa ? refs.nessa.position.z : 1.9 }]);
  }
  if (currentRoom === "yard") {
    if (puzzleView.yard.wandDropped && !puzzleView.yard.holdingWand) {
      const wandNear = nearest([{ id: "wand", x: refs.groundWand ? refs.groundWand.position.x : 1.4, z: refs.groundWand ? refs.groundWand.position.z : 0.2 }]);
      if (wandNear) return wandNear;
    }
    return nearest([{ id: "ellis", x: refs.ellis ? refs.ellis.position.x : -1.9, z: refs.ellis ? refs.ellis.position.z : 2.4 }]);
  }
  if (currentRoom === "briar") {
    for (const hazard of hazards) {
      if (hazard.cut) continue;
      if (Math.hypot(player.x - hazard.x, player.z - hazard.z) < 0.85) return "briar";
    }
  }
  return null;
}

function maybeAdvance() {
  const chapter = window.GameChapter;
  if (!chapter || !chapter.tryAdvance) return;
    if (currentRoom === "storeroom" && puzzleView.storeroom.doorOpen && player.z < -roomSize.storeroom - 0.2) chapter.tryAdvance();
  if (currentRoom === "orchard" && puzzleView.orchard.gateOpen && player.z < -7.1) chapter.tryAdvance();
  if (currentRoom === "briar" && puzzleView.briar.gateOpen && player.z < -5.8) chapter.tryAdvance();
  if (currentRoom === "yard" && puzzleView.yard.gateOpen && player.z < -6.6) chapter.tryAdvance();
}

function updateDummy(dt) {
  if (currentRoom !== "yard" || !refs.dummy || puzzleView.yard.gateOpen) return;
  if (puzzleView.yard.dummyStunned) {
    dummyPhase = "idle";
    dummyTimer = 0;
    if (dummyArm) dummyArm.rotation.x = 0;
    return;
  }
  dummyTimer += dt;
  const dx = player.x - refs.dummy.position.x;
  const dz = player.z - refs.dummy.position.z;
  const dist = Math.hypot(dx, dz);
  if (dummyPhase === "idle" && dummyTimer > 1.4 && dist < 4.2) {
    dummyPhase = "telegraph";
    dummyTimer = 0;
  } else if (dummyPhase === "telegraph") {
    if (dummyArm) dummyArm.rotation.x = -1.1;
    if (dummyTimer > 0.7) {
      dummyPhase = "swing";
      dummyTimer = 0;
    }
  } else if (dummyPhase === "swing") {
    if (dummyArm) dummyArm.rotation.x = 0.8;
    if (dummyTimer > 0.28) {
      if (dist < 1.55 && bumpLock <= 0) {
        const spawn = spawnFor("yard");
        player.x = spawn.x;
        player.z = spawn.z;
        bumpLock = 0.8;
        if (window.GameChapter && window.GameChapter.onBump) window.GameChapter.onBump("The dummy's padded swing lands. You step back to the rail.");
      }
      dummyPhase = "idle";
      dummyTimer = 0;
      if (dummyArm) dummyArm.rotation.x = 0;
    }
  } else if (dist > 0.8) {
    refs.dummy.position.x += (dx / dist) * 0.55 * dt;
    refs.dummy.position.z += (dz / dist) * 0.55 * dt;
    refs.dummy.rotation.y = Math.atan2(dx, dz);
  }
  const aim = aims.find(function (item) {
    return item.id === "dummy";
  });
  if (aim) {
    aim.x = refs.dummy.position.x;
    aim.z = refs.dummy.position.z;
  }
}

function updateImp(dt) {
  if (!refs.imp || currentRoom !== "yard") return;
  refs.imp.rotation.y += dt * 0.7;
  const bob = Math.sin(clock.elapsedTime * 3) * 0.05;
  refs.imp.position.y = puzzleView.yard.wandDropped && !puzzleView.yard.wandReturned ? 0 : bob;
  const aim = aims.find(function (item) {
    return item.id === "imp";
  });
  if (aim) {
    aim.x = refs.imp.position.x;
    aim.z = refs.imp.position.z;
  }
}

function updatePlayer(dt) {
  if (!player.root) return;
  if (bumpLock > 0) bumpLock -= dt;
  const input = window.GameInput || { x: 0, y: 0 };
  const mag = Math.hypot(input.x, input.y);
  player.moving = mag > 0.12 && !puzzleView.stunned;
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
    const beforeX = player.x;
    const beforeZ = player.z;
    if (!blocked(nx, player.z)) player.x = nx;
    if (!blocked(player.x, nz)) player.z = nz;
    if (player.x === beforeX && player.z === beforeZ && currentRoom === "briar") {
      const near = getNear();
      if (near === "briar" && window.GameChapter && window.GameChapter.onBump) {
        window.GameChapter.onBump("The briars tighten. You step back.");
      }
    }
    if (Math.hypot(dx, dz) > 0.001) player.yaw = Math.atan2(dx, dz);
  }
  player.root.position.set(player.x, 0, player.z);
  player.root.rotation.y = player.yaw;
  if (refs.playerWand && puzzleView.yard.holdingWand) {
    refs.playerWand.position.set(player.x + 0.28, 0.85, player.z);
  }
  if (refs.key && puzzleView.orchard.holdingKey) {
    refs.key.position.set(player.x + 0.28, 0.85, player.z);
  }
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

  let back = 4.15;
  const height = Math.max(2.15, player.height + 0.95);
  const bounds = roomBounds();
  for (let step = 0; step < 8; step += 1) {
    const camX = player.x - Math.sin(cameraYaw) * back;
    const camZ = player.z - Math.cos(cameraYaw) * back;
    if (
      camX > bounds.minX + 0.2 &&
      camX < bounds.maxX - 0.2 &&
      camZ > bounds.minZ + 0.15 &&
      camZ < bounds.maxZ - 0.15
    ) {
      break;
    }
    back *= 0.82;
  }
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

  const near = getNear();
  if (near && near !== lastNear && window.GameChapter && window.GameChapter.onNear) {
    window.GameChapter.onNear(near);
  }
  lastNear = near || "";
  maybeAdvance();
}

function wallMetrics(wallGltf) {
  const wallBox = new THREE.Box3().setFromObject(wallGltf.scene);
  const wallSize = new THREE.Vector3();
  wallBox.getSize(wallSize);
  const wallScale = 2.45 / Math.max(wallSize.y, 0.1);
  const span = Math.max(wallSize.x, 0.4) * wallScale;
  return { wallScale: wallScale, span: span, half: span * 2.15 };
}

function addWalls(parent, wallGltf, half, scale) {
  const metrics = wallMetrics(wallGltf);
  const wallScale = scale || metrics.wallScale;
  const span = metrics.span;
  const count = Math.ceil((half * 2) / span);
  for (let i = -count; i <= count; i += 1) {
    const north = place(parent, wallGltf, i * span, 0, -half, 0, true);
    const south = place(parent, wallGltf, i * span, 0, half, Math.PI, true);
    const west = place(parent, wallGltf, -half, 0, i * span, Math.PI / 2, true);
    const east = place(parent, wallGltf, half, 0, i * span, -Math.PI / 2, true);
    north.root.scale.setScalar(wallScale);
    south.root.scale.setScalar(wallScale);
    west.root.scale.setScalar(wallScale);
    east.root.scale.setScalar(wallScale);
  }
}

function addFloor(parent, color, size) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color: color, roughness: 0.92, metalness: 0.02 })
  );
  floor.rotation.x = -Math.PI / 2;
  parent.add(floor);
}

function addLamp(parent, room, x, y, z, color) {
  const light = new THREE.PointLight(color || 0xffc27a, 0.04, 10, 2);
  light.position.set(x, y, z);
  light.userData.room = room;
  scene.add(light);
  lampLights.push(light);
}

async function boot() {
  const models = {};
  const urls = {
    wall: "/models/graveyard/brick-wall.glb",
    stone: "/models/graveyard/stone-wall.glb",
    trunk: "/models/graveyard/trunk.glb",
    door: "/models/graveyard/crypt-large-door.glb",
    lampA: "/models/graveyard/lantern-candle.glb",
    lampB: "/models/graveyard/lantern-glass.glb",
    keeper: "/models/graveyard/character-keeper.glb",
    human: "/models/mini/character-human.glb",
    candle: "/models/graveyard/candle.glb",
    bowl: "/models/graveyard/detail-bowl.glb",
    pine: "/models/graveyard/pine.glb",
    pumpkin: "/models/graveyard/pumpkin.glb",
    shovel: "/models/graveyard/shovel.glb",
    debris: "/models/graveyard/debris-wood.glb",
    ironGate: "/models/graveyard/iron-fence-border-gate.glb",
    ironFence: "/models/graveyard/iron-fence.glb",
    ghost: "/models/graveyard/character-ghost.glb",
    key: "/models/mini/key.glb",
    orc: "/models/mini/character-orc.glb",
    shield: "/models/mini/shield-round.glb",
    chest: "/models/mini/chest.glb",
    table: "/models/mini/table.glb",
    chair: "/models/mini/chair.glb",
    tree: "/models/forest/tree.glb",
    treeLow: "/models/forest/tree.glb",
    ladder: "/models/forest/ladder.glb",
    plant: "/models/forest/plant.glb",
    forestFence: "/models/forest/fence.glb",
    grass: "/models/forest/patch-grass.glb",
    rocks: "/models/forest/rocks-low.glb",
    castleGate: "/models/castle/gate.glb",
    castleDoor: "/models/castle/door.glb",
    nessa: "/models/people/character-female-a.glb",
    bram: "/models/people/character-male-b.glb",
    ellis: "/models/people/character-male-d.glb",
    ivo: "/models/people/character-male-f.glb",
    spear: "/models/people/weapon-spear.glb",
    luggage: "/models/people/item-luggage.glb",
  };
  const entries = await Promise.all(
    Object.keys(urls).map(function (name) {
      return loadModel(urls[name]).then(function (gltf) {
        models[name] = gltf;
      });
    })
  );
  void entries;
  const bookcaseObj = await loadBookcase();

  const storeroom = group("storeroom");
  const orchard = group("orchard");
  const briar = group("briar");
  const yard = group("yard");
  const annex = group("annex");

  const storeMetrics = wallMetrics(models.wall);
  roomSize.storeroom = storeMetrics.half;
  addFloor(storeroom, 0x3a3128, storeMetrics.half * 2.6);
  addWalls(storeroom, models.wall, storeMetrics.half);
  const doorZ = -storeMetrics.half + 0.35;
  const door = place(storeroom, models.door, 0, 0, doorZ, 0, false);
  scaleTo(door.root, 2.15);
  refs.doorMixer = door.mixer;
  refs.doorClip = clip(door.animations, "open") || clip(door.animations, "open-and-close");
  const trunkZ = doorZ + 1.15;
  const trunkPlaced = place(storeroom, models.trunk, 0, 0, trunkZ, 0.2, false);
  refs.trunk = trunkPlaced.root;
  scaleTo(refs.trunk, 0.78);
  const mira = place(storeroom, models.keeper, -1.85, 0, trunkZ + 0.85, 0.55, false);
  refs.mira = mira.root;
  scaleTo(refs.mira, 1.55);
  if (mira.mixer) {
    const idle = clip(mira.animations, "idle");
    if (idle) mira.mixer.clipAction(idle).play();
  }
  const lampY = 1.55;
  const lampZ = -storeMetrics.half + 0.28;
  const lampLeft = place(storeroom, models.lampA, -2.35, lampY, lampZ, 0, false);
  const lampRight = place(storeroom, models.lampB, 2.35, lampY, lampZ, 0, false);
  scaleTo(lampLeft.root, 0.62);
  scaleTo(lampRight.root, 0.62);
  addLamp(storeroom, "storeroom", -2.35, lampY + 0.2, lampZ + 0.35);
  addLamp(storeroom, "storeroom", 2.35, lampY + 0.2, lampZ + 0.35);
  place(storeroom, models.candle, 2.05, 0, -0.4, 0.3, false).root.scale.setScalar(1.4);
  const bowl = place(storeroom, models.bowl, 2.25, 0, 0.7, 0, false);
  scaleTo(bowl.root, 0.45);

  addFloor(orchard, 0x2d3a24, 18);
  const pearTree = place(orchard, models.tree, 0, 0, -3.7, 0.2, false);
  scaleTo(pearTree.root, 4.6);
  const pear = place(orchard, models.pumpkin, -0.85, 2.05, -3.25, 0.4, false);
  refs.pear = pear.root;
  scaleTo(refs.pear, 0.28);
  const pearDown = place(orchard, models.pumpkin, 1.3, 0, -1.6, 0.2, false);
  refs.pearDown = pearDown.root;
  scaleTo(refs.pearDown, 0.28);
  refs.pearDown.visible = false;
  const keyPlaced = place(orchard, models.key, 0.95, 2.2, -2.95, 0.4, false);
  refs.key = keyPlaced.root;
  scaleTo(refs.key, 0.7);
  const ladder = place(orchard, models.ladder, 1.8, 0, -2.6, 1.2, false);
  ladder.root.rotation.z = 1.2;
  scaleTo(ladder.root, 1.6);
  const wallSeat = place(orchard, models.stone, -2.6, 0, 1.7, 0.2, false);
  scaleTo(wallSeat.root, 0.7);
  const nessa = place(orchard, models.nessa, -1.7, 0.35, 1.9, 0.8, false);
  refs.nessa = nessa.root;
  scaleTo(refs.nessa, 1.45);
  if (nessa.mixer) {
    const sit = clip(nessa.animations, "sit") || clip(nessa.animations, "idle");
    if (sit) nessa.mixer.clipAction(sit).play();
  }
  const glove = place(orchard, models.luggage, -1.5, 0.02, 0.6, 0.8, false);
  refs.glove = glove.root;
  scaleTo(refs.glove, 0.22);
  const tile = place(orchard, models.rocks, 2.4, 0, 0.4, 0, false);
  scaleTo(tile.root, 0.35);
  place(orchard, models.treeLow, -4.4, 0, -1.2, 0.5, true);
  place(orchard, models.tree, 4.5, 0, -0.4, -0.3, true);
  place(orchard, models.grass, 0.8, 0, 2.2, 0, false);
  const orchardGate = place(orchard, models.castleGate, 0, 0, -6.6, 0, false);
  refs.orchardGate = orchardGate.root;
  scaleTo(refs.orchardGate, 2.4);
  addLamp(orchard, "orchard", 0, 3.2, -3.2, 0xffe0a0);
  addAim("orchard", "key", 0.95, -2.95);
  addAim("orchard", "pear", -0.85, -3.25);
  addAim("orchard", "glove", -1.5, 0.6);
  addAim("orchard", "tile", 2.4, 0.4);

  addFloor(briar, 0x2a3220, 16);
  place(briar, models.ironFence, -2.4, 0, -4.3, 0, true);
  place(briar, models.ironFence, 2.4, 0, -4.3, 0, true);
  const briarGate = place(briar, models.ironGate, 0, 0, -4.3, 0, false);
  refs.briarGate = briarGate.root;
  scaleTo(refs.briarGate, 2.2);
  const vineSpots = [
    { x: -0.7, z: -3.7 },
    { x: 0, z: -3.55 },
    { x: 0.7, z: -3.7 },
  ];
  vineSpots.forEach(function (spot, index) {
    const vine = place(briar, models.plant, spot.x, 0, spot.z, index * 0.7, true);
    scaleTo(vine.root, 1.5);
    const extra = place(briar, models.debris, spot.x, 0.4, spot.z, index, true);
    scaleTo(extra.root, 0.8);
    hazards.push({ x: spot.x, z: spot.z, root: vine.root, extra: extra.root, cut: false });
    addAim("briar", "vine-" + index, spot.x, spot.z);
  });
  addAim("briar", "gate", 0, -4.3);
  const shears = place(briar, models.shovel, 1.6, 0, -2.4, 0.8, false);
  scaleTo(shears.root, 0.7);
  const bramInside = place(briar, models.bram, 0.2, 0, -5.3, 0, false);
  refs.bramInside = bramInside.root;
  scaleTo(refs.bramInside, 1.5);
  if (bramInside.mixer) {
    const idle = clip(bramInside.animations, "idle");
    if (idle) bramInside.mixer.clipAction(idle).play();
  }
  const bramOpen = place(briar, models.bram, 1.5, 0, -3.2, 2.4, true);
  refs.bramOpen = bramOpen.root;
  scaleTo(refs.bramOpen, 1.5);
  refs.bramOpen.visible = false;
  if (bramOpen.mixer) {
    const idle = clip(bramOpen.animations, "idle");
    if (idle) bramOpen.mixer.clipAction(idle).play();
  }
  place(briar, models.pine, -3.6, 0, 1.4, 0, true);
  place(briar, models.pine, 3.7, 0, 0.6, 0.4, true);
  addLamp(briar, "briar", 0, 2.4, -3.4, 0xdde8b0);

  addFloor(yard, 0x3a3428, 18);
  place(yard, models.forestFence, -3.2, 0, 2.8, 0, true);
  place(yard, models.forestFence, 3.2, 0, 2.8, 0, true);
  const dummy = place(yard, models.orc, 0.2, 0, -0.4, 0.2, false);
  refs.dummy = dummy.root;
  dummyArm = dummy.root;
  scaleTo(refs.dummy, 1.45);
  if (dummy.mixer) {
    const idle = clip(dummy.animations, "idle");
    if (idle) dummy.mixer.clipAction(idle).play();
  }
  const imp = place(yard, models.ghost, 1.6, 0, 0.3, -0.4, false);
  refs.imp = imp.root;
  scaleTo(refs.imp, 1.05);
  if (imp.mixer) {
    const idle = clip(imp.animations, "idle") || clip(imp.animations, "static");
    if (idle) imp.mixer.clipAction(idle).play();
  }
  const heldWand = place(yard, models.spear, 1.85, 0.7, 0.15, 1.2, false);
  refs.heldWand = heldWand.root;
  scaleTo(refs.heldWand, 0.7);
  const groundWand = place(yard, models.spear, 1.4, 0.08, 0.2, 1.4, true);
  refs.groundWand = groundWand.root;
  scaleTo(refs.groundWand, 0.7);
  refs.groundWand.rotation.z = 1.2;
  refs.groundWand.visible = false;
  const ellis = place(yard, models.ellis, -1.9, 0, 2.4, 0.7, false);
  refs.ellis = ellis.root;
  scaleTo(refs.ellis, 1.5);
  if (ellis.mixer) {
    const idle = clip(ellis.animations, "idle");
    if (idle) ellis.mixer.clipAction(idle).play();
  }
  const yardGate = place(yard, models.castleGate, 0, 0, -6.4, 0, false);
  refs.yardGate = yardGate.root;
  scaleTo(refs.yardGate, 2.3);
  addAim("yard", "dummy", 0.2, -0.4);
  addAim("yard", "imp", 1.6, 0.3);
  addLamp(yard, "yard", 0, 3, 0, 0xffd7a0);

  const annexMetrics = wallMetrics(models.wall);
  roomSize.annex = annexMetrics.half;
  addFloor(annex, 0x34281f, annexMetrics.half * 2.6);
  addWalls(annex, models.wall, annexMetrics.half);
  const ivo = place(annex, models.ivo, -2.1, 0, -1.2, 0.7, false);
  refs.ivo = ivo.root;
  scaleTo(refs.ivo, 1.5);
  if (ivo.mixer) {
    const idle = clip(ivo.animations, "idle");
    if (idle) ivo.mixer.clipAction(idle).play();
  }
  unifyMaterials(bookcaseObj);
  scaleTo(bookcaseObj, 1.7);
  bookcaseObj.position.set(0.2, 1.35, -2.2);
  annex.add(bookcaseObj);
  refs.bookcase = bookcaseObj;
  const shieldZ = -annexMetrics.half + 0.7;
  const shield = place(annex, models.shield, 0, 1.1, shieldZ, 0, false);
  refs.shield = shield.root;
  scaleTo(refs.shield, 1.3);
  const annexDoor = place(annex, models.castleDoor, 0, 0, -annexMetrics.half + 0.35, 0, false);
  refs.annexDoor = annexDoor.root;
  scaleTo(refs.annexDoor, 2.2);
  place(annex, models.table, 2.2, 0, 0.4, 0.2, false);
  place(annex, models.chair, 2.5, 0, 1.2, 0.4, false);
  place(annex, models.chest, -2.6, 0, 1.4, 0.3, false);
  addLamp(annex, "annex", -2.2, 2.2, shieldZ);
  addLamp(annex, "annex", 2.2, 2.2, shieldZ);
  addAim("annex", "bookcase", 0.2, -2.2);
  addAim("annex", "shield", 0, shieldZ);

  const hero = place(scene, models.human, player.x, 0, player.z, player.yaw, false);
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
  const playerWand = place(scene, models.spear, player.x, 0.85, player.z, 0, true);
  refs.playerWand = playerWand.root;
  scaleTo(refs.playerWand, 0.7);
  refs.playerWand.visible = false;

  setLampPower(false, 0x0c0a09, 0x241c16);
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
    getAim: getAim,
    getNear: getNear,
    getPlayer: function () {
      return {
        x: player.x,
        z: player.z,
        yaw: player.yaw,
        moving: player.moving,
        height: player.height,
        room: currentRoom,
      };
    },
    setPlayer: function (next) {
      if (!next) return;
      if (typeof next.x === "number") player.x = next.x;
      if (typeof next.z === "number") player.z = next.z;
      if (typeof next.yaw === "number") {
        player.yaw = next.yaw;
        cameraYaw = next.yaw;
      }
    },
    getPuzzle: function () {
      return {
        room: currentRoom,
        lit: puzzleView.storeroom.lit,
        crateMoved: puzzleView.storeroom.crateMoved,
        doorOpen: puzzleView.storeroom.doorOpen,
      };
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
    updateDummy(dt);
    updateImp(dt);
    if (refs.bookcase && !puzzleView.annex.charmEnded && currentRoom === "annex") {
      refs.bookcase.position.y = 1.35 + Math.sin(clock.elapsedTime * 1.6) * 0.08;
    }
    if (refs.shield && refs.shield.visible) {
      refs.shield.rotation.z = Math.sin(clock.elapsedTime * 4) * 0.08;
    }
    updatePlayer(dt);
    renderer.render(scene, camera);
  });
}

window.addEventListener("resize", resize);
boot().catch(function (err) {
  console.error(err);
  const status = document.getElementById("room-status");
  if (status) status.textContent = "The room models could not load.";
});
