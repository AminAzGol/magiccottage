"use strict";

const assert = require("assert");
const puzzle = require("./puzzle");
const { applySpell, initialState, LEVEL_SPELLS, keeperLine, interact, advance } = puzzle;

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
assert.match(keeperLine(state), /Nessa Quill/);

result = advance(state);
assert.strictEqual(result.kind, "advance");
assert.strictEqual(result.state.room, "orchard");
state = result.state;
assert.match(keeperLine(state), /Nessa Quill/);

result = applySpell(state, "Accio", { target: "key" });
assert.strictEqual(result.kind, "blocked");

result = applySpell(state, "Lumos");
assert.strictEqual(result.state.orchard.lit, true);
state = result.state;

result = applySpell(state, "Accio", { target: "pear" });
assert.strictEqual(result.state.orchard.pearDown, true);
assert.strictEqual(result.state.orchard.keyDown, false);
state = result.state;

result = applySpell(state, "Accio", { target: "key" });
assert.strictEqual(result.state.orchard.keyDown, true);
state = result.state;

result = interact(state, "key");
assert.strictEqual(result.state.orchard.holdingKey, true);
state = result.state;

result = interact(state, "nessa");
assert.strictEqual(result.state.orchard.gateOpen, true);
state = result.state;
assert.match(keeperLine(state), /Bram Hollow/);

state = advance(state).state;
assert.strictEqual(state.room, "briar");
assert.match(keeperLine(state), /Bram Hollow/);

result = applySpell(state, "Diffindo", { target: "vine-0" });
assert.strictEqual(result.kind, "blocked");

state = applySpell(state, "Lumos").state;
result = applySpell(state, "Diffindo", { target: "gate" });
assert.match(result.message, /Cut the briars/);
assert.strictEqual(result.state.briar.vines[0], false);

state = applySpell(state, "Diffindo", { target: "vine-0" }).state;
state = applySpell(state, "Diffindo", { target: "vine-1" }).state;
result = applySpell(state, "Diffindo", { target: "vine-2" });
assert.strictEqual(result.kind, "complete");
assert.strictEqual(result.state.briar.gateOpen, true);
state = result.state;
assert.match(keeperLine(state), /Ellis Ward/);

state = advance(state).state;
assert.strictEqual(state.room, "yard");
result = applySpell(state, "Expelliarmus", { target: "dummy" });
assert.match(result.message, /no wand/);

result = applySpell(state, "Stupefy", { target: "dummy", now: 1000 });
assert.strictEqual(result.state.yard.dummyStunned, true);
state = result.state;

result = applySpell(state, "Expelliarmus", { target: "imp" });
assert.strictEqual(result.state.yard.wandDropped, true);
state = result.state;

state = interact(state, "wand").state;
assert.strictEqual(state.yard.holdingWand, true);
result = interact(state, "ellis");
assert.strictEqual(result.state.yard.gateOpen, true);
state = result.state;
assert.match(keeperLine(state), /Ivo Marsh/);

state = advance(state).state;
assert.strictEqual(state.room, "annex");
assert.match(keeperLine(state), /Ivo Marsh/);

result = applySpell(state, "Finite Incantatem", { target: "bookcase" });
assert.strictEqual(result.kind, "blocked");
state = applySpell(state, "Lumos").state;
result = applySpell(state, "Wingardium Leviosa");
assert.match(result.message, /puts it back/);
result = applySpell(state, "Alohomora");
assert.match(result.message, /humming shield/);
result = applySpell(state, "Finite Incantatem", { target: "shield" });
assert.strictEqual(result.kind, "complete");
assert.strictEqual(result.state.annex.doorOpen, true);
assert.match(keeperLine(result.state), /Watch Lantern/);

console.log("puzzle tests passed");
