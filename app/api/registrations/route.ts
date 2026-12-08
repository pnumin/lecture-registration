import { schoolNumberPattern } from "@/lib/config";
import { connectDatabase } from "@/lib/database";
import { databaseDecision, registrationFields, registrationInput, registrationStatus } from "@/lib/registration-contract";
import type { RegistrationCode, RegistrationField } from "@/lib/registration-contract";

function respond(status: number, code: RegistrationCode, fields?: readonly RegistrationField[]) {
  return Response.json({ code, ...(fields ? { fields } : {}) }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return respond(400, "invalid_input");
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof TypeError)) throw error;
    return respond(400, "invalid_input");
  }

  const input = registrationInput.safeParse(payload);
  if (!input.success) {
    const fields = registrationFields.filter((field) =>
      input.error.issues.some((issue) => issue.path[0] === field));
    return respond(400, "invalid_input", fields);
  }

  const pattern = schoolNumberPattern();
  if (pattern.kind === "invalid") return respond(503, "unavailable");
  if (pattern.kind === "configured" && !pattern.pattern.test(input.data.studentNumber)) {
    return respond(400, "invalid_input", ["studentNumber"]);
  }

  const db = connectDatabase();
  if (!db) return respond(503, "unavailable");
  const { data, error } = await db.client.rpc("register_lecture", {
    p_lecture_id: db.lectureId,
    p_student_number: input.data.studentNumber,
    p_student_name: input.data.studentName,
  });
  const decision = databaseDecision.safeParse(data);
  if (error || !decision.success) return respond(503, "unavailable");

  return respond(registrationStatus[decision.data], decision.data);
}
