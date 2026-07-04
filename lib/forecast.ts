// Spend forecasting. A dependency-free ordinary-least-squares linear regression
// projects future monthly spend from recent history.
//
// This is the deterministic baseline. The productionised path — seasonality,
// per-category models, confidence intervals — is a small TensorFlow/Keras model
// trained offline and served behind the same function signature. See
// ARCHITECTURE.md ("TensorFlow").

/** Fit y = a + b·x by least squares and project `periods` steps ahead. */
export function linearForecast(history: number[], periods = 6): number[] {
  const n = history.length;
  if (n === 0) return Array(periods).fill(0);
  if (n === 1) return Array(periods).fill(Math.max(0, history[0]));

  const xs = history.map((_, i) => i);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = history.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (history[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;

  const out: number[] = [];
  for (let k = 1; k <= periods; k++) {
    out.push(Math.max(0, intercept + slope * (n - 1 + k)));
  }
  return out;
}

/** Label the forecast with YYYY-MM month keys starting from `from`. */
export function forecastWithMonths(
  history: number[],
  from: Date,
  periods = 6,
): { month: string; projected: number }[] {
  const values = linearForecast(history, periods);
  return values.map((projected, i) => {
    const d = new Date(from.getFullYear(), from.getMonth() + i + 1, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { month, projected: Math.round(projected * 100) / 100 };
  });
}
