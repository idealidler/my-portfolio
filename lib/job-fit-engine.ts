import type {
  EvidenceStrength,
  JobFitVerdict,
  MatchScoreBreakdown,
  NormalizedJobBrief,
  NormalizedJobRequirement,
  PortfolioEvidenceUnit,
  RequirementEvidenceClassification,
  RequirementMapItem,
} from "@/lib/job-fit";

const stopWords = new Set([
  "a",
  "ability",
  "about",
  "across",
  "all",
  "also",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "build",
  "business",
  "can",
  "creating",
  "data",
  "deliver",
  "delivery",
  "demonstrated",
  "ensure",
  "experience",
  "for",
  "from",
  "has",
  "have",
  "in",
  "including",
  "insights",
  "into",
  "is",
  "knowledge",
  "must",
  "of",
  "on",
  "or",
  "our",
  "preferred",
  "proven",
  "related",
  "required",
  "role",
  "skills",
  "solutions",
  "strong",
  "support",
  "supporting",
  "systems",
  "team",
  "that",
  "the",
  "their",
  "this",
  "to",
  "using",
  "will",
  "with",
  "work",
  "working",
  "years",
  "you",
  "your",
]);

const skillAliases: Record<string, string[]> = {
  "business intelligence": ["bi", "power bi", "tableau", "dashboard", "dashboards", "reporting", "kpi"],
  "power bi": ["powerbi", "pbi", "dax", "dax studio", "tabular editor", "pbir", "tmdl", "rls", "directquery"],
  "semantic modeling": ["semantic model", "semantic models", "semantic layer", "kimball", "star schema", "dimensional modeling", "dax"],
  "data modeling": ["semantic modeling", "kimball", "star schema", "dimensional modeling", "dbt", "obt"],
  "data transformation": ["etl", "elt", "dbt", "databricks", "medallion", "silver", "gold", "pipeline", "pipelines"],
  "analytics engineering": ["analytics engineer", "analytics engineering", "dbt", "semantic modeling", "medallion", "kimball"],
  "stakeholder communication": ["stakeholder", "stakeholders", "business partner", "executive", "cross-functional", "consultative"],
  stakeholder: ["stakeholders", "stakeholder communication", "cross-functional", "executive", "consultative"],
  stakeholders: ["stakeholder", "stakeholder communication", "cross-functional", "executive", "consultative"],
  python: ["pandas", "scikit-learn", "xgboost", "pyspark", "fastapi", "automation", "etl"],
  sql: ["sql server", "databricks sql", "snowflake", "redshift", "postgresql", "duckdb", "window functions", "execution plans"],
  dbt: ["models", "macros", "incremental", "medallion", "gold layer", "transformation"],
  "azure databricks": ["databricks", "lakehouse", "medallion", "gold layer", "pyspark", "clustering"],
  databricks: ["azure databricks", "lakehouse", "medallion", "pyspark"],
  snowflake: ["aws s3", "data warehouse", "cloud warehouse", "redshift", "databricks"],
  aws: ["aws s3", "aws redshift", "redshift", "s3"],
  "aws redshift": ["redshift", "sql", "snowflake", "data warehouse"],
  "microsoft fabric": ["fabric", "power bi", "directquery", "semantic model"],
  "ci/cd": ["git", "pbir", "tmdl", "deployment", "pipelines"],
  git: ["ci/cd", "pbir", "tmdl", "version control"],
  postgresql: ["postgres", "sql", "duckdb", "relational database"],
  duckdb: ["sql", "dbt", "analytics database", "postgresql"],
  fastapi: ["python", "rest api", "backend"],
  llm: ["openai", "openai api", "ai", "rag", "text-to-sql", "chatbot"],
  react: ["next.js", "typescript", "tailwind css", "frontend"],
  typescript: ["next.js", "react", "vs code extension api"],
  "next.js": ["nextjs", "react", "typescript", "tailwind css"],
  streamlit: ["python", "dashboard", "data apps"],
  tableau: ["dashboard", "data visualization", "power bi"],
  kpi: ["kpis", "kpi design", "benchmarking", "executive reporting", "metrics"],
  "row-level security": ["rls", "power bi", "governance", "security"],
  pyspark: ["apache spark", "spark", "databricks", "python"],
};

const directMatchThreshold = 10;
const adjacentMatchThreshold = 3;

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#./-]+/g, " ");
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function expandAliasesForValues(values: string[]) {
  const matches: string[] = [];

  for (const value of values) {
    const normalized = normalizeText(value).trim();
    if (!normalized) {
      continue;
    }

    if (skillAliases[normalized]) {
      matches.push(...skillAliases[normalized]);
    }

    for (const [aliasKey, aliasList] of Object.entries(skillAliases)) {
      if (aliasKey === normalized) {
        continue;
      }
      const pattern = new RegExp(`(?:^|\\s)${escapeRegex(aliasKey)}(?:\\s|$)`);
      if (pattern.test(normalized)) {
        matches.push(...aliasList);
      }
    }
  }

  return unique(matches);
}

function tokenize(value: string) {
  return normalizeText(value)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !stopWords.has(token));
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function requirementId(requirement: NormalizedJobRequirement, index: number) {
  const label = normalizeText(requirement.canonicalLabel).trim().replace(/\s+/g, "-");
  return `req-${index + 1}-${label || "requirement"}`;
}

function requirementTerms(requirement: NormalizedJobRequirement) {
  const base = [requirement.canonicalLabel, requirement.sourceText];
  const expanded = [...base, ...expandAliasesForValues(base)];

  return unique(expanded.flatMap(tokenize));
}

function evidenceTerms(evidence: PortfolioEvidenceUnit) {
  return unique(
    [
      evidence.claim,
      evidence.sourceArea,
      ...evidence.capabilities,
      ...evidence.tools,
      evidence.metric ?? "",
    ].flatMap(tokenize),
  );
}

function phraseMatches(needle: string, haystack: string) {
  const normalizedNeedle = normalizeText(needle).trim();
  const normalizedHaystack = normalizeText(haystack);

  if (!normalizedNeedle) {
    return false;
  }

  return normalizedHaystack.includes(normalizedNeedle);
}

// Field weights make an exact tool/skill match outrank incidental word overlap in prose claims.
const evidenceFieldWeights = {
  tools: 3,
  capabilities: 2.5,
  sourceArea: 2,
  claim: 1,
} as const;

const evidenceFieldTokenCache = new Map<string, Record<keyof typeof evidenceFieldWeights, Set<string>>>();

function evidenceFieldTokens(evidence: PortfolioEvidenceUnit) {
  const cached = evidenceFieldTokenCache.get(evidence.id);
  if (cached) {
    return cached;
  }

  const fields = {
    tools: new Set(evidence.tools.flatMap(tokenize)),
    capabilities: new Set(evidence.capabilities.flatMap(tokenize)),
    sourceArea: new Set(tokenize(evidence.sourceArea)),
    claim: new Set(tokenize(evidence.claim)),
  };
  evidenceFieldTokenCache.set(evidence.id, fields);
  return fields;
}

function scoreEvidenceForRequirement(
  requirement: NormalizedJobRequirement,
  evidence: PortfolioEvidenceUnit,
) {
  const terms = requirementTerms(requirement);
  const evidenceText = [
    evidence.claim,
    evidence.sourceArea,
    ...evidence.capabilities,
    ...evidence.tools,
  ].join(" ");
  const fieldTokens = evidenceFieldTokens(evidence);
  let score = 0;

  for (const term of terms) {
    // Credit each term once, at the weight of the strongest field it appears in.
    let bestFieldWeight = 0;
    for (const field of Object.keys(evidenceFieldWeights) as (keyof typeof evidenceFieldWeights)[]) {
      if (fieldTokens[field].has(term) && evidenceFieldWeights[field] > bestFieldWeight) {
        bestFieldWeight = evidenceFieldWeights[field];
      }
    }
    score += bestFieldWeight;
  }

  const aliases = expandAliasesForValues([requirement.canonicalLabel, requirement.sourceText]);
  if (phraseMatches(requirement.canonicalLabel, evidenceText)) {
    score += 8;
  }

  for (const alias of aliases) {
    if (phraseMatches(alias, evidenceText)) {
      score += 5;
    }
  }

  if (score > 0 && evidence.evidenceStrength === "strong") {
    score += 1;
  }

  return score;
}

function classifyEvidenceScore(score: number): RequirementEvidenceClassification {
  if (score >= directMatchThreshold) {
    return "direct";
  }

  if (score >= adjacentMatchThreshold) {
    return "adjacent";
  }

  return "missing";
}

function toEvidenceStrength(classification: RequirementEvidenceClassification): EvidenceStrength {
  if (classification === "direct") {
    return "Direct evidence";
  }

  if (classification === "adjacent") {
    return "Adjacent evidence";
  }

  return "No clear evidence";
}

function formatEvidenceSummary(matches: PortfolioEvidenceUnit[]) {
  if (!matches.length) {
    return "No explicit portfolio evidence was retrieved for this requirement.";
  }

  return matches
    .slice(0, 2)
    .map((evidence) => `${evidence.id}: ${evidence.claim}`)
    .join(" ");
}

function recruiterNoteForClassification(classification: RequirementEvidenceClassification) {
  if (classification === "direct") {
    return "Directly supported by retrieved portfolio evidence.";
  }

  if (classification === "adjacent") {
    return "Supported by transferable or related evidence; validate exact depth in screening.";
  }

  return "No clear retrieved evidence; treat this as a screening risk or gap.";
}

export function retrieveRelevantEvidence(
  normalizedBrief: NormalizedJobBrief,
  allEvidence: PortfolioEvidenceUnit[],
  limit = 10,
) {
  const requirements = [
    ...normalizedBrief.coreRequirements,
    ...normalizedBrief.secondaryRequirements,
  ];
  const queryText = [
    normalizedBrief.roleSummary,
    ...requirements.map((requirement) => requirement.canonicalLabel),
    ...normalizedBrief.tools,
    ...normalizedBrief.stakeholderSignals,
    ...normalizedBrief.senioritySignals,
  ].join(" ");
  const queryTokens = new Set(tokenize(queryText));

  const rankedEvidence = allEvidence
    .map((evidence) => {
      const terms = evidenceTerms(evidence);
      const tokenOverlap = terms.filter((term) => queryTokens.has(term)).length;
      const requirementScore = requirements.reduce(
        (total, requirement) => total + scoreEvidenceForRequirement(requirement, evidence),
        0,
      );
      const toolBoost = normalizedBrief.tools.some((tool) =>
        evidence.tools.some((evidenceTool) => phraseMatches(tool, evidenceTool)),
      )
        ? 8
        : 0;
      const strengthBoost = evidence.evidenceStrength === "strong" ? 3 : 0;

      return {
        evidence,
        score: tokenOverlap + requirementScore + toolBoost + strengthBoost,
      };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);

  if (rankedEvidence.length) {
    return rankedEvidence.slice(0, limit).map((item) => item.evidence);
  }

  return allEvidence
    .filter((evidence) => evidence.evidenceStrength === "strong")
    .slice(0, Math.min(3, limit));
}

export function mapRequirementsToEvidence(
  normalizedBrief: NormalizedJobBrief,
  evidenceUnits: PortfolioEvidenceUnit[],
) {
  const requirements = [
    ...normalizedBrief.coreRequirements,
    ...normalizedBrief.secondaryRequirements,
  ];

  return requirements.map<RequirementMapItem>((requirement, index) => {
    const scoredEvidence = evidenceUnits
      .map((evidence) => ({
        evidence,
        score: scoreEvidenceForRequirement(requirement, evidence),
      }))
      .filter((item) => item.score >= adjacentMatchThreshold)
      .sort((left, right) => right.score - left.score);
    const topEvidence = scoredEvidence.slice(0, 3).map((item) => item.evidence);
    const bestClassification = classifyEvidenceScore(scoredEvidence[0]?.score ?? 0);

    return {
      requirementId: requirementId(requirement, index),
      requirement: requirement.canonicalLabel,
      category: requirement.category,
      importance: requirement.importance,
      evidenceStrength: toEvidenceStrength(bestClassification),
      matchedEvidenceIds: topEvidence.map((evidence) => evidence.id),
      matchedEvidence: formatEvidenceSummary(topEvidence),
      recruiterNote: recruiterNoteForClassification(bestClassification),
    };
  });
}

function classificationValue(item: RequirementMapItem) {
  if (item.evidenceStrength === "Direct evidence") {
    return 1;
  }

  if (item.evidenceStrength === "Adjacent evidence") {
    return 0.55;
  }

  return 0;
}

function requirementWeight(item: RequirementMapItem) {
  const importanceWeight = item.importance === "Core" ? 2 : 1;
  const categoryWeight: Record<RequirementMapItem["category"], number> = {
    Capability: 1.2,
    Tool: 1.15,
    Stakeholder: 1,
    Domain: 0.85,
    Seniority: 1.25,
    Constraint: 0.7,
  };

  return importanceWeight * categoryWeight[item.category];
}

function weightedScore(items: RequirementMapItem[]) {
  if (!items.length) {
    return null;
  }

  const weightedTotal = items.reduce(
    (total, item) => total + classificationValue(item) * requirementWeight(item),
    0,
  );
  const maxTotal = items.reduce((total, item) => total + requirementWeight(item), 0);

  return maxTotal ? Math.round((weightedTotal / maxTotal) * 100) : 0;
}

function inferSeniorityRisk(normalizedBrief: NormalizedJobBrief, requirementMap: RequirementMapItem[]) {
  const seniorityItems = requirementMap.filter((item) => item.category === "Seniority");
  const seniorityText = [
    normalizedBrief.roleSummary,
    ...normalizedBrief.senioritySignals,
    ...seniorityItems.map((item) => item.requirement),
  ]
    .join(" ")
    .toLowerCase();
  const roleLooksSenior =
    /\b(senior|sr\.?|lead|staff|principal|manager|director|head\s+of|(?:data|solutions|enterprise|cloud|analytics)\s+architect)\b(?!\s+(?:stakeholders?|executives?|leaders?|partners?)\b)/.test(
      seniorityText,
    );
  const hasDirectSeniorityEvidence = seniorityItems.some(
    (item) => item.evidenceStrength === "Direct evidence",
  );

  return roleLooksSenior && !hasDirectSeniorityEvidence;
}

export function computeScore(
  normalizedBrief: NormalizedJobBrief,
  requirementMap: RequirementMapItem[],
): MatchScoreBreakdown {
  const allRequirementsScore = weightedScore(requirementMap) ?? 0;
  const toolCapabilityScore = weightedScore(
    requirementMap.filter((item) => item.category === "Tool" || item.category === "Capability"),
  );
  const experienceScore = weightedScore(
    requirementMap.filter(
      (item) =>
        item.category === "Capability" ||
        item.category === "Stakeholder" ||
        item.category === "Seniority",
    ),
  );
  const domainScore = weightedScore(requirementMap.filter((item) => item.category === "Domain"));
  const seniorityScore = weightedScore(requirementMap.filter((item) => item.category === "Seniority"));

  const skillsMatch = toolCapabilityScore ?? allRequirementsScore;
  const experienceRelevance = experienceScore ?? allRequirementsScore;
  const domainAlignment = domainScore ?? experienceRelevance;
  const seniorityRisk = inferSeniorityRisk(normalizedBrief, requirementMap);
  const seniorityFit = seniorityScore ?? (seniorityRisk ? Math.min(experienceRelevance, 55) : experienceRelevance);

  // Dynamically weight only dimensions that have actual JD signal so absent categories don't skew rawOverall.
  const weightedComponents: Array<{ score: number; weight: number }> = [
    { score: skillsMatch, weight: 0.35 },
    { score: experienceRelevance, weight: 0.3 },
  ];
  if (domainScore !== null) {
    weightedComponents.push({ score: domainScore, weight: 0.15 });
  }
  if (seniorityScore !== null || seniorityRisk) {
    weightedComponents.push({ score: seniorityFit, weight: 0.2 });
  }
  const totalWeight = weightedComponents.reduce((sum, entry) => sum + entry.weight, 0);
  const rawOverall = totalWeight
    ? Math.round(
        weightedComponents.reduce((sum, entry) => sum + entry.score * entry.weight, 0) / totalWeight,
      )
    : allRequirementsScore;

  const missingCoreCount = requirementMap.filter(
    (item) => item.importance === "Core" && item.evidenceStrength === "No clear evidence",
  ).length;
  let overallScore = rawOverall;
  const caps: string[] = [];

  if (missingCoreCount >= 1) {
    overallScore = Math.min(overallScore, 84);
    caps.push("capped below Strong fit because at least one core requirement lacks clear evidence");
  }

  if (missingCoreCount >= 2) {
    overallScore = Math.min(overallScore, 69);
    caps.push("capped below Moderate fit because multiple core requirements lack clear evidence");
  }

  if (seniorityRisk) {
    overallScore = Math.min(overallScore, 59);
    caps.push("capped for seniority risk because the JD appears senior/lead but direct seniority evidence is limited");
  }

  const directCoreCount = requirementMap.filter(
    (item) => item.importance === "Core" && item.evidenceStrength === "Direct evidence",
  ).length;
  const coreCount = requirementMap.filter((item) => item.importance === "Core").length;
  const scoreRationale = [
    `Programmatic score based on **${directCoreCount}/${coreCount}** core requirements with direct evidence.`,
    caps.length ? `*Rules applied:* ${caps.join("; ")}.` : "_No hard score caps were triggered._",
  ].join(" ");

  return {
    overallScore,
    skillsMatch,
    experienceRelevance,
    domainAlignment,
    seniorityFit,
    scoreRationale,
  };
}

export function verdictFromScore(scoreBreakdown: MatchScoreBreakdown): JobFitVerdict {
  if (scoreBreakdown.overallScore >= 85) {
    return "Strong fit";
  }

  if (scoreBreakdown.overallScore >= 70) {
    return "Moderate fit";
  }

  if (scoreBreakdown.overallScore >= 50) {
    return "Stretch";
  }

  return "Not ideal";
}
