import { searchFMInsidePlayers } from '../lib/fmInsideSearch.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const result = await searchFMInsidePlayers({
      position: typeof body.position === 'string' ? body.position : 'CM',
      minOvr: Number(body.minOvr) || 55,
      maxOvr: Number(body.maxOvr) || 75,
      minPot: body.minPot ? Number(body.minPot) : undefined,
      minAge: body.minAge ? Number(body.minAge) : undefined,
      maxAge: body.maxAge ? Number(body.maxAge) : undefined,
      nationality: typeof body.nationality === 'string' ? body.nationality : undefined,
      euOnly: Boolean(body.euOnly),
      region: typeof body.region === 'string' ? body.region : 'ALL',
      leagueKeyword: typeof body.leagueKeyword === 'string' ? body.leagueKeyword : undefined,
      limit: body.limit ? Number(body.limit) : 20,
      page: body.page ? Number(body.page) : 1,
      excludeNames: Array.isArray(body.excludeNames)
        ? body.excludeNames.filter((n: unknown) => typeof n === 'string').slice(0, 120)
        : [],
      forceRefresh: Boolean(body.forceRefresh),
    });

    res.status(200).json(result);
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Error in Vercel /api/fminside-search:', msg.slice(0, 220));
    res.status(500).json({ error: 'Failed to search FMInside for matching players.' });
  }
}
