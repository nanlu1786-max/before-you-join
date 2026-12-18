// Exercise contract: order codes are opaque, and each shop is its own namespace.
const key = row => JSON.stringify([row.shop, row.id]);
const code = s => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/.test(s);
const trusted = row =>
  row.origin === 'text' && code(row.id) && !/^[0-9]+[Ee]-?[0-9]+$/.test(row.id);

function index(rows) {
  const groups = new Map();
  for (const row of rows) {
    const id = key(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return groups;
}

// Each decision points to one of four independently replayable search receipts.
// This function does not edit either input or write a shipment file.
export function plan(yesterday, today) {
  const all = [...yesterday, ...today];
  const hold = all.some(row => !code(row?.shop));
  const quarantine = new Set(all.filter(row => row?.shop && !trusted(row)).map(row => row.shop));
  const clean = row => !hold && !quarantine.has(row.shop);
  const old = index(yesterday.filter(clean)), fresh = index(today.filter(clean));
  return today.map(row => {
    const decide = (status, card, proposed = row?.note) => ({status, proposed, card});
    if (hold) return decide('HOLD_SCOPE', 'scope');
    if (quarantine.has(row.shop)) return decide('HOLD_ORIGIN', 'lost');
    const possible = old.get(key(row)) ?? [];
    if (possible.length > 1 || fresh.get(key(row)).length > 1)
      return decide('HOLD_REPEAT', 'repeats');
    if (row.note !== '') return decide('KEEP', 'transfer');
    if (!possible.length) return decide('NO_SOURCE', 'transfer');
    const note = possible[0].note;
    if (typeof note !== 'string' || note.trim() === '') return decide('HOLD_NOTE', 'transfer');
    return decide('COPY', 'transfer', note);
  });
}
