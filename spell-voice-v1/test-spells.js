"use strict";

const assert = require("assert");
const { matchSpell } = require("./spells");

function expectMatch(input, spell) {
  const result = matchSpell(input);
  assert.strictEqual(result.spell, spell, `${JSON.stringify(input)} -> ${result.spell}, expected ${spell}`);
}

function expectNoMatch(input) {
  const result = matchSpell(input);
  assert.strictEqual(result.spell, null, `${JSON.stringify(input)} matched ${result.spell}`);
}

expectMatch("Lumos", "Lumos");
expectMatch("lumos!", "Lumos");
expectMatch("Cast Alohomora please", "Alohomora");
expectMatch("wingardium leviosa", "Wingardium Leviosa");
expectMatch("Expecto Patronum.", "Expecto Patronum");
expectMatch("finite incantatem", "Finite Incantatem");
expectMatch("diffindo", "Diffindo");
expectMatch("expelliarmus", "Expelliarmus");
expectMatch("stupefy", "Stupefy");
expectMatch("protego", "Protego");
expectMatch("accio", "Accio");

expectNoMatch("");
expectNoMatch("hello there");
expectNoMatch("open the door");
expectNoMatch("lumos maxima");
expectNoMatch("wingardium");
expectNoMatch("I think we should go left");

console.log("spell matcher tests passed");
