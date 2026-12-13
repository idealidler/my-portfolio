import {
  aiKnowledgeSupplements,
  education,
  experience,
  featuredProjects,
  heroStats,
  highlights,
  profileNarratives,
  selectedAnalysisProjects,
  skillGroups,
} from "@/data/portfolio";
import type { PortfolioEvidenceUnit } from "@/lib/job-fit";

const capabilityMap: Record<string, string[]> = {
  Holman: [
    "analytics engineering",
    "business intelligence",
    "semantic modeling",
    "reporting automation",
    "stakeholder communication",
    "agile delivery",
    "operational analytics",
    "data transformation",
    "executive reporting",
  ],
  Collabera: ["business intelligence", "sql optimization", "power bi", "kpi reporting"],
  CompassRed: ["etl", "machine learning", "data visualization", "python pipelines"],
};

function extractMetric(text: string) {
  const match = text.match(
    /(\d[\d,.]*[KMB]?(?:\+|%)(?:\s?(?:hours|hrs|users|employees|sec|seconds|accuracy|models|domains|reports|sources|KPIs|records|filings|regions))?|\d[\d,.]*\s?(?:hours|hrs|users|employees|sec|seconds|accuracy)|\d\.\d+\/\d\.\d+\s?GPA)/i,
  );
  return match?.[1];
}

function normalizeTags(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function buildPortfolioEvidenceUnits() {
  const units: PortfolioEvidenceUnit[] = [];

  for (const item of experience) {
    units.push({
      id: `exp-${slugify(item.company)}-summary`,
      claim: item.summary,
      sourceArea: `${item.role} at ${item.company}`,
      capabilities: normalizeTags(capabilityMap[item.company] ?? ["analytics", "stakeholder communication"]),
      tools: normalizeTags(item.tools),
      evidenceStrength: "strong",
    });

    for (const [index, impact] of item.impact.entries()) {
      const metric = extractMetric(impact);
      units.push({
        id: `exp-${slugify(item.company)}-impact-${index + 1}`,
        claim: impact,
        sourceArea: `${item.role} at ${item.company}`,
        capabilities: normalizeTags([...(capabilityMap[item.company] ?? []), item.role, item.company]),
        tools: normalizeTags(item.tools),
        metric,
        evidenceStrength: metric ? "strong" : "supporting",
      });
    }
  }

  for (const project of [...featuredProjects, ...selectedAnalysisProjects]) {
    units.push({
      id: `project-${project.slug}-summary`,
      claim: project.summary,
      sourceArea: `${project.title} project`,
      capabilities: normalizeTags([project.role, project.industry, "product thinking", ...project.stack]),
      tools: normalizeTags(project.stack),
      evidenceStrength: project.featured ? "strong" : "supporting",
    });

    for (const [index, highlight] of project.highlights.entries()) {
      const metric = extractMetric(highlight);
      units.push({
        id: `project-${project.slug}-highlight-${index + 1}`,
        claim: highlight,
        sourceArea: `${project.title} project`,
        capabilities: normalizeTags([project.role, project.industry, "project execution", ...project.stack]),
        tools: normalizeTags(project.stack),
        metric,
        evidenceStrength: project.featured ? "strong" : "supporting",
      });
    }
  }

  for (const group of skillGroups) {
    units.push({
      id: `skills-${slugify(group.label)}`,
      claim: `${group.label} toolkit includes ${group.items.join(", ")}.`,
      sourceArea: `Skills: ${group.label}`,
      capabilities: normalizeTags([group.label.toLowerCase(), ...group.items.map((item) => item.toLowerCase())]),
      tools: normalizeTags(group.items),
      evidenceStrength: "strong",
    });
  }

  for (const stat of heroStats) {
    units.push({
      id: `stat-${slugify(stat.label)}`,
      claim: `${stat.label} (${stat.value}): ${stat.detail}`,
      sourceArea: "Headline Portfolio Impact",
      capabilities: normalizeTags(["business impact", "executive KPIs", "reporting automation"]),
      tools: ["Power BI", "DAX"],
      metric: extractMetric(`${stat.value} ${stat.detail}`),
      evidenceStrength: "strong",
    });
  }

  for (const highlight of highlights) {
    units.push({
      id: `highlight-${slugify(highlight.title)}`,
      claim: `${highlight.title}: ${highlight.detail}`,
      sourceArea: "Core Positioning",
      capabilities: normalizeTags([highlight.title.toLowerCase(), "stakeholder communication", "business partnership"]),
      tools: [],
      evidenceStrength: "supporting",
    });
  }

  for (const supplement of aiKnowledgeSupplements) {
    const metric = extractMetric(supplement.detail);
    units.push({
      id: `supplement-${supplement.id}`,
      claim: supplement.detail,
      sourceArea: supplement.sourceArea,
      capabilities: normalizeTags(supplement.capabilities),
      tools: normalizeTags(supplement.tools),
      metric,
      evidenceStrength: metric ? "strong" : "supporting",
    });
  }

  for (const narrative of Object.values(profileNarratives)) {
    const isAuth = narrative.title.toLowerCase().includes("authorization");
    units.push({
      id: `narrative-${slugify(narrative.title)}`,
      claim: narrative.body,
      sourceArea: narrative.title,
      capabilities: normalizeTags([
        narrative.title.toLowerCase(),
        ...(isAuth ? ["work authorization", "visa", "h-1b", "relocation", "us authorized"] : ["communication", "working style"]),
      ]),
      tools: [],
      evidenceStrength: isAuth ? "strong" : "supporting",
    });
  }

  for (const item of education) {
    units.push({
      id: `education-${slugify(item.school)}`,
      claim: `${item.degree} from ${item.school} (${item.period}, ${item.location})`,
      sourceArea: "Education",
      capabilities: ["education", item.degree.toLowerCase()],
      tools: [],
      evidenceStrength: "supporting",
    });
  }

  return units;
}
