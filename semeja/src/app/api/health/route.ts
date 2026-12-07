/** Cek cepat bahwa deploy Vercel hidup, tanpa menyentuh Supabase: GET /api/health */
export const GET = () => Response.json({ data: { status: "ok" } });
