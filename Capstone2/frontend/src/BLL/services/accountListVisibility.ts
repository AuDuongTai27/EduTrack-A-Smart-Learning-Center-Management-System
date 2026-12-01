export function matchesAccountVisibility(status: string | undefined, filter: string): boolean {
  return filter === 'All' || status?.toLowerCase() === filter.toLowerCase();
}
