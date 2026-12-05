// Strictly text-only ATS CV renderer: never import or render image components anywhere in this module.
import { Document, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { CvPayload } from "../routes/cv.js";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    lineHeight: 1.4,
    color: "#111827",
    paddingTop: 30,
    paddingBottom: 30,
    paddingHorizontal: 38,
  },
  header: {
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#1F2937",
  },
  name: {
    fontFamily: "Helvetica-Bold",
    fontSize: 18,
    lineHeight: 1.2,
    color: "#0F172A",
    marginBottom: 2,
  },
  headline: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    color: "#1D4ED8",
    marginBottom: 4,
  },
  contactLine: {
    fontSize: 8.5,
    color: "#374151",
    marginBottom: 2,
  },
  linksLine: {
    fontSize: 8.5,
    color: "#374151",
  },
  link: {
    color: "#1D4ED8",
    textDecoration: "none",
  },
  section: {
    marginTop: 10,
  },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10,
    letterSpacing: 0.6,
    color: "#0F172A",
    borderBottomWidth: 0.75,
    borderBottomColor: "#D1D5DB",
    paddingBottom: 2,
    marginBottom: 5,
  },
  paragraph: {
    fontSize: 9.5,
    color: "#1F2937",
  },
  skillRow: {
    fontSize: 9.2,
    color: "#1F2937",
    marginBottom: 3,
  },
  boldLabel: {
    fontFamily: "Helvetica-Bold",
    color: "#0F172A",
  },
  item: {
    marginBottom: 7,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 1,
  },
  itemTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.8,
    color: "#0F172A",
    flexShrink: 1,
  },
  itemPeriod: {
    fontSize: 8.5,
    color: "#4B5563",
    flexShrink: 0,
  },
  itemMeta: {
    fontSize: 8.5,
    color: "#4B5563",
    marginBottom: 2,
  },
  itemBody: {
    fontSize: 9.2,
    color: "#1F2937",
  },
  itemTags: {
    fontSize: 8.5,
    color: "#374151",
    marginTop: 2,
  },
  certLine: {
    fontSize: 9.2,
    color: "#1F2937",
    marginBottom: 3,
  },
});

function formatPeriod(startDate: string, endDate: string | null): string {
  return `${startDate} - ${endDate?.trim() || "Sekarang"}`;
}

function ExperienceList({ items }: { items: CvPayload["workExperiences"] }) {
  return (
    <>
      {items.map((exp) => (
        <View key={exp.id} style={styles.item} wrap={false}>
          <View style={styles.itemHeader}>
            <Text style={styles.itemTitle}>
              {exp.role} — {exp.organization}
              {exp.location ? ` (${exp.location})` : ""}
            </Text>
            <Text style={styles.itemPeriod}>{formatPeriod(exp.startDate, exp.endDate)}</Text>
          </View>
          <Text style={styles.itemBody}>{exp.description}</Text>
          {exp.tags.length > 0 ? (
            <Text style={styles.itemTags}>Fokus: {exp.tags.join(", ")}</Text>
          ) : null}
        </View>
      ))}
    </>
  );
}

/** Single-column A4 ATS-friendly CV PDF document with zero embedded images. */
export function AtsCvDocument({ data }: { data: CvPayload }) {
  const {
    profile,
    socials,
    hardSkills,
    softSkills,
    workExperiences,
    academicExperiences,
    nonAcademicExperiences,
    projects,
    certificates,
  } = data;

  const contactParts = [
    profile?.location,
    profile?.campus,
    profile?.email,
    profile?.phone,
    profile?.websiteUrl,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  const profileEmailLower = profile?.email?.trim().toLowerCase();
  const visibleSocials = socials.filter((social) => {
    if (!profileEmailLower) return true;
    return social.url.trim().toLowerCase() !== `mailto:${profileEmailLower}`;
  });

  return (
    <Document
      title={profile?.fullName ? `CV - ${profile.fullName}` : "Curriculum Vitae"}
      author={profile?.fullName ?? "Muhamad Ariel Septiadi"}
      subject="Curriculum Vitae (ATS Friendly)"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{profile?.fullName || "Curriculum Vitae"}</Text>
          {profile?.headline ? <Text style={styles.headline}>{profile.headline}</Text> : null}
          {contactParts.length > 0 ? (
            <Text style={styles.contactLine}>{contactParts.join("  |  ")}</Text>
          ) : null}
          {visibleSocials.length > 0 ? (
            <Text style={styles.linksLine}>
              {visibleSocials.map((social, idx) => (
                <Text key={social.id}>
                  {idx > 0 ? "  |  " : ""}
                  {social.platform}:{" "}
                  <Link src={social.url} style={styles.link}>
                    {social.url.replace(/^mailto:/i, "")}
                  </Link>
                </Text>
              ))}
            </Text>
          ) : null}
        </View>

        {profile?.introText ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>RINGKASAN PROFESIONAL</Text>
            <Text style={styles.paragraph}>{profile.introText}</Text>
          </View>
        ) : null}

        {hardSkills.length > 0 || softSkills.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>KEAHLIAN</Text>
            {hardSkills.length > 0 ? (
              <Text style={styles.skillRow}>
                <Text style={styles.boldLabel}>Hard Skills: </Text>
                {hardSkills.map((skill) => skill.name).join(", ")}
              </Text>
            ) : null}
            {softSkills.length > 0 ? (
              <Text style={styles.skillRow}>
                <Text style={styles.boldLabel}>Soft Skills: </Text>
                {softSkills.map((skill) => skill.name).join(", ")}
              </Text>
            ) : null}
          </View>
        ) : null}

        {workExperiences.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PENGALAMAN KERJA</Text>
            <ExperienceList items={workExperiences} />
          </View>
        ) : null}

        {academicExperiences.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PENDIDIKAN &amp; AKADEMIK</Text>
            <ExperienceList items={academicExperiences} />
          </View>
        ) : null}

        {projects.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PROJECT PILIHAN</Text>
            {projects.map((proj) => {
              const links = [proj.liveUrl, proj.repoUrl].filter((u): u is string => Boolean(u));
              return (
                <View key={proj.id} style={styles.item} wrap={false}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemTitle}>
                      {proj.title} — {proj.category}
                    </Text>
                    <Text style={styles.itemPeriod}>{proj.year}</Text>
                  </View>
                  <Text style={styles.itemBody}>{proj.summary}</Text>
                  {proj.stack.length > 0 ? (
                    <Text style={styles.itemTags}>Tech Stack: {proj.stack.join(", ")}</Text>
                  ) : null}
                  {links.length > 0 ? (
                    <Text style={styles.itemMeta}>Tautan: {links.join("  |  ")}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {nonAcademicExperiences.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>PENGALAMAN ORGANISASI</Text>
            <ExperienceList items={nonAcademicExperiences} />
          </View>
        ) : null}

        {certificates.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>SERTIFIKAT</Text>
            {certificates.map((cert) => (
              <Text key={cert.id} style={styles.certLine}>
                {cert.title} — {cert.issuer} ({cert.issueDate})
                {cert.credentialId ? ` • ${cert.credentialId}` : ""}
              </Text>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}

/** Renders the curated ATS CV document into an in-memory PDF Buffer. */
export async function renderAtsCvPdf(data: CvPayload): Promise<Buffer> {
  return renderToBuffer(<AtsCvDocument data={data} />);
}
