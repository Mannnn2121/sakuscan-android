export type WebSearchProvider = 'google' | 'indomaret' | 'alfamart';

export function buildPriceSearchUrl(provider: WebSearchProvider, rawQuery: string): string {
  const q = rawQuery.trim();
  const encoded = encodeURIComponent(q);
  switch (provider) {
    case 'indomaret':
      return `https://www.klikindomaret.com/search/?key=${encoded}`;
    case 'alfamart':
      return `https://alfagift.id/find/${encoded}`;
    case 'google':
    default:
      return `https://www.google.com/search?q=${encodeURIComponent(`harga ${q}`)}`;
  }
}
