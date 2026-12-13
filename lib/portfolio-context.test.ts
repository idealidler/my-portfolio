import { describe, expect, it } from "vitest";
import { buildPortfolioContext } from "@/lib/portfolio-context";
import { buildPortfolioEvidenceUnits } from "@/lib/portfolio-evidence";

describe("buildPortfolioContext & buildPortfolioEvidenceUnits", () => {
  it("includes education details and degree metadata", () => {
    const context = buildPortfolioContext();

    expect(context).toContain("Education:");
    expect(context).toContain("Drexel University");
    expect(context).toContain("March 2023");
    expect(context).toContain("Savitribai Phule Pune University");
    expect(context).toContain("April 2020");
    expect(context).toContain("3.95/4.00");
  });

  it("includes contact details and /resume.pdf link", () => {
    const context = buildPortfolioContext();

    expect(context).toContain("akshayjain128@gmail.com");
    expect(context).toContain("/resume.pdf");
  });

  it("includes skills, Holman impact metrics, OrderIQ Chatbot, and H-1B authorization", () => {
    const context = buildPortfolioContext();

    expect(context).toContain("Power BI");
    expect(context).toContain("dbt");
    expect(context).toContain("Azure Databricks");
    expect(context).toContain("PostgreSQL");
    expect(context).toContain("1,000+ employees");
    expect(context).toContain("250+ hours");
    expect(context).toContain("OrderIQ Chatbot");
    expect(context).toContain("sqlglot");
    expect(context).toContain("H-1B Wage Map");
    expect(context).toContain("CompassRed");
    expect(context).toContain("authorized to work in the U.S. on an H-1B visa");
    expect(context).toContain("internal consultant");
  });

  it("indexes skillGroups, work authorization, and headline metrics into evidence units without matching years as metrics", () => {
    const units = buildPortfolioEvidenceUnits();
    const ids = new Set(units.map((unit) => unit.id));

    expect(ids.has("skills-data-modeling-platforms")).toBe(true);
    expect(ids.has("narrative-work-authorization-relocation")).toBe(true);
    expect(ids.has("stat-client-engagement-lift")).toBe(true);
    expect(ids.has("supplement-resume-collabera-churn-and-sources")).toBe(true);

    const ibisUnit = units.find((unit) => unit.claim.includes("IBIS 2024"));
    expect(ibisUnit?.metric).toBeUndefined();
  });
});
