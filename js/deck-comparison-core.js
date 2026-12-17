/* Pokémon TCG deck comparison core.
 * Browser global: DeckComparisonCore
 * Node: require("./deck-comparison-core.js")
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DeckComparisonCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SECTION_TYPES = {
    pokemon: "pokemon",
    pokémon: "pokemon",
    trainer: "trainer",
    trainers: "trainer",
    energy: "energy",
    energies: "energy"
  };
  const TRAINER_TYPES = new Set(["item", "supporter", "stadium", "pokemon tool", "pokémon tool", "tool"]);
  const BASIC_ENERGY = new Set(["grass", "fire", "water", "lightning", "psychic", "fighting", "darkness", "metal", "fairy"]);
  const ENERGY_SYMBOLS = { G: "grass", R: "fire", W: "water", L: "lightning", P: "psychic", F: "fighting", D: "darkness", M: "metal" };

  function cleanText(value) {
    return String(value || "").normalize("NFKC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  }

  function normalizeName(value) {
    return cleanText(value)
      .replace(/[‐‑‒–—]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase();
  }

  function parseQuantityLine(line) {
    let text = cleanText(line);
    if (!text) return null;

    // Common exports: "4 Card Name", "4x Card Name", "Card Name x4", "Card Name × 4".
    let match = text.match(/^(\d+)\s*[x×]?\s+(.+)$/i);
    if (match) return { quantity: Number(match[1]), cardText: match[2].trim() };

    match = text.match(/^(.+?)\s+[x×]\s*(\d+)$/i);
    if (match) return { quantity: Number(match[2]), cardText: match[1].trim() };

    // Limitless/Pokemoncard.io sometimes use "Card Name (SET) 123 × 4".
    match = text.match(/^(.+?)\s+[x×]\s*(\d+)$/i);
    if (match) return { quantity: Number(match[2]), cardText: match[1].trim() };

    return { quantity: 1, cardText: text };
  }

  function stripCollectorNumber(text) {
    // Strip a trailing collector number and optional slash-total, e.g. "087/132", "TG01".
    return text
      .replace(/\s+#?\d{1,3}\s*\/\s*\d{1,3}\s*$/i, "")
      .replace(/\s+#?\d{1,3}\s*$/i, "")
      .trim();
  }

  function extractSetCode(text) {
    // Explicit set codes are normally parenthesized in simple lists, e.g. Abra (MEG).
    const match = text.match(/\(([A-Z0-9]{2,6})\)\s*$/i);
    return match ? match[1].toUpperCase() : "";
  }

  function cleanCardName(text) {
    let name = cleanText(text);
    // Deck tools commonly append set and collector number without parentheses:
    // "Fire Energy MEE 2" or "Shadowy Darkness Energy PBL 83".
    name = name.replace(/\s+[A-Z0-9]{2,6}\s+#?\d{1,3}(?:\s*\/\s*\d{1,3})?\s*$/i, "");
    name = stripCollectorNumber(name);
    // Remove common printing annotations, but retain meaningful card suffixes (ex, V, VMAX, etc.).
    name = name
      .replace(/\s*\[(?:holo|reverse holo|reverse|foil|promo|alternate art|alt art)\]\s*$/i, "")
      .replace(/\s+(?:holofoil|reverse holofoil|non holo)\s*$/i, "")
      .trim();
    return name;
  }

  function inferType(name, section, explicitType) {
    const declared = normalizeName(explicitType || "");
    if (declared.includes("pokemon") || declared.includes("pokémon")) return "pokemon";
    if (declared.includes("energy")) return "energy";
    if (declared.includes("trainer") || TRAINER_TYPES.has(declared)) return "trainer";
    if (section === "pokemon" || section === "energy" || section === "trainer") return section;

    const lower = normalizeName(name);
    if (/\bbasic energy\b/.test(lower) || /\bspecial energy\b/.test(lower) || /\benergy\b/.test(lower)) return "energy";
    return "pokemon";
  }

  function basicEnergyType(name) {
    const lower = normalizeName(name).replace(/\s*\([a-z0-9]{2,6}\)\s*$/i, "").trim();
    const match = lower.match(/^(?:basic\s+)?(?:\{([a-z])\}|(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy))\s+energy(?:\s+basic)?$/i);
    if (!match) return null;
    const type = match[2] || ENERGY_SYMBOLS[match[1].toUpperCase()];
    return type && BASIC_ENERGY.has(type) ? type : null;
  }

  function energyKind(name) {
    const lower = normalizeName(name).replace(/\s*\([a-z0-9]{2,6}\)\s*$/i, "");
    if (basicEnergyType(name)) return "basic";
    if (/\bspecial energy\b/.test(lower) || /\b\d+\s+energy\b/.test(lower)) return "special";
    return "unknown";
  }

  function identityFor(cardName, type, section) {
    const name = cleanCardName(cardName);
    const lower = normalizeName(name);
    if (type === "energy") {
      const energyName = name.replace(/\s*\([A-Z0-9]{2,6}\)\s*$/i, "").trim();
      const typeName = basicEnergyType(name);
      if (typeName) {
        return { key: `energy:basic:${typeName}`, displayName: `${typeName[0].toUpperCase()}${typeName.slice(1)} Basic Energy`, type: "energy" };
      }
      const energyLower = normalizeName(energyName);
      return { key: `energy:special:${energyLower}`, displayName: energyName, type: "energy" };
    }

    if (type === "trainer") {
      const trainerName = name.replace(/\s*\([A-Z0-9]{2,6}\)\s*$/i, "").trim();
      return { key: `trainer:${normalizeName(trainerName)}`, displayName: trainerName, type: "trainer" };
    }

    const setCode = extractSetCode(name);
    const nameWithoutSet = name.replace(/\s*\([A-Z0-9]{2,6}\)\s*$/i, "").trim();
    return {
      key: `pokemon:${normalizeName(nameWithoutSet)}:${setCode}`,
      displayName: nameWithoutSet,
      type: "pokemon",
      setCode
    };
  }

  function isSectionHeader(line) {
    const text = cleanText(line).replace(/:$/, "");
    const match = text.match(/^(pok[eé]mon|trainers?|energy|energies)(?:\s*[-:]\s*\d+)?$/i);
    if (!match) return null;
    const label = normalizeName(match[1]);
    return SECTION_TYPES[label] || null;
  }

  function parseDecklist(input) {
    const lines = String(input || "").split(/\r?\n/);
    const cards = new Map();
    const warnings = [];
    let section = null;
    let totalDeclared = null;

    lines.forEach((rawLine, index) => {
      const line = cleanText(rawLine);
      if (!line || /^[-=]+$/.test(line) || /^total\s*:/i.test(line)) return;

      const sectionHeader = isSectionHeader(line);
      if (sectionHeader) { section = sectionHeader; return; }

      // Ignore standard export headers and totals.
      if (/^(name|quantity|card|decklist|main deck|sideboard)$/i.test(line)) return;
      const declaredTotal = line.match(/^(?:total(?:\s+cards?)?|cards?)\s*[:\-]\s*(\d+)/i);
      if (declaredTotal) { totalDeclared = Number(declaredTotal[1]); return; }

      const parsed = parseQuantityLine(line);
      if (!parsed || !parsed.cardText || !Number.isFinite(parsed.quantity) || parsed.quantity <= 0) {
        warnings.push({ line: index + 1, text: rawLine, message: "Could not read quantity/card name." });
        return;
      }
      if (/^(?:pokemon|pokémon|trainer|trainers|energy|energies)\s*[-:]?\s*\d*$/i.test(parsed.cardText)) return;

      let cardText = parsed.cardText;
      let explicitType = "";
      // CSV-ish export support: "Card Name, Pokémon, SET, 123".
      if (cardText.includes("\t")) {
        const columns = cardText.split("\t").map(cleanText);
        cardText = columns[0];
        explicitType = columns.find(c => /^(pokemon|pokémon|trainer|item|supporter|stadium|energy)$/i.test(c)) || "";
        const set = columns.find(c => /^[A-Z0-9]{2,6}$/i.test(c));
        if (set && !/\([A-Z0-9]{2,6}\)$/i.test(cardText)) cardText += ` (${set.toUpperCase()})`;
      }

      const type = inferType(cardText, section, explicitType);
      const identity = identityFor(cardText, type, section);
      const key = identity.key;
      const existing = cards.get(key);
      if (existing) existing.quantity += parsed.quantity;
      else cards.set(key, { ...identity, quantity: parsed.quantity });
    });

    const list = [...cards.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
    return {
      cards: list,
      total: list.reduce((sum, card) => sum + card.quantity, 0),
      unique: list.length,
      totalDeclared,
      warnings
    };
  }

  function compareDecks(deckAInput, deckBInput) {
    const a = typeof deckAInput === "string" ? parseDecklist(deckAInput) : deckAInput;
    const b = typeof deckBInput === "string" ? parseDecklist(deckBInput) : deckBInput;
    const mapA = new Map(a.cards.map(card => [card.key, card]));
    const mapB = new Map(b.cards.map(card => [card.key, card]));
    const keys = new Set([...mapA.keys(), ...mapB.keys()]);
    const shared = [], onlyA = [], onlyB = [];
    let intersectionCopies = 0, unionCopies = 0;

    keys.forEach(key => {
      const ca = mapA.get(key), cb = mapB.get(key);
      const min = Math.min(ca ? ca.quantity : 0, cb ? cb.quantity : 0);
      const max = Math.max(ca ? ca.quantity : 0, cb ? cb.quantity : 0);
      intersectionCopies += min;
      unionCopies += max;
      const card = ca || cb;
      const row = {
        key, name: card.displayName, type: card.type,
        a: ca ? ca.quantity : 0, b: cb ? cb.quantity : 0,
        difference: (cb ? cb.quantity : 0) - (ca ? ca.quantity : 0)
      };
      if (ca && cb) shared.push(row);
      else if (ca) onlyA.push(row);
      else onlyB.push(row);
    });

    const sort = (x, y) => x.name.localeCompare(y.name);
    shared.sort(sort); onlyA.sort(sort); onlyB.sort(sort);
    return {
      a, b, shared, onlyA, onlyB,
      sharedUnique: shared.length,
      intersectionCopies, unionCopies,
      similarity: unionCopies ? (intersectionCopies / unionCopies) * 100 : 0
    };
  }

  return { parseDecklist, compareDecks, normalizeName, identityFor };
});
