// Vercel Serverless Function: proxy seguro para o ranking do Dino Roguelike.
// Configure SUPABASE_URL e SUPABASE_ANON_KEY nas Environment Variables do Vercel.
export default async function handler(req, res) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl) || !supabaseKey) {
    return res.status(500).json({ error: 'Variáveis SUPABASE_URL e SUPABASE_ANON_KEY não configuradas no Vercel.' });
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json'
  };

  try {
    if (req.method === 'GET') {
      const url = `${supabaseUrl}/rest/v1/dino_leaderboard?select=player_id,username,best_score&order=best_score.desc&limit=100`;
      const upstream = await fetch(url, { headers });
      const body = await upstream.text();
      return res.status(upstream.status).send(body);
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const playerId = String(body.player_id || '');
      const username = String(body.username || '').trim().replace(/\s+/g, ' ');
      const score = Number(body.score);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(playerId) || username.length < 2 || username.length > 16 || !Number.isSafeInteger(score) || score < 0 || score > 10000000) {
        return res.status(400).json({ error: 'Dados de pontuação inválidos.' });
      }
      const upstream = await fetch(`${supabaseUrl}/rest/v1/rpc/submit_dino_score`, {
        method: 'POST', headers,
        body: JSON.stringify({ p_player_id: playerId, p_username: username, p_score: score })
      });
      const text = await upstream.text();
      return res.status(upstream.status).send(text || (upstream.ok ? 'null' : ''));
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('Dino leaderboard API:', error);
    return res.status(500).json({ error: 'Falha ao consultar o Supabase.' });
  }
}
