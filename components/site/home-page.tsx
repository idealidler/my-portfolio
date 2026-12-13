import Link from "next/link";
import { ArrowRight, Calendar, Download, Linkedin, Mail } from "lucide-react";
import {
  contactLinks,
  education,
  experience,
  featuredProjects,
  selectedAnalysisProjects,
} from "@/data/portfolio";
import {
  ArchivedProjectsDisclosure,
  ProjectCardWithModal,
  RoleDetailsDisclosure,
} from "@/components/site/portfolio-drawers";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/utils";

export function HomePage() {
  return (
    <div className="divide-y divide-border">
      {/* 1. Hero */}
      <section className="py-8 sm:py-10">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-accent">Akshay Jain — Analytics Engineer</p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-ink sm:text-[2.65rem] sm:leading-[1.12]">
            Data products and BI systems built for clear business decisions.
          </h1>
          <p className="mt-3 max-w-[60ch] text-base leading-7 text-ink-secondary sm:text-lg">
            Analytics Engineer building enterprise Power BI platforms, dbt models, and practical AI
            decision tools.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href="#experience" className={cn(buttonVariants({ variant: "primary", size: "lg" }))}>
              View experience
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="#projects" className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}>
              View projects
            </Link>
            <a
              href={contactLinks.resume}
              className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
            >
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Resume PDF
            </a>
          </div>
        </div>
      </section>

      {/* 2. Experience */}
      <section id="experience" className="scroll-mt-20 py-8 sm:py-10">
        <SectionHeading
          title="Experience"
          description="Enterprise analytics delivery and data engineering."
        />

        <div className="mt-5 space-y-3">
          {experience.map((item) => (
            <article
              key={`${item.company}-${item.role}`}
              className="rounded-lg border border-border bg-surface p-5"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-ink">{item.role}</h3>
                  <p className="text-sm font-medium text-accent">
                    {item.company}, {item.location}
                  </p>
                </div>
                <p className="font-mono text-xs text-ink-muted tabular-nums">{item.period}</p>
              </div>

              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-ink-secondary">
                {item.compactImpact.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>

              <RoleDetailsDisclosure item={item} />
            </article>
          ))}
        </div>

        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-ink">Education</h3>
            <Badge>H-1B work authorized (U.S.)</Badge>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {education.map((item) => (
              <div
                key={item.school}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-surface p-4"
              >
                <div>
                  <p className="text-base font-semibold text-ink">{item.degree}</p>
                  <p className="mt-0.5 text-sm font-medium text-accent">{item.school}</p>
                </div>
                <p className="text-xs text-ink-muted">{item.location}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured Projects */}
      <section id="projects" className="scroll-mt-20 py-8 sm:py-10">
        <SectionHeading
          title="Featured projects"
          description="Four recent builds across BI automation, geospatial analytics, and developer tooling."
        />

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {featuredProjects.map((project) => (
            <ProjectCardWithModal key={project.slug} project={project} />
          ))}
        </div>

        <ArchivedProjectsDisclosure projects={selectedAnalysisProjects} />
      </section>

      {/* 4. Contact & Links */}
      <section id="contact" className="scroll-mt-20 py-8 sm:py-10">
        <div className="rounded-lg border border-border bg-surface p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Contact</h2>
              <p className="mt-1.5 max-w-[52ch] text-sm leading-6 text-ink-secondary">
                Open to analytics engineering, BI, and data product roles. Reach out directly or try
                the interactive tools.
              </p>
              <div className="mt-3 flex flex-wrap gap-4 text-sm font-medium text-accent">
                <Link href="/recruiter-fit" className="underline underline-offset-4 hover:text-accent-hover">
                  Open Recruiter Job-Fit Tool
                </Link>
                <Link href="/akshaygpt" className="underline underline-offset-4 hover:text-accent-hover">
                  Ask AkshayGPT
                </Link>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <a
                href={contactLinks.email}
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), "justify-start")}
              >
                <Mail className="mr-2 h-4 w-4 text-accent" aria-hidden="true" />
                <span>akshayjain128@gmail.com</span>
              </a>
              <a
                href={contactLinks.calendly}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), "justify-start")}
              >
                <Calendar className="mr-2 h-4 w-4 text-accent" aria-hidden="true" />
                <span>Book 30-min call</span>
              </a>
              <a
                href={contactLinks.linkedin}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), "justify-start")}
              >
                <Linkedin className="mr-2 h-4 w-4 text-accent" aria-hidden="true" />
                <span>LinkedIn profile</span>
              </a>
              <a
                href={contactLinks.resume}
                className={cn(buttonVariants({ variant: "primary", size: "md" }), "justify-start")}
              >
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                <span>Download Resume PDF</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
