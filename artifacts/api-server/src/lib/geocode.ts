const KAKAO_KEY =
  process.env.KAKAO_REST_API_KEY ??
  process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY ??
  "";

export async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  if (!address.trim()) return null;

  if (KAKAO_KEY) {
    try {
      const url = `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(address)}&size=1`;
      const resp = await fetch(url, {
        headers: { Authorization: `KakaoAK ${KAKAO_KEY}` },
      });
      if (resp.ok) {
        const data = await resp.json() as { documents: Array<{ x: string; y: string }> };
        if (data.documents?.[0]) {
          return {
            lat: parseFloat(data.documents[0].y),
            lng: parseFloat(data.documents[0].x),
          };
        }
      }
    } catch {
      /* fall through to Nominatim */
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&countrycodes=kr`;
    const resp = await fetch(url, {
      headers: { "User-Agent": "SuSeonJip/1.0", "Accept-Language": "ko" },
    });
    if (resp.ok) {
      const data = await resp.json() as Array<{ lat: string; lon: string }>;
      if (data[0]) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch { /* ignore */ }

  return null;
}
