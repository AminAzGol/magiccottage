"use strict";

(function () {
const ROOM_ORDER = ["storeroom", "orchard", "briar", "yard", "annex"];
const ROOM_SPELLS = {
  storeroom: ["Lumos", "Wingardium Leviosa", "Alohomora"],
  orchard: ["Lumos", "Accio"],
  briar: ["Lumos", "Diffindo", "Alohomora", "Wingardium Leviosa"],
  yard: ["Stupefy", "Expelliarmus"],
  annex: ["Lumos", "Finite Incantatem", "Alohomora", "Wingardium Leviosa", "Stupefy"],
};
const LEVEL_SPELLS = ROOM_SPELLS.storeroom;
const WRONG_SPELL_PENALTY_MS = 4000;
const DUMMY_STUN_MS = 9000;

function initialState() {
  return {
    room: "storeroom",
    storeroom: {
      lit: false,
      crateMoved: false,
      doorOpen: false,
    },
    orchard: {
      lit: false,
      keyDown: false,
      holdingKey: false,
      keyGiven: false,
      gateOpen: false,
      pearDown: false,
      gloveDown: false,
    },
    briar: {
      lit: false,
      vines: [false, false, false],
      gateOpen: false,
    },
    yard: {
      dummyStunned: false,
      dummyStunnedUntil: 0,
      wandDropped: false,
      holdingWand: false,
      wandReturned: false,
      gateOpen: false,
    },
    annex: {
      lit: false,
      charmEnded: false,
      doorOpen: false,
    },
    lit: false,
    crateMoved: false,
    doorOpen: false,
    complete: false,
  };
}

function cloneState(state) {
  const source = state || initialState();
  const next = initialState();
  next.room = ROOM_ORDER.includes(source.room) ? source.room : "storeroom";
  next.storeroom = Object.assign(next.storeroom, source.storeroom || {});
  if (source.lit !== undefined && !source.storeroom) next.storeroom.lit = Boolean(source.lit);
  if (source.crateMoved !== undefined && !source.storeroom) {
    next.storeroom.crateMoved = Boolean(source.crateMoved);
  }
  if (source.doorOpen !== undefined && !source.storeroom) {
    next.storeroom.doorOpen = Boolean(source.doorOpen);
  }
  next.orchard = Object.assign(next.orchard, source.orchard || {});
  next.briar = Object.assign(next.briar, source.briar || {});
  next.briar.vines = Array.isArray(source.briar && source.briar.vines)
    ? source.briar.vines.map(Boolean)
    : [false, false, false];
  next.yard = Object.assign(next.yard, source.yard || {});
  next.annex = Object.assign(next.annex, source.annex || {});
  return snapshot(next);
}

function snapshot(state) {
  const current = state || initialState();
  const storeroom = current.storeroom || {};
  current.lit = Boolean(storeroom.lit);
  current.crateMoved = Boolean(storeroom.crateMoved);
  current.doorOpen = Boolean(storeroom.doorOpen);
  current.complete = roomComplete(current);
  return current;
}

function roomSpells(room) {
  return ROOM_SPELLS[room] || ROOM_SPELLS.storeroom;
}

function isLevelSpell(spell, room) {
  return roomSpells(room || "storeroom").includes(spell);
}

function vinesCleared(state) {
  return (state.briar.vines || []).every(Boolean);
}

function roomComplete(state) {
  const room = state.room;
  if (room === "storeroom") return Boolean(state.storeroom.doorOpen);
  if (room === "orchard") return Boolean(state.orchard.gateOpen);
  if (room === "briar") return Boolean(state.briar.gateOpen);
  if (room === "yard") return Boolean(state.yard.gateOpen);
  if (room === "annex") return Boolean(state.annex.doorOpen);
  return false;
}

function chapterComplete(state) {
  return state.room === "annex" && Boolean(state.annex.doorOpen);
}

function result(state, kind, message, extra) {
  return Object.assign(
    {
      state: snapshot(state),
      kind: kind,
      penalty: false,
      message: message,
    },
    extra || {}
  );
}

function keeperLine(state) {
  const current = cloneState(state);
  const room = current.room;
  if (room === "storeroom") {
    if (current.storeroom.doorOpen) {
      return "The door is open. Thank you. The lamps died all down the hill, not only in here. Warden Corin Hale was taking the Watch Lantern to the tower for Lantern Night. If you can walk the grounds, he will need you. Start in the orchard. Nessa Quill keeps the key he dropped.";
    }
    if (!current.storeroom.lit) {
      return "I'm Mira Vale, keeper of this storeroom. My wall lamps died, and I locked the door from inside. Something of mine is jammed against it, but I cannot see.";
    }
    if (!current.storeroom.crateMoved) {
      return "That's my traveling trunk against the door. I dragged it there when the lamps went out. Please lift it so the door can swing.";
    }
    return "The trunk is aside. I sealed this lock myself. Open it and I can leave.";
  }
  if (room === "orchard") {
    if (current.orchard.gateOpen) {
      return "That's it. I'll keep it safe until you reach the tower. Bram Hollow is at the garden gate, and the briars have him shut in. Go on. I'll tell Corin you have the key if he comes back this way.";
    }
    if (current.orchard.holdingKey) {
      return "You have the key. Bring it to me and I will open the orchard gate.";
    }
    if (current.orchard.keyDown) {
      return "The key is down. Pick it up and bring it here.";
    }
    if (!current.orchard.lit) {
      return "I'm Nessa Quill. I keep this orchard. When the lamps died, Warden Hale ran through here with the tower key and the branch took it. I tried the ladder and turned my ankle. The key is still up there. Please get it down for me. I cannot reach it, and he cannot open the tower without it.";
    }
    return "The pear tree is lit. The key is still in the high branches. Call that key down. A pear will come if you ask for a pear.";
  }
  if (room === "briar") {
    if (current.briar.gateOpen) {
      return "That's the way. The yard is next, and Ellis Ward is shouting at a dummy that should not be walking. After that, the charm annex. Whatever slipped tonight started there.";
    }
    if (!current.briar.lit) {
      return "Bram Hollow, groundskeeper. These briars woke when the night ward slipped. They've tied the gate shut, and my shears are on your side of the bars. Don't pull them with your hands. They tighten. Cut the vines off the latch, and I can open the gate from here.";
    }
    const left = current.briar.vines.filter(function (cut) {
      return !cut;
    }).length;
    return left === 1
      ? "One knot still holds the latch. Cut that briar and I can open the gate."
      : "The latch is under the leaves. Cut the briars, not the door.";
  }
  if (room === "yard") {
    if (current.yard.gateOpen) {
      return "Thank you. The dummy can sleep. Ivo Marsh is in the annex, and he says a charm got away from him. If he's right, that's why the night went strange. Go carefully. He'll tell you what he needs.";
    }
    if (current.yard.holdingWand) {
      return "That's my wand. Bring it back and I can settle the circle.";
    }
    if (current.yard.wandDropped) {
      return "The wand is on the ground. Pick it up and bring it to me.";
    }
    return "Ellis Ward. I teach the practice circle. When the lamps died, the yard charm stuck, and the dummy got up. Then that imp took my wand. Stun the dummy if it comes at you. Take the wand back from the imp. I can settle the circle once I have it. Please don't cross until one of those is done, or both, if there are enough of you.";
  }
  if (current.annex.doorOpen) {
    return "It's over. I am sorry. The holding charm fed the frayed cord, and the cord fed every dark lamp on the hill. Warden Hale is at the foot of the tower with the Watch Lantern. It will not light while the shades are on the stairs. He will ask you to walk up with him. Please do. I will stay and keep this room quiet.";
  }
  if (current.annex.charmEnded) {
    return "The charm is ended. The inner door is only a door now. I can open it.";
  }
  if (!current.annex.lit) {
    return "Ivo Marsh. I set a holding charm on this shelf, and it slipped. It is still running. The bookcase will not come down, and that shield on the inner door will not drop. I cannot cancel it from inside the charm. End the working, please. Finite Incantatem, if you know it. Then we can see the hill, and I can tell the Warden what I did.";
  }
  return "The annex lamps are lit. The bookcase is still hanging, and the shield is still humming. End the working.";
}

function roomHint(state) {
  const current = cloneState(state);
  if (current.room === "storeroom") {
    if (current.storeroom.doorOpen) return "Mira's storeroom door is open. Walk through to the orchard.";
    if (!current.storeroom.lit) return "Mira's storeroom is dark.";
    if (!current.storeroom.crateMoved) return "Mira's trunk blocks the door she locked.";
    return "Mira's lock is still sealed.";
  }
  if (current.room === "orchard") {
    if (current.orchard.gateOpen) return "Nessa opened the orchard gate. Walk through to the garden.";
    if (current.orchard.holdingKey) return "Carry the key to Nessa Quill.";
    if (current.orchard.keyDown) return "The tower key is on the orchard grass.";
    if (!current.orchard.lit) return "The orchard pear tree is too dark to see the key.";
    return "The tower key is caught in the pear branches.";
  }
  if (current.room === "briar") {
    if (current.briar.gateOpen) return "Bram opened the garden gate. Walk through to the yard.";
    if (!current.briar.lit) return "The garden gate is in shadow.";
    return "Briars hold the garden latch.";
  }
  if (current.room === "yard") {
    if (current.yard.gateOpen) return "Ellis settled the circle. Walk through to the annex.";
    if (current.yard.holdingWand) return "Return Ellis Ward's wand.";
    if (current.yard.wandDropped) return "Ellis's wand is on the yard stones.";
    return "The practice yard is wild.";
  }
  if (current.annex.doorOpen) return "The annex is quiet. The hill path waits beyond this door.";
  if (current.annex.charmEnded) return "The stuck charm has ended.";
  if (!current.annex.lit) return "The charm annex lamps are dead.";
  return "A holding charm still hangs in the annex.";
}

function applyStoreroom(state, spell) {
  const current = state.storeroom;
  if (current.doorOpen) {
    return result(state, "already_open", "Mira's storeroom door is already open.");
  }
  if (spell === "Lumos") {
    if (current.lit) return result(state, "already_done", "Mira's storeroom is already lit.");
    current.lit = true;
    return result(state, "progress", "Lumos lights Mira's dead lamps. Her traveling trunk is jammed against the door.");
  }
  if (spell === "Wingardium Leviosa") {
    if (!current.lit) return result(state, "blocked", "Mira cannot see her trunk in the dark.");
    if (current.crateMoved) return result(state, "already_done", "Mira's trunk is already aside.");
    current.crateMoved = true;
    return result(state, "progress", "Wingardium Leviosa lifts Mira's trunk. The lock she sealed is clear.");
  }
  if (!current.lit) return result(state, "blocked", "Mira locked the door, but the keyhole is lost in the dark.");
  if (!current.crateMoved) return result(state, "blocked", "Mira's trunk still blocks the lock she sealed.");
  current.doorOpen = true;
  return result(state, "complete", "Alohomora opens the lock Mira sealed. She can leave the storeroom.");
}

function applyOrchard(state, spell, ctx) {
  const current = state.orchard;
  const target = ctx && ctx.target;
  if (current.gateOpen) {
    return result(state, "already_open", "Nessa has already opened the orchard gate.");
  }
  if (spell === "Lumos") {
    if (current.lit) return result(state, "already_done", "The pear tree is already lit.");
    current.lit = true;
    return result(state, "progress", "Lumos lights the pear branches. The tower key glints in the leaves.");
  }
  if (!current.lit) {
    return result(state, "blocked", "The branches are too dark. Light the tree first.");
  }
  if (target === "pear") {
    current.pearDown = true;
    return result(state, "progress", "Accio brings a pear down. That is not the key.");
  }
  if (target === "glove") {
    current.gloveDown = true;
    return result(state, "progress", "Accio brings Nessa's glove. That is not the key.");
  }
  if (target === "tile") {
    return result(state, "blocked", "Accio tugs a loose tile. The key stays in the tree.");
  }
  if (target !== "key") {
    return result(state, "blocked", "Face the key in the pear tree, then call it down.");
  }
  if (current.keyDown) {
    return result(state, "already_done", "The tower key is already down.");
  }
  current.keyDown = true;
  return result(state, "progress", "Accio calls the tower key down from the pear tree.");
}

function applyBriar(state, spell, ctx) {
  const current = state.briar;
  const target = ctx && ctx.target;
  if (current.gateOpen) {
    return result(state, "already_open", "Bram has already opened the garden gate.");
  }
  if (spell === "Lumos") {
    if (current.lit) return result(state, "already_done", "The garden gate is already lit.");
    current.lit = true;
    return result(state, "progress", "Lumos finds the latch under the briar leaves.");
  }
  if (spell === "Alohomora") {
    if (!vinesCleared(state)) {
      return result(state, "blocked", "The latch is buried. Alohomora cannot reach it.");
    }
    return result(state, "blocked", "Bram can lift the latch once the briars are gone.");
  }
  if (spell === "Wingardium Leviosa") {
    return result(state, "blocked", "A loose cane lifts, then drops. The knot stays.");
  }
  if (!current.lit) {
    return result(state, "blocked", "The gate is in shadow. Light the latch first.");
  }
  if (target === "gate") {
    return result(state, "blocked", "The gate stays. Cut the briars, not the door.");
  }
  const vineIndex = target === "vine-0" ? 0 : target === "vine-1" ? 1 : target === "vine-2" ? 2 : -1;
  if (vineIndex < 0) {
    return result(state, "blocked", "Face a briar knot on the latch.");
  }
  if (current.vines[vineIndex]) {
    return result(state, "already_done", "That briar is already cut.");
  }
  current.vines[vineIndex] = true;
  if (vinesCleared(state)) {
    current.gateOpen = true;
    return result(state, "complete", "Diffindo cuts the last latch-vine. Bram lifts the latch and opens the gate.");
  }
  return result(state, "progress", "Diffindo cuts a briar from the latch.");
}

function applyYard(state, spell, ctx) {
  const current = state.yard;
  const target = ctx && ctx.target;
  const now = (ctx && ctx.now) || Date.now();
  if (current.gateOpen) {
    return result(state, "already_open", "Ellis has already settled the practice circle.");
  }
  if (spell === "Stupefy") {
    if (target === "dummy") {
      current.dummyStunned = true;
      current.dummyStunnedUntil = now + DUMMY_STUN_MS;
      return result(state, "progress", "Stupefy sits the training dummy down.");
    }
    if (target === "imp") {
      if (!current.wandDropped && !current.holdingWand && !current.wandReturned) {
        current.wandDropped = true;
        return result(state, "progress", "Stupefy drops the knot-imp for a moment. Ellis's wand falls.");
      }
      return result(state, "already_done", "The knot-imp is down. The wand is already loose.");
    }
    return result(state, "blocked", "Face the dummy or the knot-imp.");
  }
  if (target === "dummy") {
    return result(state, "blocked", "The dummy has no wand to take.");
  }
  if (target !== "imp") {
    return result(state, "blocked", "Face the knot-imp that holds Ellis's wand.");
  }
  if (current.wandReturned || current.holdingWand || current.wandDropped) {
    return result(state, "already_done", "Ellis's wand is already out of the imp's hand.");
  }
  current.wandDropped = true;
  return result(state, "progress", "Expelliarmus knocks Ellis's wand from the knot-imp.");
}

function applyAnnex(state, spell, ctx) {
  const current = state.annex;
  const target = ctx && ctx.target;
  if (current.doorOpen) {
    return result(state, "already_open", "The annex door is already open.");
  }
  if (spell === "Lumos") {
    if (current.lit) return result(state, "already_done", "The annex lamps are already lit.");
    current.lit = true;
    return result(state, "progress", "Lumos lights the annex. The bookcase is still hanging.");
  }
  if (spell === "Wingardium Leviosa") {
    return result(state, "blocked", "The bookcase lifts a little, and the charm puts it back.");
  }
  if (spell === "Alohomora") {
    if (!current.charmEnded) {
      return result(state, "blocked", "Alohomora does nothing to the humming shield.");
    }
    current.doorOpen = true;
    return result(state, "complete", "Alohomora opens the inner door.");
  }
  if (spell === "Stupefy") {
    return result(state, "blocked", "Stupefy does nothing to the furniture.");
  }
  if (!current.lit) {
    return result(state, "blocked", "The annex is too dark to see the stuck charm.");
  }
  if (target !== "bookcase" && target !== "shield") {
    return result(state, "blocked", "Face the floating bookcase or the humming shield.");
  }
  if (current.charmEnded) {
    return result(state, "already_done", "The holding charm has already ended.");
  }
  current.charmEnded = true;
  current.doorOpen = true;
  return result(state, "complete", "Finite Incantatem ends the stuck charm. The bookcase settles, the shield drops, and Ivo opens the door.");
}

function applySpell(state, spell, ctx) {
  const current = cloneState(state);
  const room = current.room;

  if (!spell) {
    return result(current, "unmatched", unmatchedMessage(room));
  }

  if (roomComplete(current) && room !== "annex") {
    return result(current, "already_open", roomHint(current));
  }
  if (room === "annex" && current.annex.doorOpen) {
    return result(current, "already_open", "The annex door is already open.");
  }

  if (!isLevelSpell(spell, room)) {
    return result(
      current,
      "wrong_spell",
      spell + " is the wrong spell for this room. You are stunned.",
      { penalty: true, penaltyMs: WRONG_SPELL_PENALTY_MS }
    );
  }

  if (room === "storeroom") return applyStoreroom(current, spell);
  if (room === "orchard") return applyOrchard(current, spell, ctx || {});
  if (room === "briar") return applyBriar(current, spell, ctx || {});
  if (room === "yard") return applyYard(current, spell, ctx || {});
  return applyAnnex(current, spell, ctx || {});
}

function unmatchedMessage(room) {
  if (room === "storeroom") return "Mira hears nothing useful. The storeroom stays as it is.";
  if (room === "orchard") return "Nessa hears nothing useful. The key stays in the tree.";
  if (room === "briar") return "Bram hears nothing useful. The briars stay tied.";
  if (room === "yard") return "Ellis hears nothing useful. The circle stays wild.";
  return "Ivo hears nothing useful. The charm stays stuck.";
}

function interact(state, near, ctx) {
  const current = cloneState(state);
  const now = (ctx && ctx.now) || Date.now();
  if (current.room === "orchard") {
    if (near === "key" && current.orchard.keyDown && !current.orchard.holdingKey && !current.orchard.keyGiven) {
      current.orchard.holdingKey = true;
      return result(current, "progress", "You pick up the tower key.");
    }
    if (near === "nessa" && current.orchard.holdingKey && !current.orchard.gateOpen) {
      current.orchard.holdingKey = false;
      current.orchard.keyGiven = true;
      current.orchard.gateOpen = true;
      return result(current, "complete", "Nessa takes the key and opens the orchard gate.");
    }
  }
  if (current.room === "yard") {
    if (current.yard.dummyStunned && current.yard.dummyStunnedUntil && now > current.yard.dummyStunnedUntil) {
      current.yard.dummyStunned = false;
      current.yard.dummyStunnedUntil = 0;
    }
    if (near === "wand" && current.yard.wandDropped && !current.yard.holdingWand && !current.yard.wandReturned) {
      current.yard.wandDropped = false;
      current.yard.holdingWand = true;
      return result(current, "progress", "You pick up Ellis Ward's wand.");
    }
    if (near === "ellis" && current.yard.holdingWand && !current.yard.gateOpen) {
      current.yard.holdingWand = false;
      current.yard.wandReturned = true;
      current.yard.gateOpen = true;
      return result(current, "complete", "Ellis takes the wand and settles the yard charm.");
    }
  }
  if (current.room === "briar" && near === "briar" && !current.briar.gateOpen) {
    return result(current, "blocked", "The briars tighten. You step back.");
  }
  return result(current, "idle", "");
}

function wakeDummy(state, now) {
  const current = cloneState(state);
  const stamp = now || Date.now();
  if (
    current.room === "yard" &&
    current.yard.dummyStunned &&
    current.yard.dummyStunnedUntil &&
    stamp > current.yard.dummyStunnedUntil &&
    !current.yard.gateOpen
  ) {
    current.yard.dummyStunned = false;
    current.yard.dummyStunnedUntil = 0;
    return result(current, "progress", "The dummy gets back up.");
  }
  return result(current, "idle", "");
}

function advance(state) {
  const current = cloneState(state);
  if (!roomComplete(current)) {
    return result(current, "blocked", "The way on is still shut.");
  }
  const index = ROOM_ORDER.indexOf(current.room);
  if (index < 0 || index >= ROOM_ORDER.length - 1) {
    return result(current, "complete", "The mini levels are done. The lantern tower is still ahead.");
  }
  current.room = ROOM_ORDER[index + 1];
  return result(current, "advance", "You walk on to the next room.");
}

function speakerName(state) {
  const room = cloneState(state).room;
  if (room === "storeroom") return "Mira Vale";
  if (room === "orchard") return "Nessa Quill";
  if (room === "briar") return "Bram Hollow";
  if (room === "yard") return "Ellis Ward";
  return "Ivo Marsh";
}

const api = {
  ROOM_ORDER,
  ROOM_SPELLS,
  LEVEL_SPELLS,
  WRONG_SPELL_PENALTY_MS,
  DUMMY_STUN_MS,
  initialState,
  cloneState,
  isLevelSpell,
  roomSpells,
  keeperLine,
  roomHint,
  speakerName,
  roomComplete,
  chapterComplete,
  applySpell,
  interact,
  wakeDummy,
  advance,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}
if (typeof window !== "undefined") {
  window.LevelPuzzle = api;
}
})();
