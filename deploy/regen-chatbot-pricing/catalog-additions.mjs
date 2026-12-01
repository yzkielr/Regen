// Catalogue display rules only. All amounts come from this execution's Sheet.
export function applyCatalogAdditions(data) {
  if (!data?.available || !Array.isArray(data.prices)) return data;
  // Explicit loops also run correctly in n8n's sandboxed expression evaluator.
  const prices = [];
  for (const row of data.prices) {
    const name = String(row.product || '').trim();
    const strength = String(row.strength || '').trim();
    if (/^cagrilintide$/i.test(name) && /^3\s*mg$/i.test(strength)) {
      const selected = {};
      for (const key of ['Cartridge Set', 'Pen Complete Package']) {
        if (row.packages[key]) selected[key] = Object.assign({}, row.packages[key]);
      }
      prices.push({ ...row, strength: '3 mg', packages: selected });
      continue;
    }
    if (/^retatrutide\s*\+\s*cagri(?:t)?lintide$/i.test(name)
        && /^10\s*mg\s*\+\s*1[.,]5\s*mg$/i.test(strength)) {
      // The source currently spells the second product "Cagritlintide".
      // Expose the requested combination without changing the original Sheet.
      const selected = {};
      for (const key of ['Cartridge Set', 'Pen Complete Package']) {
        if (row.packages[key]) selected[key] = Object.assign({}, row.packages[key]);
      }
      prices.push({ ...row, product: 'Retatrutide + Cagrilintide', strength: '10 mg + 1,5 mg', packages: selected });
      continue;
    }
    if (/^nad\s*\+$/i.test(name) && /^1000\s*mg$/i.test(strength)) {
      const cartridge = row.packages?.['Cartridge Set'];
      const nasal = {};
      for (const code of ['IDR', 'EUR', 'GBP', 'AUD', 'SGD', 'USD', 'MYR']) {
        const value = cartridge && cartridge[code];
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) nasal[code] = value;
      }
      if (Object.keys(nasal).length) {
        prices.push({ ...row, packages: { ...row.packages, 'Nasal Spray': nasal } });
        continue;
      }
    }
    prices.push(row);
  }
  return { ...data, prices };
}

export function fullPricelist(data, currency = 'IDR') {
  if (!data?.available || !Array.isArray(data.prices) || !data.prices.length)
    return 'Maaf kak, pricelist terbaru belum bisa dibaca. Perlu konfirmasi admin untuk memastikan harganya.';
  const products = [];
  for (const row of data.prices) {
    const combination = /^Retatrutide \+ Cagrilintide$/i.test(row.product)
      && /^10\s*mg\s*\+\s*1[.,]5\s*mg$/i.test(row.strength);
    const cagri3 = /^Cagrilintide$/i.test(row.product) && /^3\s*mg$/i.test(row.strength);
    const packages = combination || cagri3
      ? ['Cartridge Set', 'Pen Complete Package']
      : ['Basic Package', 'Cartridge Set', 'Pen Complete Package'];
    if (/^NAD\+$/i.test(row.product) && /^1000\s*mg$/i.test(row.strength)
        && row.packages['Nasal Spray']
        && typeof row.packages['Nasal Spray'][currency] === 'number') packages.push('Nasal Spray');
    const lines = [];
    for (const name of packages) {
      const item = row.packages[name] || {}, amount = item[currency];
      const value = typeof amount === 'number' && Number.isFinite(amount)
        ? (currency === 'IDR' ? 'Rp' + amount.toLocaleString('id-ID') : currency + ' ' + amount.toLocaleString('en-US')) : '';
      lines.push('\u2022 ' + name + (value ? ': ' + value : ''));
    }
    products.push('*' + row.product + ' ' + row.strength + '*\n' + lines.join('\n'));
  }
  return '*Pricelist Regen \u2014 ' + currency + '*\nHarga terbaru sesuai Sheet.\n\n' + products.join('\n\n');
}
