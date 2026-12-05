import { formatUSD } from '../domain/money.js';

/** Campo de dinheiro por centavos: digita só números, o formato "US$ 1.032,00" se ajusta. */
export function setMoney(input, cents) {
  input.value = cents == null ? '' : formatUSD(cents);
}

export function bindMoney(input, onChange) {
  input.setAttribute('inputmode', 'numeric');
  input.setAttribute('autocomplete', 'off');
  input.addEventListener('input', (e) => {
    const digits = input.value.replace(/\D/g, '').slice(0, 11);
    let cents = digits === '' ? null : Number(digits);
    if (cents === 0 && String(e.inputType || '').startsWith('delete')) cents = null; // permite apagar tudo
    setMoney(input, cents);
    onChange(cents);
  });
}
