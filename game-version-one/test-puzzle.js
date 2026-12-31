"use strict";

const assert = require("assert");
const { applySpell, initialState, LEVEL_SPELLS, keeperLine } = require("./puzzle");

assert.deepStrictEqual(LEVEL_SPELLS, ["Lumos", "Wingardium Leviosa", "Alohomora"]);

let state = initialState();
assert.match(keeperLine(state), /Mira Vale/);
assert.match(keeperLine(state), /locked the door/);

let result = applySpell(state, null);
assert.strictEqual(result.kind, "unmatched");
assert.strictEqual(result.state.doorOpen, false);
assert.strictEqual(result.penalty, false);

result = applySpell(state, "Stupefy");
assert.strictEqual(result.kind, "wrong_spell");
assert.strictEqual(result.penalty, true);
assert.strictEqual(result.state.doorOpen, false);
assert.strictEqual(result.state.lit, false);

result = applySpell(state, "Alohomora");
assert.strictEqual(result.kind, "blocked");
assert.strictEqual(result.state.doorOpen, false);

result = applySpell(state, "Wingardium Leviosa");
assert.strictEqual(result.kind, "blocked");
assert.strictEqual(result.state.crateMoved, false);

result = applySpell(state, "Lumos");
assert.strictEqual(result.kind, "progress");
assert.strictEqual(result.state.lit, true);
state = result.state;

result = applySpell(state, "Alohomora");
assert.strictEqual(result.kind, "blocked");
assert.strictEqual(result.state.doorOpen, false);

result = applySpell(state, "Accio");
assert.strictEqual(result.kind, "wrong_spell");
assert.strictEqual(result.state.lit, true);

result = applySpell(state, "Wingardium Leviosa");
assert.strictEqual(result.kind, "progress");
assert.strictEqual(result.state.crateMoved, true);
state = result.state;

result = applySpell(state, "Lumos");
assert.strictEqual(result.kind, "already_done");

result = applySpell(state, "Alohomora");
assert.strictEqual(result.kind, "complete");
assert.strictEqual(result.state.doorOpen, true);
state = result.state;

result = applySpell(state, "Stupefy");
assert.strictEqual(result.kind, "already_open");

console.log("puzzle tests passed");
