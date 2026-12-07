import { ERROR_STATUS, type ErrorCode } from "@/contracts/common";

// Membuat respons error API dalam format bersama yang ditetapkan kontrak.
export function apiError(
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
): Response {
  return Response.json(
    { error: { code, message, ...(fields ? { fields } : {}) } },
    { status: ERROR_STATUS[code] },
  );
}
