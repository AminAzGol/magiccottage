import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const footerPath = path.join(repoRoot, "apps/web/src/components/ShopFooter.tsx");
const badgePath = path.join(repoRoot, "apps/web/src/components/TrustBadge.tsx");
const thisTest = fileURLToPath(import.meta.url);

const SKIP_DIRS = new Set([".git", "node_modules", "dist", ".next", "coverage"]);
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".scss", ".json", ".md", ".html", ".prisma", ".yml", ".yaml", ".env", ".example", ".txt"]);

function walk(dir: string, files: string[] = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function isGuardComment(line: string) {
  return /Trust badges: eNamad \+ Zibal/.test(line) && /3ad017b/.test(line);
}

describe("footer trust badges", () => {
  test("ShopFooter renders only eNamad and Zibal, with a graceful image fallback", () => {
    const footer = readFileSync(footerPath, "utf8");
    const badge = readFileSync(badgePath, "utf8");
    assert.match(footer, /Trust badges: eNamad \+ Zibal\. Samandehi intentionally removed in 3ad017b/);
    assert.match(footer, /trustseal\.enamad\.ir/);
    assert.match(footer, /Trustseal\.eNamad\.ir\/logo\.aspx/);
    assert.match(footer, /zibal\.ir\/trust\/assets\/2\.png/);
    assert.match(footer, /gateway\.zibal\.ir\/trustMe/);
    assert.equal((footer.match(/<TrustBadge/g) ?? []).length, 2);
    assert.match(badge, /onError=\{\(\) => setFailed\(true\)\}/);
    assert.match(badge, /footer-badge-fallback/);
    assert.doesNotMatch(footer.replace(/\{\/\*[\s\S]*?\*\/\}/g, ""), /samandehi|سامانده/i);
  });

  test("Samandehi cannot reappear in source, config, styles, or commented-out code", () => {
    const leftovers: string[] = [];
    for (const file of walk(repoRoot)) {
      if (file === thisTest) continue;
      const ext = path.extname(file);
      if (ext && !TEXT_EXT.has(ext) && path.basename(file) !== ".env.example") continue;
      let text = "";
      try {
        text = readFileSync(file, "utf8");
      } catch {
        continue;
      }
      if (!/samandehi|سامانده/i.test(text)) continue;
      const relative = path.relative(repoRoot, file);
      if (relative === path.join("apps/web/src/components/ShopFooter.tsx")) {
        const unexpected = text
          .split(/\r?\n/)
          .filter((line) => /samandehi|سامانده/i.test(line) && !isGuardComment(line));
        if (unexpected.length) leftovers.push(`${relative}: ${unexpected.join(" | ")}`);
        continue;
      }
      leftovers.push(relative);
    }
    assert.deepEqual(leftovers, []);
  });
});
