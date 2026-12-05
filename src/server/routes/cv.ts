import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AppDatabase } from "../db/client.js";
import {
  certificates,
  experiences,
  profile,
  projects,
  skills,
  socialLinks,
} from "../db/schema.js";
import { serializeExperience, serializeProject } from "./public.js";

const CV_FILENAME = "CV-Muhamad-Ariel-Septiadi.pdf";

export interface CvPayload {
  profile: typeof profile.$inferSelect | null;
  socials: Array<typeof socialLinks.$inferSelect>;
  hardSkills: Array<typeof skills.$inferSelect>;
  softSkills: Array<typeof skills.$inferSelect>;
  workExperiences: Array<ReturnType<typeof serializeExperience>>;
  academicExperiences: Array<ReturnType<typeof serializeExperience>>;
  nonAcademicExperiences: Array<ReturnType<typeof serializeExperience>>;
  projects: Array<ReturnType<typeof serializeProject>>;
  certificates: Array<typeof certificates.$inferSelect>;
}

/** Assembles curated CV data (only showInCv=true rows and active social links, ordered by sortOrder, id). */
export function assembleCvData(db: AppDatabase): CvPayload {
  const profileRow = db.select().from(profile).limit(1).get() ?? null;
  const socials = db
    .select()
    .from(socialLinks)
    .where(eq(socialLinks.isActive, true))
    .orderBy(asc(socialLinks.sortOrder), asc(socialLinks.id))
    .all();

  const curatedSkills = db
    .select()
    .from(skills)
    .where(eq(skills.showInCv, true))
    .orderBy(asc(skills.sortOrder), asc(skills.id))
    .all();

  const curatedExperiences = db
    .select()
    .from(experiences)
    .where(eq(experiences.showInCv, true))
    .orderBy(asc(experiences.sortOrder), asc(experiences.id))
    .all()
    .map(serializeExperience);

  const curatedProjects = db
    .select()
    .from(projects)
    .where(eq(projects.showInCv, true))
    .orderBy(asc(projects.sortOrder), asc(projects.id))
    .all()
    .map(serializeProject);

  const curatedCertificates = db
    .select()
    .from(certificates)
    .where(eq(certificates.showInCv, true))
    .orderBy(asc(certificates.sortOrder), asc(certificates.id))
    .all();

  return {
    profile: profileRow,
    socials,
    hardSkills: curatedSkills.filter((s) => s.type === "hard"),
    softSkills: curatedSkills.filter((s) => s.type === "soft"),
    workExperiences: curatedExperiences.filter((e) => e.category === "work"),
    academicExperiences: curatedExperiences.filter((e) => e.category === "academic"),
    nonAcademicExperiences: curatedExperiences.filter((e) => e.category === "nonacademic"),
    projects: curatedProjects,
    certificates: curatedCertificates,
  };
}

/** Creates /cv/data and /cv/pdf routes mounted under /api. */
export function createCvRoutes(db: AppDatabase) {
  const app = new Hono();

  app.get("/cv/data", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(assembleCvData(db));
  });

  app.get("/cv/pdf", async (c) => {
    const data = assembleCvData(db);
    const { renderAtsCvPdf } = await import("../pdf/AtsCvDocument.js");
    const pdfBuffer = await renderAtsCvPdf(data);
    const bytes = new Uint8Array(pdfBuffer);
    const disposition = c.req.query("preview") === "1" ? "inline" : "attachment";

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${CV_FILENAME}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  return app;
}
