function parseCents(value) {
  const normalized = String(value ?? '').trim().replace(/[$,\s]/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 10000000) return null;
  return cents;
}

function equalSplit(amountCents, memberCount) {
  if (!Number.isInteger(amountCents) || amountCents < 1 || memberCount < 1) return null;
  const base = Math.floor(amountCents / memberCount);
  const remainder = amountCents % memberCount;
  return Array.from({ length: memberCount }, (_, index) => base + (index < remainder ? 1 : 0));
}

function percentSplit(amountCents, percentages) {
  if (!Number.isInteger(amountCents) || amountCents < 1) return null;
  if (!percentages.length) return null;
  if (percentages.some(value => !Number.isInteger(value) || value < 0)) return null;
  if (percentages.reduce((sum, value) => sum + value, 0) !== 100) return null;

  const shares = percentages.map(percent => Math.floor((amountCents * percent) / 100));
  let remainder = amountCents - shares.reduce((sum, value) => sum + value, 0);
  const remainders = percentages
    .map((percent, index) => ({
      index,
      remainder: (amountCents * percent) % 100,
    }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const item of remainders) {
    if (remainder === 0) break;
    shares[item.index] += 1;
    remainder -= 1;
  }
  return shares;
}

function suggestPayments(balances) {
  const owe = balances
    .filter(balance => balance.net_cents < 0)
    .map(balance => ({ ...balance, left: -balance.net_cents }));
  const due = balances
    .filter(balance => balance.net_cents > 0)
    .map(balance => ({ ...balance, left: balance.net_cents }));
  const payments = [];
  let oweIndex = 0;
  let dueIndex = 0;

  while (oweIndex < owe.length && dueIndex < due.length) {
    const cents = Math.min(owe[oweIndex].left, due[dueIndex].left);
    payments.push({
      from: owe[oweIndex].member_id,
      to: due[dueIndex].member_id,
      cents,
    });
    owe[oweIndex].left -= cents;
    due[dueIndex].left -= cents;
    if (owe[oweIndex].left === 0) oweIndex += 1;
    if (due[dueIndex].left === 0) dueIndex += 1;
  }
  return payments;
}

function formatCents(cents) {
  const safe = Number(cents) || 0;
  return `$${(safe / 100).toFixed(2)}`;
}

module.exports = { parseCents, equalSplit, percentSplit, suggestPayments, formatCents };
