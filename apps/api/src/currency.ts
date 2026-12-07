/**
 * Static reference exchange rates relative to 1 USD.
 * In production, replace or refresh periodically via an FX API (e.g. OpenExchangeRates).
 */
export const RATES_PER_USD: Record<string, number> = {
  USD: 1,
  INR: 84.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 153.0,
  AUD: 1.53,
  CAD: 1.4,
  SGD: 1.34,
};

export const SUPPORTED_CURRENCIES = Object.keys(RATES_PER_USD);

/**
 * Converts an amount from `fromCurrency` to `toCurrency` using USD as pivot.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): number {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return Math.round(amount * 100) / 100;

  const fromRate = RATES_PER_USD[from];
  const toRate = RATES_PER_USD[to];
  if (!fromRate || !toRate) {
    return Math.round(amount * 100) / 100;
  }

  const usdAmount = amount / fromRate;
  const converted = usdAmount * toRate;
  return Math.round(converted * 100) / 100;
}
