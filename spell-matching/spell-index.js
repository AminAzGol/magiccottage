"use strict";

const fs = require("fs");
const path = require("path");

const SPELLS = [
  "Alohomora",
  "Lumos",
  "Wingardium Leviosa",
  "Accio",
  "Expelliarmus",
  "Stupefy",
  "Protego",
  "Expecto Patronum",
  "Finite Incantatem",
  "Diffindo",
];

const SEEDED_VARIANTS = {
  Alohomora: [
    "alohomora",
    "aloha moro",
    "aloha mora",
    "aloha more",
    "ala homora",
    "alo homora",
    "a lohomora",
  ],
  Lumos: ["lumos", "lumous", "lumus", "loomos"],
  "Wingardium Leviosa": [
    "wingardium leviosa",
    "wingardium leviosar",
    "wingardium levio sa",
    "wing gardium leviosa",
    "when gardium leviosa",
  ],
  Accio: ["accio", "achio", "axio", "atchio", "aksio"],
  Expelliarmus: [
    "expelliarmus",
    "expelliarmas",
    "expelli armus",
    "expelliarmoose",
    "expel the armus",
  ],
  Stupefy: ["stupefy", "stupefi", "stupefie", "stupid fy"],
  Protego: ["protego", "pro tego", "protago"],
  "Expecto Patronum": [
    "expecto patronum",
    "expecto patronam",
    "expecto patronem",
    "expecto patron um",
  ],
  "Finite Incantatem": [
    "finite incantatem",
    "finite incantatum",
    "finite in cantatem",
    "finite incantation",
  ],
  Diffindo: ["diffindo", "difindo", "defindo", "di findo"],
};

const FILLERS = new Set(["please", "cast", "spell", "the", "a"]);
const STORE_PATH =
  process.env.SPELL_VARIANTS_PATH ||
  path.join(__dirname, "..", "data", "trained-variants.json");

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripFillers(normalized) {
  const words = normalized.split(" ").filter(Boolean);
  let start = 0;
  let end = words.length;
  while (start < end && FILLERS.has(words[start])) start += 1;
  while (end > start && FILLERS.has(words[end - 1])) end -= 1;
  return words.slice(start, end).join(" ");
}

function compact(text) {
  return String(text || "").replace(/\s+/g, "");
}

function keysFor(text) {
  const heard = stripFillers(normalize(text));
  if (!heard) return [];
  const keys = [heard];
  const squeezed = compact(heard);
  if (squeezed && squeezed !== heard) keys.push(squeezed);
  return keys;
}

function isCanonicalSpell(spell) {
  return SPELLS.includes(spell);
}

function canonicalForName(text) {
  const heard = stripFillers(normalize(text));
  if (!heard) return null;
  for (const spell of SPELLS) {
    if (heard === normalize(spell) || compact(heard) === compact(normalize(spell))) {
      return spell;
    }
  }
  return null;
}

const exact = new Map();
const compactIndex = new Map();
const seededKeys = new Set();
let trained = [];

function remember(map, key, spell) {
  if (!key) return;
  if (!map.has(key)) map.set(key, spell);
}

function indexEntry(variant, spell, source) {
  const keys = keysFor(variant);
  for (const key of keys) {
    remember(exact, key, spell);
    remember(compactIndex, compact(key), spell);
    if (source === "seeded") seededKeys.add(key);
  }
}

function rebuild() {
  exact.clear();
  compactIndex.clear();
  seededKeys.clear();
  for (const spell of SPELLS) {
    indexEntry(spell, spell, "seeded");
    for (const variant of SEEDED_VARIANTS[spell] || []) {
      indexEntry(variant, spell, "seeded");
    }
  }
  // Trained mappings win over seeded ones for the same key.
  for (const row of trained) {
    const keys = keysFor(row.variant);
    for (const key of keys) {
      exact.set(key, row.spell);
      compactIndex.set(compact(key), row.spell);
    }
  }
}

function loadTrained() {
  trained = [];
  if (!fs.existsSync(STORE_PATH)) {
    rebuild();
    return;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    const rows = Array.isArray(parsed) ? parsed : parsed.variants;
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (!row || !isCanonicalSpell(row.spell)) continue;
        const variant = stripFillers(normalize(row.variant || row.transcript || ""));
        if (!variant) continue;
        trained.push({
          variant,
          spell: row.spell,
          transcript: String(row.transcript || row.variant || variant),
        });
      }
    }
  } catch {
    trained = [];
  }
  rebuild();
}

function saveTrained() {
  const dir = path.dirname(STORE_PATH);
  fs.mkdirSync(dir, { recursive: true });
  const payload = {
    variants: trained.map((row) => ({
      variant: row.variant,
      spell: row.spell,
      transcript: row.transcript,
    })),
  };
  fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
}

function lookupIndexedSpell(transcript) {
  loadTrained();
  const keys = keysFor(transcript);
  for (const key of keys) {
    if (exact.has(key)) return exact.get(key);
    const squeezed = compact(key);
    if (squeezed && compactIndex.has(squeezed)) return compactIndex.get(squeezed);
  }
  return null;
}

function listVariants() {
  const seeded = [];
  for (const spell of SPELLS) {
    const seen = new Set();
    for (const variant of [spell, ...(SEEDED_VARIANTS[spell] || [])]) {
      const key = stripFillers(normalize(variant));
      if (!key || seen.has(key)) continue;
      seen.add(key);
      seeded.push({ variant: key, spell, source: "seeded", removable: false });
    }
  }
  const trainedRows = trained.map((row) => ({
    variant: row.variant,
    spell: row.spell,
    transcript: row.transcript,
    source: "trained",
    removable: true,
  }));
  return { seeded, trained: trainedRows };
}

function addTrainedVariant(transcript, spell) {
  if (!isCanonicalSpell(spell)) {
    return { ok: false, error: "Unknown spell." };
  }
  const raw = String(transcript || "").trim();
  const variant = stripFillers(normalize(raw));
  if (!variant) {
    return { ok: false, error: "Empty transcript." };
  }
  if (variant.length > 80) {
    return { ok: false, error: "Transcript is too long." };
  }
  const named = canonicalForName(variant);
  if (named && named !== spell) {
    return { ok: false, error: "That phrase is the name of a different spell." };
  }

  const existing = trained.find((row) => row.variant === variant);
  if (existing) {
    existing.spell = spell;
    existing.transcript = raw;
  } else {
    trained.push({ variant, spell, transcript: raw });
  }
  rebuild();
  saveTrained();
  return {
    ok: true,
    variant,
    spell,
    transcript: raw,
  };
}

function addTrainedVariants(transcripts, spell) {
  if (!isCanonicalSpell(spell)) {
    return { ok: false, error: "Unknown spell.", saved: [], failed: [] };
  }
  const list = Array.isArray(transcripts) ? transcripts : [];
  if (!list.length) {
    return { ok: false, error: "No variants to save.", saved: [], failed: [] };
  }
  const saved = [];
  const failed = [];
  for (const transcript of list) {
    const raw = String(transcript || "").trim();
    const variant = stripFillers(normalize(raw));
    if (!variant) {
      failed.push({ transcript: raw, error: "Empty transcript." });
      continue;
    }
    if (variant.length > 80) {
      failed.push({ transcript: raw, error: "Transcript is too long." });
      continue;
    }
    const named = canonicalForName(variant);
    if (named && named !== spell) {
      failed.push({
        transcript: raw,
        error: "That phrase is the name of a different spell.",
      });
      continue;
    }
    const existing = trained.find((row) => row.variant === variant);
    if (existing) {
      existing.spell = spell;
      existing.transcript = raw;
    } else {
      trained.push({ variant, spell, transcript: raw });
    }
    saved.push({ variant, spell, transcript: raw });
  }
  if (saved.length) {
    rebuild();
    saveTrained();
  }
  return {
    ok: saved.length > 0,
    spell,
    saved,
    failed,
    error: saved.length ? null : "No variants were saved.",
  };
}

function removeTrainedVariant(transcript) {
  const variant = stripFillers(normalize(transcript));
  if (!variant) {
    return { ok: false, error: "Empty transcript." };
  }
  const before = trained.length;
  trained = trained.filter((row) => row.variant !== variant);
  if (trained.length === before) {
    return { ok: false, error: "No trained mapping for that phrase." };
  }
  rebuild();
  saveTrained();
  return { ok: true, variant };
}

function resetForTests(rows) {
  trained = Array.isArray(rows) ? rows.slice() : [];
  rebuild();
}

loadTrained();

module.exports = {
  SPELLS,
  STORE_PATH,
  normalize,
  lookupIndexedSpell,
  listVariants,
  addTrainedVariant,
  addTrainedVariants,
  removeTrainedVariant,
  loadTrained,
  resetForTests,
  canonicalForName,
};
