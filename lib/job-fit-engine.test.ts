import { describe, expect, it } from "vitest";
import {
  computeScore,
  mapRequirementsToEvidence,
  verdictFromScore,
} from "@/lib/job-fit-engine";
import type { NormalizedJobBrief, NormalizedJobRequirement } from "@/lib/job-fit";
import { buildPortfolioEvidenceUnits } from "@/lib/portfolio-evidence";

const allEvidence = buildPortfolioEvidenceUnits();

function requirement(
  canonicalLabel: string,
  importance: NormalizedJobRequirement["importance"],
  category: NormalizedJobRequirement["category"],
): NormalizedJobRequirement {
  return {
    canonicalLabel,
    sourceText: canonicalLabel,
    importance,
    category,
    isExplicit: true,
    notes: "",
  };
}

function brief(overrides: Partial<NormalizedJobBrief>): NormalizedJobBrief {
  return {
    roleSummary: "Analytics role",
    cleanedJobDescription: "",
    coreRequirements: [],
    secondaryRequirements: [],
    tools: [],
    stakeholderSignals: [],
    senioritySignals: [],
    constraints: [],
    unclearItems: [],
    ...overrides,
  };
}

describe("mapRequirementsToEvidence golden fixtures", () => {
  it("classifies a strong-fit JD (Power BI + stakeholder analytics) as direct evidence", () => {
    const normalizedBrief = brief({
      roleSummary: "Analytics Engineer partnering with business stakeholders on Power BI reporting",
      coreRequirements: [
        requirement("Power BI", "Core", "Tool"),
        requirement("SQL", "Core", "Tool"),
        requirement("stakeholder communication", "Core", "Stakeholder"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);

    for (const item of requirementMap) {
      expect(item.evidenceStrength).toBe("Direct evidence");
      expect(item.matchedEvidenceIds.length).toBeGreaterThan(0);
    }

    const scoreBreakdown = computeScore(normalizedBrief, requirementMap);
    expect(scoreBreakdown.overallScore).toBeGreaterThanOrEqual(70);
    expect(verdictFromScore(scoreBreakdown)).not.toBe("Not ideal");
  });

  it("does not classify a JD requiring a completely absent technology as direct evidence", () => {
    const normalizedBrief = brief({
      roleSummary: "Backend engineer role",
      coreRequirements: [
        requirement("Kubernetes container orchestration", "Core", "Tool"),
        requirement("Java backend development", "Core", "Tool"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);

    for (const item of requirementMap) {
      expect(item.evidenceStrength).not.toBe("Direct evidence");
    }

    const scoreBreakdown = computeScore(normalizedBrief, requirementMap);
    expect(scoreBreakdown.overallScore).toBeLessThan(70);
    expect(verdictFromScore(scoreBreakdown)).not.toBe("Strong fit");
  });

  it("does not let common requirements crowd out a niche core requirement (regression guard)", () => {
    // Regression guard for the top-N global crowding bug: mapRequirementsToEvidence must be given
    // the full evidence corpus (not a pre-filtered shortlist) so a niche-but-real requirement like
    // Azure Databricks isn't starved out by more generic requirements sharing common tokens.
    const normalizedBrief = brief({
      roleSummary: "Analytics role requiring broad business and technical collaboration",
      coreRequirements: [
        requirement("business partnership", "Core", "Stakeholder"),
        requirement("data analysis", "Core", "Capability"),
        requirement("reporting", "Core", "Capability"),
        requirement("communication", "Core", "Stakeholder"),
        requirement("Azure Databricks", "Core", "Tool"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);
    const databricksRequirement = requirementMap.find((item) => item.requirement === "Azure Databricks");

    expect(databricksRequirement?.evidenceStrength).not.toBe("No clear evidence");
    expect(databricksRequirement?.matchedEvidenceIds.length).toBeGreaterThan(0);
  });

  it("caps the score when the JD looks senior/lead but seniority evidence is not direct", () => {
    const normalizedBrief = brief({
      roleSummary: "Senior Lead Analytics Manager overseeing a data team",
      senioritySignals: ["Senior", "Lead", "Manager"],
      coreRequirements: [
        requirement("SQL", "Core", "Tool"),
        requirement("team leadership", "Core", "Seniority"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);
    const scoreBreakdown = computeScore(normalizedBrief, requirementMap);

    expect(scoreBreakdown.overallScore).toBeLessThanOrEqual(59);
    expect(scoreBreakdown.scoreRationale).toContain("seniority risk");
  });

  it("matches skills from skillGroups and phrase-level aliases such as PostgreSQL and CI/CD pipelines", () => {
    const normalizedBrief = brief({
      roleSummary: "Analytics Engineer using PostgreSQL, DuckDB, and CI/CD workflows",
      coreRequirements: [
        requirement("PostgreSQL databases", "Core", "Tool"),
        requirement("CI/CD deployment workflows", "Core", "Tool"),
        requirement("Streamlit apps", "Secondary", "Tool"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);
    const postgresItem = requirementMap.find((item) => item.requirement === "PostgreSQL databases");
    const cicdItem = requirementMap.find((item) => item.requirement === "CI/CD deployment workflows");
    const streamlitItem = requirementMap.find((item) => item.requirement === "Streamlit apps");

    expect(postgresItem?.evidenceStrength).not.toBe("No clear evidence");
    expect(cicdItem?.evidenceStrength).toBe("Direct evidence");
    expect(streamlitItem?.evidenceStrength).not.toBe("No clear evidence");
  });

  it("does not trigger false seniority caps for working with senior stakeholders", () => {
    const normalizedBrief = brief({
      roleSummary: "Analytics Engineer partnering with senior stakeholders and building semantic models",
      coreRequirements: [
        requirement("Power BI", "Core", "Tool"),
        requirement("SQL", "Core", "Tool"),
        requirement("Partner with senior stakeholders", "Core", "Stakeholder"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);
    const scoreBreakdown = computeScore(normalizedBrief, requirementMap);

    expect(scoreBreakdown.overallScore).toBeGreaterThanOrEqual(85);
    expect(verdictFromScore(scoreBreakdown)).toBe("Strong fit");
  });

  it("ignores generic JD filler words when evaluating unmentioned platforms", () => {
    const normalizedBrief = brief({
      roleSummary: "Enterprise Solutions Engineer",
      coreRequirements: [
        requirement("Strong experience supporting Salesforce Apex CRM systems", "Core", "Tool"),
      ],
    });

    const requirementMap = mapRequirementsToEvidence(normalizedBrief, allEvidence);
    expect(requirementMap[0]?.evidenceStrength).toBe("No clear evidence");
  });
});
