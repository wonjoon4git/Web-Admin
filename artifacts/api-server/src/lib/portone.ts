const PORTONE_API_URL = "https://api.iamport.kr";
const PORTONE_API_KEY = process.env.PORTONE_API_KEY ?? "";
const PORTONE_API_SECRET = process.env.PORTONE_API_SECRET ?? "";

export const PORTONE_IMP_KEY = process.env.PORTONE_IMP_KEY ?? "";

export interface CertificationData {
  imp_uid: string;
  merchant_uid: string;
  pg_provider: string;
  name: string;
  phone: string;
  birthday: string;
  gender: string | null;
  carrier: string;
  certified: boolean;
  certified_at: number;
  unique_key: string;
  unique_in_site: string;
}

export function isPortOneConfigured(): boolean {
  return !!(PORTONE_API_KEY && PORTONE_API_SECRET && PORTONE_IMP_KEY);
}

async function getAccessToken(): Promise<string> {
  if (!PORTONE_API_KEY || !PORTONE_API_SECRET) {
    throw new Error("PortOne API 키가 설정되지 않았습니다.");
  }

  const res = await fetch(`${PORTONE_API_URL}/users/getToken`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imp_key: PORTONE_API_KEY,
      imp_secret: PORTONE_API_SECRET,
    }),
  });

  if (!res.ok) {
    throw new Error(`PortOne 토큰 발급 실패 (${res.status})`);
  }

  const data = await res.json() as { code: number; message: string; response: { access_token: string } };
  if (data.code !== 0) {
    throw new Error(`PortOne 오류: ${data.message}`);
  }

  return data.response.access_token;
}

export async function verifyCertification(impUid: string): Promise<CertificationData> {
  const token = await getAccessToken();

  const res = await fetch(`${PORTONE_API_URL}/certifications/${encodeURIComponent(impUid)}`, {
    headers: { Authorization: token },
  });

  if (!res.ok) {
    throw new Error(`PortOne 인증 조회 실패 (${res.status})`);
  }

  const data = await res.json() as { code: number; message: string; response: CertificationData };
  if (data.code !== 0) {
    throw new Error(`PortOne 오류: ${data.message}`);
  }

  const cert = data.response;
  if (!cert.certified) {
    throw new Error("본인인증이 완료되지 않았습니다.");
  }

  return cert;
}
