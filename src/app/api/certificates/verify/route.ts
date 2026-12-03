import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { database } from "@/server/db";
import { field, handle, HttpError, json, readBody } from "@/server/http";
import { publicCertificates } from "@/server/schema";

export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handle(async () => {
    const reference = field(await readBody(request), "reference", 64, 8).toUpperCase();
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(reference)) {
      throw new HttpError(400, "Enter a certificate reference using letters, numbers and optional hyphens.");
    }
    const [certificate] = await (await database()).select({
      award: publicCertificates.award, issuedOn: publicCertificates.issuedOn,
      status: publicCertificates.status, demo: publicCertificates.demo,
    }).from(publicCertificates).where(eq(publicCertificates.reference, reference)).limit(1);
    return json({ certificate: certificate ?? null });
  });
}

