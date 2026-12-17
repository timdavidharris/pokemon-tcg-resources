const test = require("node:test");
const assert = require("node:assert/strict");
const { parseDecklist, compareDecks } = require("../js/deck-comparison-core.js");

test("aggregates duplicate cards and ignores section headings/totals", () => {
  const parsed = parseDecklist("Pokémon: 20\n4 Abra (MEG) 087/132\n2 Abra (MEG) 088/132\nTrainer: 10\n3 Poké Pad (SVI) 1/198\n");
  assert.equal(parsed.total, 9);
  assert.equal(parsed.unique, 2);
  assert.equal(parsed.cards.find(card => card.displayName === "Abra").quantity, 6);
});

test("keeps Pokémon from different sets distinct", () => {
  const parsed = parseDecklist("Pokémon\n2 Abra (MEG) 087/132\n1 Abra (TWM) 080/167");
  assert.equal(parsed.unique, 2);
});

test("trainer printings aggregate by name", () => {
  const parsed = parseDecklist("Trainer\n2 Poké Pad (SVI) 1/198\n1 Poké Pad (TEF) 172/162");
  assert.equal(parsed.unique, 1);
  assert.equal(parsed.cards[0].quantity, 3);
});

test("basic energy printings aggregate by energy type", () => {
  const parsed = parseDecklist("Energy\n4 Basic Psychic Energy\n3 Psychic Energy (SVE) 5\n");
  assert.equal(parsed.unique, 1);
  assert.equal(parsed.cards[0].quantity, 7);
});

test("weighted Jaccard uses min/max copy totals", () => {
  const result = compareDecks("Trainer\n3 Nest Ball\n1 Ultra Ball", "Trainer\n2 Nest Ball\n4 Ultra Ball");
  assert.equal(result.intersectionCopies, 3);
  assert.equal(result.unionCopies, 7);
  assert.equal(result.similarity, (3 / 7) * 100);
});

test("normalizes basic energy names and symbol aliases while keeping types distinct", () => {
  const parsed = parseDecklist("Energy\n2 Basic Fire Energy\n3 Fire Energy (SVE) 2\n1 Basic {R} Energy\n4 {F} Energy\n");
  assert.equal(parsed.unique, 2);
  assert.equal(parsed.cards.find(card => card.key === "energy:basic:fire").quantity, 6);
  assert.equal(parsed.cards.find(card => card.key === "energy:basic:fighting").quantity, 4);
});

test("keeps special energy separate from basic energy and aggregates its printings", () => {
  const parsed = parseDecklist("Energy\n2 Double Turbo Energy (BRS) 151\n1 Double Turbo Energy (CRZ) 151\n3 Basic Colorless Energy\n");
  assert.equal(parsed.unique, 2);
  assert.equal(parsed.cards.find(card => card.displayName === "Double Turbo Energy").quantity, 3);
});

test("normalizes real deck exports with unparenthesized set codes and collector numbers", () => {
  const sample = `Energy: 25
1 Shadowy Darkness Energy PBL 83
1 Voltaic Lightning Energy PBL 84
1 Bubbly Water Energy CRI 84
1 Magnetic Metal Energy CRI 85
1 Nitro Fire Energy CRI 86
1 Growing Grass Energy POR 86
1 Rocky Fighting Energy POR 87
1 Telepathic Psychic Energy POR 88
1 Prism Energy ASC 216
1 Team Rocket's Energy ASC 217
1 Ignition Energy WHT 86
1 Boomerang Energy TWM 166
1 Mist Energy TEF 161
1 Spiky Energy JTG 159
1 Grass Energy MEE 1
1 Fire Energy MEE 2
1 Water Energy MEE 3
1 Lightning Energy MEE 4
1 Psychic Energy MEE 5
1 Fighting Energy MEE 6
1 Darkness Energy MEE 7
1 Metal Energy MEE 8
1 Neo Upper Energy TEF 162
1 Enriching Energy SSP 191
1 Legacy Energy TWM 167`;
  const parsed = parseDecklist(sample);
  assert.equal(parsed.total, 25);
  assert.equal(parsed.unique, 25);
  assert.equal(parsed.cards.find(card => card.key === "energy:basic:fire").displayName, "Fire Basic Energy");
  assert.ok(parsed.cards.some(card => card.key === "energy:special:nitro fire energy"));
  assert.ok(parsed.cards.some(card => card.key === "energy:special:shadowy darkness energy"));
});

test("matches special Energy across different printings by card name", () => {
  const result = compareDecks(
    "Energy\n2 Mist Energy TEF 161\n2 Fire Energy MEE 2",
    "Energy\n2 Mist Energy ABC 999\n2 Basic Fire Energy"
  );
  assert.equal(result.shared.length, 2);
  assert.equal(result.onlyA.length, 0);
  assert.equal(result.onlyB.length, 0);
});
