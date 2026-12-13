"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp, ExternalLink, Github, X } from "lucide-react";
import type { ExperienceItem, ProjectItem } from "@/data/portfolio";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function ProjectModal({
  project,
  onClose,
}: {
  project: ProjectItem;
  onClose: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [project.slug]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`project-modal-title-${project.slug}`}
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-surface p-6 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-medium text-accent">
              {project.industry} ({project.year})
            </p>
            <h3
              id={`project-modal-title-${project.slug}`}
              className="mt-1 text-xl font-semibold text-ink"
            >
              {project.title}
            </h3>
            <p className="mt-1 text-sm text-ink-muted">{project.role}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-6 text-ink-secondary">
          {project.image && !imageFailed ? (
            <div className="overflow-hidden rounded-md border border-border bg-surface-subtle">
              <Image
                src={project.image}
                alt={`${project.title} preview`}
                width={1280}
                height={720}
                onError={() => setImageFailed(true)}
                className="h-auto max-h-72 w-full object-cover object-top"
              />
            </div>
          ) : null}

          <p className="text-ink">{project.summary}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-ink">Problem</p>
              <p className="mt-1">{project.problem}</p>
            </div>
            <div className="rounded-md border border-border bg-surface-subtle p-3.5">
              <p className="text-xs font-semibold text-ink">Why it matters</p>
              <p className="mt-1">{project.whyItMatters}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink">Key implementation details</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {project.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink">Full stack</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {project.stack.map((tool) => (
                <Badge key={tool}>{tool}</Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
          <a
            href={project.github}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            <Github className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            GitHub
          </a>
          {project.demo ? (
            <a
              href={project.demo}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
            >
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {project.slug === "contextly" ? "Marketplace" : "Live demo"}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function ProjectCardWithModal({ project }: { project: ProjectItem }) {
  const [isOpen, setIsOpen] = useState(false);
  const isLive = project.status.toLowerCase().startsWith("live");

  return (
    <>
      <article className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-ink">{project.title}</h3>
            {isLive ? (
              <span
                title={project.status}
                className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center"
              >
                <span className="sr-only">{project.status}</span>
                <span
                  aria-hidden="true"
                  className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75"
                />
                <span
                  aria-hidden="true"
                  className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600"
                />
              </span>
            ) : null}
          </div>

          <p className="mt-2 text-sm leading-6 text-ink-secondary">{project.compactSummary}</p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {project.compactStack.slice(0, 4).map((tool) => (
              <Badge key={tool}>{tool}</Badge>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
            <a
              href={project.github}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub</span>
            </a>
            {project.demo ? (
              <a
                href={project.demo}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{project.slug === "contextly" ? "Marketplace" : "Live demo"}</span>
              </a>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="inline-flex min-h-[36px] items-center rounded-md border border-border bg-surface-subtle px-2.5 text-xs font-medium text-ink hover:border-border-strong"
          >
            Details
          </button>
        </div>
      </article>

      {isOpen ? <ProjectModal project={project} onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}

export function ArchivedProjectsDisclosure({ projects }: { projects: ProjectItem[] }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setIsExpanded((value) => !value)}
        aria-expanded={isExpanded}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink-secondary hover:border-border-strong hover:text-ink"
      >
        <span>Earlier analysis projects ({projects.length})</span>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {isExpanded ? (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <ProjectCardWithModal key={project.slug} project={project} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function RoleDetailsDisclosure({ item }: { item: ExperienceItem }) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="mt-3 border-t border-border pt-3">
      <button
        type="button"
        onClick={() => setIsExpanded((value) => !value)}
        aria-expanded={isExpanded}
        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover"
      >
        <span>{isExpanded ? "Hide full scope & tools" : "View full scope & tools"}</span>
        {isExpanded ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {isExpanded ? (
        <div className="mt-3 space-y-3 rounded-md border border-border bg-surface-subtle p-4 text-sm leading-6 text-ink-secondary">
          <p className="text-ink">{item.summary}</p>
          <ul className="list-disc space-y-1.5 pl-5">
            {item.impact.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {item.tools.map((tool) => (
              <Badge key={tool} className="bg-surface">
                {tool}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
