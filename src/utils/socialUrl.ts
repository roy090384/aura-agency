export function normalizeSocialUrl(raw?: string): { href: string; display: string } | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const cleanHost = parsed.hostname.replace(/^www\./i, '');
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '');
    return {
      href: parsed.toString(),
      display: `${cleanHost}${cleanPath}`,
    };
  } catch {
    return null;
  }
}
