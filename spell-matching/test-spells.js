"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const storePath = path.join(os.tmpdir(), `spell-variants-test-${process.pid}.json`);
process.env.SPELL_VARIANTS_PATH = storePath;

const { matchSpell } = require("./spells");
const index = require("./spell-index");
index.resetForTests([]);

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

expectMatch("aloha moro", "Alohomora");
expectNoMatch("the weather is nice today");

assert.strictEqual(index.lookupIndexedSpell("aloha moro"), "Alohomora");
assert.strictEqual(index.lookupIndexedSpell("hello there"), null);

const added = index.addTrainedVariant("alohomora cranberry", "Alohomora");
assert.strictEqual(added.ok, true);
assert.strictEqual(index.lookupIndexedSpell("alohomora cranberry"), "Alohomora");
assert.strictEqual(matchSpell("alohomora cranberry").spell, "Alohomora");

assert.strictEqual(index.lookupIndexedSpell("aloha banana"), null);
const batched = index.addTrainedVariants(
  ["aloha banana", "aloha mango"],
  "Alohomora"
);
assert.strictEqual(batched.ok, true);
assert.strictEqual(batched.saved.length, 2);
assert.strictEqual(index.lookupIndexedSpell("aloha banana"), "Alohomora");
assert.strictEqual(index.lookupIndexedSpell("aloha mango"), "Alohomora");
index.removeTrainedVariant("aloha banana");
index.removeTrainedVariant("aloha mango");

const listed = index.listVariants();
assert.ok(listed.trained.some((row) => row.variant === "alohomora cranberry"));

const removed = index.removeTrainedVariant("alohomora cranberry");
assert.strictEqual(removed.ok, true);
assert.strictEqual(index.lookupIndexedSpell("alohomora cranberry"), null);
expectNoMatch("alohomora cranberry");

try {
  fs.unlinkSync(storePath);
} catch {
  /* temp file may already be gone */
}

console.log("spell matcher tests passed");
