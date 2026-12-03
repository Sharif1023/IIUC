import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { campusToday } from "@/content/public-archives";
import { isOpenVacancy } from "@/content/recruitment";
import { database } from "./db";
import { synchronizePublicationSchedule } from "./cms-schedule";
import { emailField, field, HttpError } from "./http";
import { content, recruitmentApplications } from "./schema";

export async function submitRecruitmentApplication(body: Record<string, unknown>) {
  await synchronizePublicationSchedule();
  const vacancySlug = field(body, "vacancySlug", 120);
  const applicantName = field(body, "name", 100);
  const email = emailField(body);
  const statement = field(body, "statement", 4000, 20);
  const campusDay = campusToday();

  await (await database()).transaction(async tx => {
    const [vacancy] = await tx.select({
      kind: content.kind,
      meta: content.meta,
    }).from(content)
      .where(and(eq(content.slug, vacancySlug), eq(content.published, true)))
      .for("share");

    if (!vacancy || !isOpenVacancy(vacancy, campusDay)) {
      throw new HttpError(404, "This vacancy is unavailable or no longer accepting applications.");
    }

    // Keep the first submission and return the same response for a retry.
    await tx.insert(recruitmentApplications).values({
      id: randomUUID(), vacancySlug, applicantName, email, statement,
    }).onConflictDoNothing({
      target: [recruitmentApplications.vacancySlug, recruitmentApplications.email],
    });
  });
}
