// Supabase puts a free project to sleep after about a week with no requests, and then photo checks,
// likes and the shared menus stop working. Vercel calls this once a day (see "crons" in vercel.json);
// it reads one row so the project counts as in use. It changes nothing.
module.exports = async (req, res) => {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_KEY || '';
  if (!url || !key) return res.status(200).json({ ok: false, why: 'no supabase settings' });
  try {
    const r = await fetch(`${url}/rest/v1/products?select=barcode&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    res.status(200).json({ ok: r.ok, status: r.status });
  } catch (e) {
    res.status(200).json({ ok: false, why: String(e && e.message).slice(0, 120) });
  }
};
