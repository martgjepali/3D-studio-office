// Vercel derives these approximate coordinates from the visitor's IP.
export function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const latitude = request.headers.get("x-vercel-ip-latitude");
  const longitude = request.headers.get("x-vercel-ip-longitude");
  if (!latitude || !longitude)
    return new Response(null, { status: 204, headers });
  const city = request.headers.get("x-vercel-ip-city") ?? "";
  return Response.json(
    {
      latitude: Number(latitude),
      longitude: Number(longitude),
      city: new URLSearchParams("city=" + city).get("city"),
    },
    { headers },
  );
}
