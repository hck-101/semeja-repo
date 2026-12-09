/** Cek server hidup: GET /api/health */
export const GET = () => Response.json({ data: { status: "ok" } });
