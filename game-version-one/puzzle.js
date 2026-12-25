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

function applySpell(state, spell) {
  const current = snapshot(state || initialState());

  if (current.doorOpen) {
    return {
      state: current,
      kind: "already_open",
      penalty: false,
      message: "The door is already open.",
    };
  }

  if (!spell) {
    return {
      state: current,
      kind: "unmatched",
      penalty: false,
      message: "Nothing happened. The lock stays shut.",
    };
  }

  if (!isLevelSpell(spell)) {
    return {
      state: current,
      kind: "wrong_spell",
      penalty: true,
      penaltyMs: WRONG_SPELL_PENALTY_MS,
      message: spell + " is the wrong spell. You are stunned.",
    };
  }

  if (spell === "Lumos") {
    if (current.lit) {
      return {
        state: current,
        kind: "already_done",
        penalty: false,
        message: "The wand is already lit.",
      };
    }
    return {
      state: snapshot({ ...current, lit: true }),
      kind: "progress",
      penalty: false,
      message: "Lumos lights the wand. A heavy crate blocks the door.",
    };
  }

  if (spell === "Wingardium Leviosa") {
    if (!current.lit) {
      return {
        state: current,
        kind: "blocked",
        penalty: false,
        message: "It is too dark to see the crate.",
      };
    }
    if (current.crateMoved) {
      return {
        state: current,
        kind: "already_done",
        penalty: false,
        message: "The crate is already aside.",
      };
    }
    return {
      state: snapshot({ ...current, crateMoved: true }),
      kind: "progress",
      penalty: false,
      message: "Wingardium Leviosa lifts the crate. The lock is clear.",
    };
  }

  if (!current.lit) {
    return {
      state: current,
      kind: "blocked",
      penalty: false,
      message: "It is too dark to find the lock.",
    };
  }
  if (!current.crateMoved) {
    return {
      state: current,
      kind: "blocked",
      penalty: false,
      message: "The crate still blocks the lock.",
    };
  }
  return {
    state: snapshot({ ...current, doorOpen: true }),
    kind: "complete",
    penalty: false,
    message: "Alohomora opens the lock.",
  };
}

const api = {
  LEVEL_SPELLS,
  WRONG_SPELL_PENALTY_MS,
  initialState,
  isLevelSpell,
  applySpell,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}
if (typeof window !== "undefined") {
  window.LevelPuzzle = api;
}
})();
