import { searchMaleIsraeliProspects } from '../lib/maleScoutingSearch.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const result = await searchMaleIsraeliProspects({
      birthYearFrom: Number(body.birthYearFrom) || 2006,
      birthYearTo: Number(body.birthYearTo) || 2009,
      tier: typeof body.tier === 'string' ? (body.tier as any) : 'ALL',
      position: typeof body.position === 'string' ? (body.position as any) : 'ALL',
      regionOrClubs: typeof body.regionOrClubs === 'string' ? body.regionOrClubs : undefined,
      timeframe: typeof body.timeframe === 'string' ? (body.timeframe as any) : '6m',
      forceRefresh: Boolean(body.forceRefresh),
    });

    res.status(200).json(result);
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Error in Vercel /api/male-scouting-search:', msg.slice(0, 220));
    res.status(500).json({ error: 'Failed to search Israeli male scouting sources.' });
  }
}
