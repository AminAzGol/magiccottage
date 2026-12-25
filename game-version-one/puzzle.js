"use strict";

(function () {
const LEVEL_SPELLS = ["Lumos", "Wingardium Leviosa", "Alohomora"];
const WRONG_SPELL_PENALTY_MS = 4000;

function initialState() {
  return {
    lit: false,
    crateMoved: false,
    doorOpen: false,
  };
}

function isLevelSpell(spell) {
  return LEVEL_SPELLS.includes(spell);
}

function snapshot(state) {
  return {
    lit: Boolean(state.lit),
    crateMoved: Boolean(state.crateMoved),
    doorOpen: Boolean(state.doorOpen),
    complete: Boolean(state.doorOpen),
  };
}

function keeperLine(state) {
  const current = snapshot(state || initialState());
  if (current.doorOpen) {
    return "The door is open. Mira can leave the storeroom she locked.";
  }
  if (!current.lit) {
    return "I'm Mira Vale, keeper of this storeroom. My wall lamps died, and I locked the door from inside. Something of mine is jammed against it, but I cannot see.";
  }
  if (!current.crateMoved) {
    return "That's my traveling trunk against the door. I dragged it there when the lamps went out. Please lift it so the door can swing.";
  }
  return "The trunk is aside. I sealed this lock myself. Open it and I can leave.";
}

function applySpell(state, spell) {
  const current = snapshot(state || initialState());

  if (current.doorOpen) {
    return {
      state: current,
      kind: "already_open",
      penalty: false,
      message: "Mira's storeroom door is already open.",
    };
  }

  if (!spell) {
    return {
      state: current,
      kind: "unmatched",
      penalty: false,
      message: "Mira hears nothing useful. The storeroom stays as it is.",
    };
  }

  if (!isLevelSpell(spell)) {
    return {
      state: current,
      kind: "wrong_spell",
      penalty: true,
      penaltyMs: WRONG_SPELL_PENALTY_MS,
      message: spell + " is the wrong spell for Mira's storeroom. You are stunned.",
    };
  }

  if (spell === "Lumos") {
    if (current.lit) {
      return {
        state: current,
        kind: "already_done",
        penalty: false,
        message: "Mira's storeroom is already lit.",
      };
    }
    return {
      state: snapshot({ ...current, lit: true }),
      kind: "progress",
      penalty: false,
      message: "Lumos lights Mira's dead lamps. Her traveling trunk is jammed against the door.",
    };
  }

  if (spell === "Wingardium Leviosa") {
    if (!current.lit) {
      return {
        state: current,
        kind: "blocked",
        penalty: false,
        message: "Mira cannot see her trunk in the dark.",
      };
    }
    if (current.crateMoved) {
      return {
        state: current,
        kind: "already_done",
        penalty: false,
        message: "Mira's trunk is already aside.",
      };
    }
    return {
      state: snapshot({ ...current, crateMoved: true }),
      kind: "progress",
      penalty: false,
      message: "Wingardium Leviosa lifts Mira's trunk. The lock she sealed is clear.",
    };
  }

  if (!current.lit) {
    return {
      state: current,
      kind: "blocked",
      penalty: false,
      message: "Mira locked the door, but the keyhole is lost in the dark.",
    };
  }
  if (!current.crateMoved) {
    return {
      state: current,
      kind: "blocked",
      penalty: false,
      message: "Mira's trunk still blocks the lock she sealed.",
    };
  }
  return {
    state: snapshot({ ...current, doorOpen: true }),
    kind: "complete",
    penalty: false,
    message: "Alohomora opens the lock Mira sealed. She can leave the storeroom.",
  };
}

const api = {
  LEVEL_SPELLS,
  WRONG_SPELL_PENALTY_MS,
  initialState,
  isLevelSpell,
  keeperLine,
  applySpell,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}
if (typeof window !== "undefined") {
  window.LevelPuzzle = api;
}
})();
