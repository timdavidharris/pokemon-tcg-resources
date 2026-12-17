(function () {
  "use strict";
  const core = window.DeckComparisonCore;
  const deckAInput = document.getElementById("deckA");
  const deckBInput = document.getElementById("deckB");
  const results = document.getElementById("comparisonResults");
  const status = document.getElementById("statusMessage");
  const compareButton = document.getElementById("compareButton");
  const clearButton = document.getElementById("clearButton");
  if (!core || !deckAInput || !deckBInput || !results) return;

  let latest = null;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function sectionTotals(rows) {
    return rows.reduce((totals, row) => ({
      a: totals.a + row.a,
      b: totals.b + row.b,
      difference: totals.difference + row.difference
    }), { a: 0, b: 0, difference: 0 });
  }

  function cardRows(rows, sortMode) {
    const totals = sectionTotals(rows);
    let bodyRows;
    if (sortMode === "type" && rows.length) {
      const typeLabels = { pokemon: "Pokémon", trainer: "Trainer", energy: "Energy" };
      const typeOrder = ["pokemon", "trainer", "energy"];
      bodyRows = typeOrder.filter(type => rows.some(row => row.type === type)).map(type => {
        const cards = rows.filter(row => row.type === type);
        return `<tr class="comparison-type-heading"><th scope="row">${typeLabels[type]}</th><td></td><td></td><td></td></tr>` +
          cards.map(row => `<tr>
            <td>${escapeHtml(row.name)}</td><td>${row.a}</td><td>${row.b}</td>
            <td>${row.difference > 0 ? "+" : ""}${row.difference}</td>
          </tr>`).join("");
      }).join("");
    } else {
      bodyRows = rows.length ? rows.map(row => `<tr>
        <td>${escapeHtml(row.name)}</td><td>${row.a}</td><td>${row.b}</td>
        <td>${row.difference > 0 ? "+" : ""}${row.difference}</td>
      </tr>`).join("") : '<tr><td colspan="4" class="empty-state">No cards in this group.</td></tr>';
    }
    return `<div class="comparison-table-wrap"><table class="comparison-table">
      <thead><tr><th>Card</th><th>Deck A</th><th>Deck B</th><th>Difference</th></tr></thead>
      <tbody>${bodyRows}
  function cardRows(rows) {
    const totals = sectionTotals(rows);
    return `<div class="comparison-table-wrap"><table class="comparison-table">
      <thead><tr><th>Card</th><th>Deck A</th><th>Deck B</th><th>Difference</th></tr></thead>
      <tbody>${rows.length ? rows.map(row => `<tr>
        <td>${escapeHtml(row.name)}</td><td>${row.a}</td><td>${row.b}</td>
        <td>${row.difference > 0 ? "+" : ""}${row.difference}</td>
      </tr>`).join("") : '<tr><td colspan="4" class="empty-state">No cards in this group.</td></tr>'}
      <tr class="comparison-total-row">
        <th scope="row">TOTAL</th><td>${totals.a}</td><td>${totals.b}</td>
        <td>${totals.difference > 0 ? "+" : ""}${totals.difference}</td>
      </tr></tbody></table></div>`;
  }

  function render() {
    const data = latest;
    if (!data) return;

    // Re-rendering replaces the controls, so remember focus and the caret.
    // Restoring them keeps search typing continuous across filtered renders.
    const focusedControl = results.contains(document.activeElement) ? document.activeElement : null;
    const focusedControlId = focusedControl?.id;
    const selectionStart = typeof focusedControl?.selectionStart === "number"
      ? focusedControl.selectionStart
      : null;
    const selectionEnd = typeof focusedControl?.selectionEnd === "number"
      ? focusedControl.selectionEnd
      : null;

    const filter = document.getElementById("cardFilter")?.value.trim().toLowerCase() || "";
    const sortMode = document.getElementById("sortMode")?.value || "name";
    const typeOrder = { pokemon: 0, trainer: 1, energy: 2 };
    const sortRows = rows => rows.sort((a, b) => {
      if (sortMode === "type") {
        const typeDifference = (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99);
        if (typeDifference) return typeDifference;
      }
      return a.name.localeCompare(b.name);
    });
    const filterRows = rows => sortRows(rows.filter(row => row.name.toLowerCase().includes(filter)));
    const shared = filterRows(data.shared), onlyA = filterRows(data.onlyA), onlyB = filterRows(data.onlyB);
    results.innerHTML = `
      <div class="comparison-summary">
        <div><strong>${data.a.total}</strong><span>Deck A cards</span><small>${data.a.unique} unique</small></div>
        <div><strong>${data.b.total}</strong><span>Deck B cards</span><small>${data.b.unique} unique</small></div>
        <div><strong>${data.sharedUnique}</strong><span>Shared cards</span><small>${data.intersectionCopies} shared copies</small></div>
        <div><strong>${data.similarity.toFixed(1)}%</strong><span>Weighted similarity</span><small>${data.intersectionCopies} / ${data.unionCopies} copies</small></div>
      </div>
      <div class="result-controls">
        <label>FILTER CARDS <input id="cardFilter" type="search" placeholder="Search card names..." value="${escapeHtml(filter)}"></label>
        <label>SORT <select id="sortMode">
          <option value="name" ${sortMode === "name" ? "selected" : ""}>Alphabetical</option>
          <option value="type" ${sortMode === "type" ? "selected" : ""}>Type (Pokémon, Trainers, Energy)</option>
        </select></label>
        <button id="copyResults" type="button" class="secondary-button">COPY TEXT</button>
      </div>
      <section class="result-group"><h2>SHARED (${shared.length})</h2>${cardRows(shared, sortMode)}</section>
      <section class="result-group"><h2>ONLY IN DECK A (${onlyA.length})</h2>${cardRows(onlyA, sortMode)}</section>
      <section class="result-group"><h2>ONLY IN DECK B (${onlyB.length})</h2>${cardRows(onlyB, sortMode)}</section>
      ${data.a.warnings.length || data.b.warnings.length ? `<div class="parse-warnings"><h2>LINES TO CHECK</h2>
        ${[...data.a.warnings.map(w => ({...w, deck:"A"})), ...data.b.warnings.map(w => ({...w, deck:"B"}))]
          .map(w => `<p>Deck ${w.deck}, line ${w.line}: ${escapeHtml(w.text)} — ${escapeHtml(w.message)}</p>`).join("")}
      </div>` : ""}
    `;

    if (focusedControlId) {
      const replacement = document.getElementById(focusedControlId);
      replacement?.focus();
      if (selectionStart !== null && selectionEnd !== null && replacement?.setSelectionRange) {
        replacement.setSelectionRange(selectionStart, selectionEnd);
      }
    }
  }

  function plainText() {
    if (!latest) return "";
    const lines = [
      `Deck A: ${latest.a.total} cards / ${latest.a.unique} unique`,
      `Deck B: ${latest.b.total} cards / ${latest.b.unique} unique`,
      `Shared unique cards: ${latest.sharedUnique}`,
      `Weighted similarity: ${latest.similarity.toFixed(1)}% (${latest.intersectionCopies}/${latest.unionCopies})`,
      "", "SHARED"
    ];
    latest.shared.forEach(row => lines.push(`${row.name}: A ${row.a}, B ${row.b}`));
    const sharedTotals = sectionTotals(latest.shared);
    lines.push(`TOTAL: A ${sharedTotals.a}, B ${sharedTotals.b}, Difference ${sharedTotals.difference}`);
    lines.push("", "ONLY IN DECK A");
    latest.onlyA.forEach(row => lines.push(`${row.name}: ${row.a}`));
    const onlyATotals = sectionTotals(latest.onlyA);
    lines.push(`TOTAL: A ${onlyATotals.a}, B ${onlyATotals.b}, Difference ${onlyATotals.difference}`);
    lines.push("", "ONLY IN DECK B");
    latest.onlyB.forEach(row => lines.push(`${row.name}: ${row.b}`));
    const onlyBTotals = sectionTotals(latest.onlyB);
    lines.push(`TOTAL: A ${onlyBTotals.a}, B ${onlyBTotals.b}, Difference ${onlyBTotals.difference}`);
    return lines.join("\n");
  }

  async function copyResults() {
    try {
      await navigator.clipboard.writeText(plainText());
      status.textContent = "Results copied.";
    } catch (_) {
      status.textContent = "Clipboard access unavailable in this browser.";
    }
  }

  // Delegate control events from the stable results container. Its children
  // are replaced by render(), but these listeners remain registered once.
  results.addEventListener("input", event => {
    if (event.target.matches("#cardFilter")) render();
  });

  results.addEventListener("change", event => {
    if (event.target.matches("#sortMode")) render();
  });

  results.addEventListener("click", event => {
    if (event.target.closest("#copyResults")) copyResults();
  });

  compareButton.addEventListener("click", () => {
    if (!deckAInput.value.trim() || !deckBInput.value.trim()) {
      status.textContent = "Paste both decklists to compare them.";
      return;
    }
    latest = core.compareDecks(deckAInput.value, deckBInput.value);
    results.hidden = false;
    render();
    status.textContent = "Comparison complete.";
  });

  clearButton.addEventListener("click", () => {
    deckAInput.value = "";
    deckBInput.value = "";
    latest = null;
    results.hidden = true;
    results.innerHTML = "";
    status.textContent = "";
  });
})();
