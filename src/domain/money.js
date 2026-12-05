// Dinheiro sempre em centavos inteiros. Percentual em pontos-base (7% = 700).

const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 103200 -> "US$ 1.032,00"; negativo -> "-US$ 20,00". */
export function formatUSD(cents) {
  const abs = Math.abs(cents);
  const txt = fmt.format(Math.trunc(abs / 100) + (abs % 100) / 100);
  return `${cents < 0 ? '-' : ''}US$ ${txt}`;
}

/** Texto digitado -> centavos inteiros, ou null se vazio/inválido. */
export function parseMoney(text) {
  if (text == null) return null;
  let s = String(text).replace(/US\$|\s/g, '');
  if (s === '') return null;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [int, dec = ''] = s.split('.');
  const cents = Number(int) * 100 + Number(dec.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return neg ? -cents : cents;
}

/** "7", "7,5", "7%" -> pontos-base (700, 750), ou null se vazio/inválido. */
export function parsePercent(text) {
  if (text == null) return null;
  let s = String(text).replace(/%|\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** cashback = valor × percentual, arredondado ao centavo (meio para cima). */
export function cashbackOf(amountCents, percentBp) {
  return Math.floor((amountCents * percentBp + 5000) / 10000);
}
