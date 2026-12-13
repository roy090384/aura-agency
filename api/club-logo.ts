import { resolveClubLogoForName } from '../lib/clubLogoLookup.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const name = typeof req.query?.name === 'string' ? req.query.name.slice(0, 128) : '';
    if (!name.trim()) {
      res.status(200).json({ logoUrl: null });
      return;
    }

    const logoUrl = await resolveClubLogoForName(name);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(200).json({ logoUrl });
  } catch (err) {
    console.error('Error in Vercel /api/club-logo:', err);
    res.status(200).json({ logoUrl: null });
  }
}
