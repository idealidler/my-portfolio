"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Copy, Loader2, Sparkles } from "lucide-react";
import { jobFitSampleDescription, type JobFitResult } from "@/lib/job-fit";
import { BotMessageMarkdown } from "@/components/chat/bot-message-markdown";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function verdictToneClasses(verdict: JobFitResult["verdict"]) {
  switch (verdict) {
    case "Strong fit":
      return "border-status-success bg-surface text-status-success";
    case "Moderate fit":
      return "border-accent bg-surface text-accent";
    case "Stretch":
      return "border-status-warning bg-surface text-status-warning";
    default:
      return "border-status-danger bg-surface text-status-danger";
  }
}

function evidenceToneClasses(evidenceStrength: JobFitResult["requirementMap"][number]["evidenceStrength"]) {
  switch (evidenceStrength) {
    case "Direct evidence":
      return "border-status-success/40 bg-surface text-status-success";
    case "Adjacent evidence":
      return "border-accent/40 bg-surface text-accent";
    default:
      return "border-status-warning/40 bg-surface text-status-warning";
  }
}

function confidenceToneClasses(confidenceLabel: NonNullable<JobFitResult["analysisMeta"]>["confidenceLabel"]) {
  if (confidenceLabel === "Evidence-backed") {
    return "border-status-success/40 bg-surface text-status-success";
  }

  return "border-status-warning/40 bg-surface text-status-warning";
}

function compactList(items: string[]) {
  return items.length ? items.join(", ") : "None identified";
}

function scoreToneClass(score: number) {
  if (score >= 85) {
    return "bg-status-success";
  }

  if (score >= 70) {
    return "bg-accent";
  }

  if (score >= 50) {
    return "bg-status-warning";
  }

  return "bg-status-danger";
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const boundedScore = Math.max(0, Math.min(100, Math.round(score)));

  return (
    <div className="rounded-md border border-border bg-surface p-3.5">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="font-medium text-ink-secondary">{label}</span>
        <span className="font-semibold text-ink tabular-nums">{boundedScore}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
        <div
          className={cn("h-full rounded-full transition-[width] duration-300", scoreToneClass(boundedScore))}
          style={{ width: `${boundedScore}%` }}
        />
      </div>
    </div>
  );
}

export function JobFitAnalyzer() {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<JobFitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const requestControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestControllerRef.current?.abort();
    };
  }, []);

  async function analyzeFit() {
    const trimmed = jobDescription.trim();
    if (!trimmed || isLoading) {
      return;
    }

    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/job-fit", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jobDescription: trimmed }),
      });

      const rawPayload = await response.text();
      let payload: JobFitResult & { error?: string; details?: string };

      try {
        payload = JSON.parse(rawPayload) as JobFitResult & { error?: string; details?: string };
      } catch {
        throw new Error(rawPayload || "The job fit analysis returned an unreadable response.");
      }

      if (!response.ok) {
        throw new Error(payload.error || "The job fit analysis failed.");
      }

      setResult(payload);
      setIsDetailsOpen(false);
    } catch (analysisError) {
      if (analysisError instanceof Error && analysisError.name === "AbortError") {
        return;
      }

      const message =
        analysisError instanceof Error
          ? analysisError.message
          : "Something went wrong during job fit analysis.";
      setError(message);
      setResult(null);
    } finally {
      requestControllerRef.current = null;
      setIsLoading(false);
    }
  }

  async function copyTakeaway() {
    if (!result) {
      return;
    }

    const scoreBreakdown = result.scoreBreakdown;
    const text = [
      "## Job Fit Analysis",
      "",
      `**Verdict:** ${result.verdict}  **Overall score:** ${Math.round(scoreBreakdown.overallScore)}/100`,
      "",
      `_${scoreBreakdown.scoreRationale}_`,
      "",
      result.summary,
      "",
      "---",
      "",
      "### Score breakdown",
      `- **Skills match:** ${Math.round(scoreBreakdown.skillsMatch)}%`,
      `- **Experience relevance:** ${Math.round(scoreBreakdown.experienceRelevance)}%`,
      `- **Domain alignment:** ${Math.round(scoreBreakdown.domainAlignment)}%`,
      `- **Seniority fit:** ${Math.round(scoreBreakdown.seniorityFit)}%`,
      "",
      "---",
      "",
      "### Strongest alignment",
      ...result.topMatches.map(
        (item, index) => `${index + 1}. ${item.text} *(evidence: ${item.evidenceIds.join(", ")})*`,
      ),
      "",
      "### Gaps and risks",
      ...result.topGaps.map(
        (item, index) => `${index + 1}. ${item.text} *(requirement: ${item.requirementId})*`,
      ),
      "",
      "---",
      "",
      "### Recruiter insight",
      `- **Differentiator:** ${result.recruiterInsight.differentiator}`,
      `- **Trade-off:** ${result.recruiterInsight.tradeoff}`,
      `- **Screening focus:** ${result.recruiterInsight.screeningFocus}`,
      "",
      "### Screening questions",
      ...result.screeningQuestions.map(
        (item, index) => `${index + 1}. **${item.question}**\n   _Why ask:_ ${item.whyAsk}`,
      ),
      "",
      `**Recommendation:** ${result.screeningRecommendation}`,
      "",
      "---",
      "",
      "### Analysis quality",
      `**${result.analysisMeta?.confidenceLabel ?? "Evidence-backed"}** (${result.analysisMeta?.mode ?? "model"})`,
      ...(result.analysisMeta?.notes ?? []).map((note) => `- ${note}`),
      "",
      "### Requirement map",
      ...result.requirementMap.map(
        (item, index) =>
          `${index + 1}. **${item.requirement}** _(${item.importance}, ${item.evidenceStrength})_\n   Evidence: ${item.matchedEvidence}\n   Note: ${item.recruiterNote}`,
      ),
      "",
      "### JD brief",
      `**Role summary:** ${result.normalizedJobBrief.roleSummary}`,
      "",
      result.normalizedJobBrief.cleanedJobDescription,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Clipboard access was blocked. Copy manually or use your browser print dialog.");
    }
  }

  return (
    <section className="job-fit-print-shell py-8">
      <div className="rounded-lg border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-accent">Recruiter Tool</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Job Fit Analyzer</h1>
            <p className="mt-2 max-w-[60ch] text-sm leading-6 text-ink-secondary sm:text-base">
              Paste a job description to get an evidence-grounded fit score, alignment highlights,
              and screening questions.
            </p>
          </div>
          <div className="job-fit-print-hidden flex flex-wrap items-center gap-2.5 shrink-0">
            <nav
              aria-label="AI tools"
              className="inline-flex items-center rounded-md border border-border bg-surface-subtle p-0.5 text-xs font-medium"
            >
              <Link
                href="/akshaygpt"
                className="rounded px-2.5 py-1.5 text-ink-secondary transition-colors hover:text-ink"
              >
                AkshayGPT
              </Link>
              <Link
                href="/recruiter-fit"
                aria-current="page"
                className="rounded px-2.5 py-1.5 bg-surface text-ink shadow-sm"
              >
                Recruiter Fit
              </Link>
            </nav>
            <button
              type="button"
              onClick={() => setJobDescription(jobFitSampleDescription)}
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "shrink-0")}
            >
              Use sample JD
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div className="job-fit-print-hidden">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="job-description" className="text-sm font-semibold text-ink">
                Job description
              </label>
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                {jobDescription.length} chars
              </span>
            </div>

            <textarea
              id="job-description"
              value={jobDescription}
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the job responsibilities and requirements here..."
              className="mt-2 min-h-[12rem] w-full resize-y rounded-md border border-border-strong bg-surface px-4 py-3 text-sm leading-6 text-ink outline-none placeholder:text-ink-muted focus:border-accent"
            />

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-ink-muted">
                Best results come from responsibilities and requirements. Boilerplate is optional.
              </p>

              <button
                type="button"
                onClick={() => void analyzeFit()}
                disabled={isLoading || !jobDescription.trim()}
                className={cn(buttonVariants({ variant: "primary", size: "lg" }), "shrink-0")}
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {isLoading ? "Analyzing..." : "Analyze fit"}
              </button>
            </div>

            {isLoading ? (
              <p className="mt-3 rounded-md border border-border bg-surface-subtle px-3.5 py-2.5 text-sm text-ink-secondary">
                Matching job requirements against portfolio evidence — a new JD typically takes{" "}
                <strong className="font-semibold text-ink">15–30 seconds</strong>.
              </p>
            ) : null}

            {error ? (
              <p className="mt-3 rounded-md border border-status-danger bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-status-danger">
                {error}
              </p>
            ) : null}
          </div>

          {result ? (
            <div className="space-y-5 border-t border-border pt-6">
              <div className="grid gap-4 rounded-lg border border-border bg-surface-subtle p-5 lg:grid-cols-[1.5fr_0.55fr]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={verdictToneClasses(result.verdict)}>{result.verdict}</Badge>
                    <Badge
                      className={confidenceToneClasses(
                        result.analysisMeta?.confidenceLabel ?? "Evidence-backed",
                      )}
                    >
                      {result.analysisMeta?.confidenceLabel ?? "Evidence-backed"}
                    </Badge>
                  </div>

                  <div className="mt-3 text-sm text-ink">
                    <BotMessageMarkdown content={result.summary} />
                  </div>

                  <div className="mt-3 rounded-md border border-border bg-surface p-3.5">
                    <p className="text-xs font-semibold text-status-success">Recommendation</p>
                    <div className="mt-1 text-sm text-ink-secondary">
                      <BotMessageMarkdown content={result.screeningRecommendation} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-md border border-border bg-surface p-4">
                  <div>
                    <p className="text-xs font-medium text-ink-muted">Directional score</p>
                    <p className="mt-1 text-4xl font-bold tracking-tight text-ink tabular-nums">
                      {Math.round(result.scoreBreakdown.overallScore)}
                    </p>
                    <p className="text-xs text-ink-muted">out of 100</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void copyTakeaway()}
                    className={cn(
                      buttonVariants({ variant: "secondary", size: "sm" }),
                      "job-fit-print-hidden mt-4 w-full",
                    )}
                  >
                    <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {copied ? "Copied" : "Copy takeaway"}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface-subtle p-5">
                <h2 className="text-sm font-semibold text-ink">Score breakdown</h2>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <ScoreBar label="Skills match" score={result.scoreBreakdown.skillsMatch} />
                  <ScoreBar
                    label="Experience relevance"
                    score={result.scoreBreakdown.experienceRelevance}
                  />
                  <ScoreBar label="Domain alignment" score={result.scoreBreakdown.domainAlignment} />
                  <ScoreBar label="Seniority fit" score={result.scoreBreakdown.seniorityFit} />
                </div>
                <div className="mt-3 text-sm text-ink-secondary">
                  <BotMessageMarkdown content={result.scoreBreakdown.scoreRationale} />
                </div>

                {result.analysisMeta?.notes.length ? (
                  <div className="mt-3 rounded-md border border-border bg-surface p-3.5">
                    <p className="text-xs font-semibold text-ink-muted">Analysis quality</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
                      {result.analysisMeta.notes.map((note, index) => (
                        <li key={`${index}-${note}`}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-border bg-surface p-5">
                  <h2 className="text-sm font-semibold text-status-success">Strongest alignment</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink-secondary">
                    {result.topMatches.map((item, index) => (
                      <li key={`${index}-${item.text}`} className="[&_p]:my-0">
                        <BotMessageMarkdown content={item.text} />
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-border bg-surface p-5">
                  <h2 className="text-sm font-semibold text-status-warning">Gaps and risks</h2>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink-secondary">
                    {result.topGaps.map((item, index) => (
                      <li key={`${item.requirementId}-${index}`} className="[&_p]:my-0">
                        <BotMessageMarkdown content={item.text} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="rounded-lg border border-border bg-surface p-4">
                  <p className="text-xs font-semibold text-ink-muted">Differentiator</p>
                  <div className="mt-2 text-sm text-ink-secondary">
                    <BotMessageMarkdown content={result.recruiterInsight.differentiator} />
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-surface p-4">
                  <p className="text-xs font-semibold text-ink-muted">Hiring trade-off</p>
                  <div className="mt-2 text-sm text-ink-secondary">
                    <BotMessageMarkdown content={result.recruiterInsight.tradeoff} />
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-surface p-4">
                  <p className="text-xs font-semibold text-ink-muted">Screen for</p>
                  <div className="mt-2 text-sm text-ink-secondary">
                    <BotMessageMarkdown content={result.recruiterInsight.screeningFocus} />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-5">
                <h2 className="text-sm font-semibold text-ink">Screening questions</h2>
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {result.screeningQuestions.map((item, index) => (
                    <div
                      key={`${index}-${item.question}`}
                      className="rounded-md border border-border bg-surface-subtle p-4"
                    >
                      <div className="text-sm font-semibold text-ink [&_p]:my-0">
                        <BotMessageMarkdown content={item.question} />
                      </div>
                      <div className="mt-1.5 text-sm text-ink-secondary [&_p]:my-0">
                        <BotMessageMarkdown content={item.whyAsk} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <details
                open={isDetailsOpen}
                onToggle={(event) => setIsDetailsOpen(event.currentTarget.open)}
                className="rounded-lg border border-border bg-surface-subtle p-5"
              >
                <summary className="cursor-pointer list-none">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-ink">Detailed breakdown</p>
                      <p className="mt-0.5 text-sm text-ink-secondary">
                        Expand to inspect the normalized JD brief and requirement-level evidence map.
                      </p>
                    </div>
                    <span className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "shrink-0")}>
                      {isDetailsOpen ? (
                        <>
                          Collapse details
                          <ChevronUp className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Expand details
                          <ChevronDown className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </span>
                  </div>
                </summary>

                <div className="mt-4 grid gap-4 xl:grid-cols-2">
                  <section className="rounded-md border border-border bg-surface p-5">
                    <h3 className="text-sm font-semibold text-ink">JD brief</h3>
                    <div className="mt-3 space-y-3 text-sm leading-6 text-ink-secondary">
                      <div>
                        <p className="font-semibold text-ink">Role summary</p>
                        <p className="mt-1">{result.normalizedJobBrief.roleSummary}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-ink">Normalized JD brief</p>
                        <p className="mt-1 whitespace-pre-line">
                          {result.normalizedJobBrief.cleanedJobDescription}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-ink">Core requirements</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5">
                          {result.normalizedJobBrief.coreRequirements.map((item) => (
                            <li key={`${item.canonicalLabel}-${item.sourceText}`}>
                              <span className="font-medium text-ink">{item.canonicalLabel}</span>
                              {item.notes ? ` — ${item.notes}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                      {result.normalizedJobBrief.secondaryRequirements.length ? (
                        <div>
                          <p className="font-semibold text-ink">Secondary requirements</p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5">
                            {result.normalizedJobBrief.secondaryRequirements.map((item) => (
                              <li key={`${item.canonicalLabel}-${item.sourceText}`}>
                                <span className="font-medium text-ink">{item.canonicalLabel}</span>
                                {item.notes ? ` — ${item.notes}` : ""}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <div className="rounded-md border border-border bg-surface-subtle p-3.5">
                        <p className="font-semibold text-ink">Key metadata</p>
                        <ul className="mt-1.5 space-y-1">
                          <li>
                            <span className="font-medium text-ink">Tools:</span>{" "}
                            {compactList(result.normalizedJobBrief.tools)}
                          </li>
                          <li>
                            <span className="font-medium text-ink">Stakeholder:</span>{" "}
                            {compactList(result.normalizedJobBrief.stakeholderSignals)}
                          </li>
                          <li>
                            <span className="font-medium text-ink">Seniority:</span>{" "}
                            {compactList(result.normalizedJobBrief.senioritySignals)}
                          </li>
                          <li>
                            <span className="font-medium text-ink">Constraints:</span>{" "}
                            {compactList(result.normalizedJobBrief.constraints)}
                          </li>
                        </ul>
                      </div>
                      {result.normalizedJobBrief.unclearItems.length ? (
                        <div className="rounded-md border border-border bg-surface-subtle p-3.5">
                          <p className="font-semibold text-ink">Filtered / unclear</p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5">
                            {result.normalizedJobBrief.unclearItems.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </section>

                  <section className="rounded-md border border-border bg-surface p-5">
                    <h3 className="text-sm font-semibold text-ink">Requirement map</h3>
                    <div className="mt-3 space-y-3">
                      {result.requirementMap.map((item, index) => (
                        <div
                          key={`${item.requirement}-${index}`}
                          className="rounded-md border border-border bg-surface-subtle p-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-ink">{item.requirement}</p>
                              <p className="mt-0.5 text-xs text-ink-muted">
                                {item.importance} ({item.category})
                              </p>
                            </div>
                            <Badge className={evidenceToneClasses(item.evidenceStrength)}>
                              {item.evidenceStrength}
                            </Badge>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-ink-secondary">
                            {item.matchedEvidence}
                          </p>
                          {item.matchedEvidenceIds.length ? (
                            <p className="mt-1.5 font-mono text-xs text-accent">
                              Evidence IDs: {item.matchedEvidenceIds.join(", ")}
                            </p>
                          ) : null}
                          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
                            {item.recruiterNote}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </details>

              <div className="job-fit-print-only mt-8 hidden">
                <div className="border border-border bg-white p-6">
                  <p className="text-xs font-semibold text-accent">
                    Akshay Jain Recruiter Tool Summary
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold text-ink">
                    {result.verdict} ({Math.round(result.scoreBreakdown.overallScore)}/100
                    directional)
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    Analysis quality: {result.analysisMeta?.confidenceLabel ?? "Evidence-backed"}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-ink-secondary">{result.summary}</p>
                  <div className="mt-5">
                    <p className="text-xs font-semibold text-ink">Recommendation</p>
                    <p className="mt-1 text-sm leading-6 text-ink-secondary">
                      {result.screeningRecommendation}
                    </p>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">Strongest alignment</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-secondary">
                        {result.topMatches.map((item) => (
                          <li key={item.text}>{item.text}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">Gaps and risks</p>
                      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-secondary">
                        {result.topGaps.map((item) => (
                          <li key={item.text}>{item.text}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-6 lg:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">JD brief</p>
                      <p className="mt-2 text-sm text-ink-secondary">
                        {result.normalizedJobBrief.roleSummary}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-sm text-ink-secondary">
                        {result.normalizedJobBrief.cleanedJobDescription}
                      </p>
                      <div className="mt-3 text-sm text-ink-secondary">
                        <p>
                          <span className="font-medium text-ink">Tools:</span>{" "}
                          {compactList(result.normalizedJobBrief.tools)}
                        </p>
                        <p>
                          <span className="font-medium text-ink">Stakeholder:</span>{" "}
                          {compactList(result.normalizedJobBrief.stakeholderSignals)}
                        </p>
                        <p>
                          <span className="font-medium text-ink">Seniority:</span>{" "}
                          {compactList(result.normalizedJobBrief.senioritySignals)}
                        </p>
                        <p>
                          <span className="font-medium text-ink">Constraints:</span>{" "}
                          {compactList(result.normalizedJobBrief.constraints)}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">Requirement map</p>
                      <div className="mt-2 space-y-2.5">
                        {result.requirementMap.map((item, index) => (
                          <div
                            key={`${item.requirement}-${index}`}
                            className="border border-border p-3"
                          >
                            <p className="text-sm font-semibold text-ink">{item.requirement}</p>
                            <p className="mt-0.5 text-xs text-ink-muted">
                              {item.importance} ({item.category}, {item.evidenceStrength})
                            </p>
                            <p className="mt-1.5 text-sm text-ink-secondary">
                              {item.matchedEvidence}
                            </p>
                            {item.matchedEvidenceIds.length ? (
                              <p className="mt-1 font-mono text-xs text-ink-muted">
                                Evidence IDs: {item.matchedEvidenceIds.join(", ")}
                              </p>
                            ) : null}
                            <p className="mt-1.5 text-sm text-ink-muted">{item.recruiterNote}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border-strong bg-surface-subtle px-5 py-5">
              <p className="text-xs font-semibold text-ink">What recruiters get</p>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-ink-secondary">
                <li>A directional score across skills, experience, domain, and seniority.</li>
                <li>Three strongest alignment signals and three gaps to probe on a call.</li>
                <li>Tailored screening questions and a requirement-level evidence map.</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
