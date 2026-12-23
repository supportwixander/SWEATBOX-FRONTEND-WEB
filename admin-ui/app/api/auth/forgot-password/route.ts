import { forwardPublicJson, readJsonBody } from "@/lib/api/backend";

export async function POST(req: Request) {
  return forwardPublicJson("/api/v1/auth/forgot-password", await readJsonBody(req));
}
