"use strict";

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

const ALIASES = {
  Alohomora: ["alohomora", "ala homora", "alo homora", "a lohomora"],
  Lumos: ["lumos", "lumous", "lumus"],
  "Wingardium Leviosa": [
    "wingardium leviosa",
    "wingardium leviosar",
    "wingardium levio sa",
    "wingardium leviosa",
    "wing gardium leviosa",
  ],
  Accio: ["accio", "achio", "axio", "atchio"],
  Expelliarmus: ["expelliarmus", "expelliarmas", "expelli armus", "expelliarmoose"],
  Stupefy: ["stupefy", "stupefi", "stupefie", "stupefy"],
  Protego: ["protego", "pro tego"],
  "Expecto Patronum": [
    "expecto patronum",
    "expecto patronam",
    "expecto patronem",
    "expecto patron um",
  ],
  "Finite Incantatem": [
    "finite incantatem",
    "finite incantatum",
    "finite incantatem",
    "finite in cantatem",
  ],
  Diffindo: ["diffindo", "difindo", "defindo", "di findo"],
};

const FILLERS = new Set(["please", "cast", "spell", "the", "a"]);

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

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function maxDistance(target) {
  if (target.length <= 6) return 1;
  if (target.length <= 12) return 2;
  return 3;
}

function closeEnough(heard, target) {
  const distance = levenshtein(heard, target);
  if (distance > maxDistance(target)) return false;
  if (target.length === 0) return false;
  return distance / target.length <= 0.28;
}

function lookupIndexed(transcript) {
  if (typeof require === "function") {
    try {
      return require("./spell-index").lookupIndexedSpell(transcript);
    } catch {
      return null;
    }
  }
  return null;
}

function matchSpell(transcript) {
  const raw = normalize(transcript);
  const heard = stripFillers(raw);
  if (!heard) {
    return { spell: null, transcript: String(transcript || ""), normalized: raw };
  }

  const indexed = lookupIndexed(transcript);
  if (indexed) {
    return {
      spell: indexed,
      transcript: String(transcript || ""),
      normalized: raw,
      source: "index",
    };
  }

  for (const spell of SPELLS) {
    const canonical = normalize(spell);
    const aliases = (ALIASES[spell] || []).map(normalize);
    const candidates = [canonical, ...aliases];
    for (const candidate of candidates) {
      if (heard === candidate) {
        return { spell, transcript: String(transcript || ""), normalized: raw };
      }
    }
  }

  let best = null;
  for (const spell of SPELLS) {
    const canonical = normalize(spell);
    const aliases = (ALIASES[spell] || []).map(normalize);
    const candidates = [canonical, ...aliases];
    for (const candidate of candidates) {
      if (!closeEnough(heard, candidate)) continue;
      const distance = levenshtein(heard, candidate);
      if (!best || distance < best.distance) {
        best = { spell, distance };
      }
    }
  }

  return {
    spell: best ? best.spell : null,
    transcript: String(transcript || ""),
    normalized: raw,
  };
}

const api = { SPELLS, normalize, matchSpell };

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
}
if (typeof window !== "undefined") {
  window.SpellMatch = api;
}
