/**
 * 다날 SMS 문자인증 서비스 연동
 *
 * 환경변수:
 *   DANAL_CPID          - 다날 CP 아이디 (필수)
 *   DANAL_CP_PWD        - 다날 CP 비밀번호 (필수)
 *   DANAL_SENDER_NUMBER - 발신번호 (선택; 미설정 시 다날 기본번호 사용)
 *   DANAL_SMS_URL       - API 엔드포인트 (기본: https://sms.goni.me/)
 */

const DANAL_CPID   = process.env.DANAL_CPID   ?? "";
const DANAL_CP_PWD = process.env.DANAL_CP_PWD ?? "";
const DANAL_SENDER = process.env.DANAL_SENDER_NUMBER ?? "";
const DANAL_SMS_URL = process.env.DANAL_SMS_URL ?? "https://sms.goni.me/";

export function isDanalConfigured(): boolean {
  /* 포트원(PortOne) 연동 방식으로 교체 예정 — 직접 SMS API 비활성화 */
  return false;
}

/**
 * 다날 SMS API를 통해 인증번호를 발송합니다.
 * @param phone  수신 번호 (01XXXXXXXXX 형식)
 * @param code   6자리 OTP 코드
 */
export async function sendOtpViaDanal(phone: string, code: string): Promise<void> {
  if (!isDanalConfigured()) {
    throw new Error("다날 SMS 설정(DANAL_CPID, DANAL_CP_PWD)이 완료되지 않았습니다.");
  }

  const message = `[수선집] 인증번호 [${code}]를 입력해주세요. (3분 이내 입력)`;

  const params: Record<string, string> = {
    cpid:   DANAL_CPID,
    cppwd:  DANAL_CP_PWD,
    phnno:  phone,
    msg:    message,
    type:   "SMS",
  };
  if (DANAL_SENDER) {
    params.sender = DANAL_SENDER;
  }

  const body = new URLSearchParams(params).toString();

  let responseText = "";
  let status = 0;
  try {
    const res = await fetch(DANAL_SMS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" },
      body,
    });
    status = res.status;
    responseText = await res.text();
  } catch (networkErr) {
    console.error("[Danal SMS] 네트워크 오류:", networkErr);
    throw new Error("SMS 발송 중 네트워크 오류가 발생했습니다.");
  }

  console.log(`[Danal SMS] phone=${phone} status=${status} response=${responseText}`);

  /* 실패 판단: HTTP 오류 또는 응답 본문에 에러 코드 포함 */
  const upper = responseText.toUpperCase();
  if (!String(status).startsWith("2") || upper.includes("ERROR") || upper.includes("FAIL") || upper.includes("9999")) {
    throw new Error(`SMS 발송 실패 (HTTP ${status}): ${responseText}`);
  }
}
