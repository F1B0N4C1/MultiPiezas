export function getMarginBadgeClass(percent: number): string {
  if (percent >= 25) {
    return 'bg-primary/15 text-primary border border-primary/25';
  }
  if (percent >= 10) {
    return 'bg-amber/15 text-amber border border-amber/25';
  }
  return 'bg-destructive/15 text-red-400 border border-destructive/30';
}

export function formatPercent(percent: number): string {
  const normalized = Object.is(percent, -0) ? 0 : percent;
  return `${normalized.toFixed(1).replace('.', ',')}%`;
}
