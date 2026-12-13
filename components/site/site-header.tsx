"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const navLinks =
    pathname === "/"
      ? [
          { href: "#experience", label: "Experience" },
          { href: "#projects", label: "Projects" },
          { href: "#contact", label: "Contact" },
        ]
      : [
          { href: "/", label: "Home" },
          { href: "/#experience", label: "Experience" },
          { href: "/#projects", label: "Projects" },
          { href: "/#contact", label: "Contact" },
        ];

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-sm font-semibold text-white">
            AJ
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold leading-tight text-ink">
              Akshay Jain
            </span>
            <span className="hidden truncate text-xs text-ink-muted sm:block">
              Analytics Engineer
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
                  isActive
                    ? "bg-surface-subtle text-accent"
                    : "text-ink-secondary hover:bg-surface-subtle hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/recruiter-fit"
            className={cn(
              "inline-flex min-h-[38px] items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150",
              pathname === "/recruiter-fit"
                ? "border-accent bg-accent text-white"
                : "border-border bg-surface text-ink hover:border-border-strong hover:bg-surface-subtle",
            )}
          >
            Recruiter Tool
          </Link>
          <Link
            href="/akshaygpt"
            className={cn(
              "inline-flex min-h-[38px] items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150",
              pathname === "/akshaygpt"
                ? "border-accent bg-accent text-white"
                : "border-border bg-surface-subtle text-accent hover:border-accent",
            )}
          >
            AkshayGPT
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((value) => !value)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-subtle md:hidden"
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isOpen}
        >
          {isOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Menu</span>
        </button>
      </div>

      {isOpen ? (
        <div className="border-t border-border bg-surface md:hidden">
          <nav className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-3" aria-label="Mobile">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Link
                href="/recruiter-fit"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium",
                  pathname === "/recruiter-fit"
                    ? "border-accent bg-accent text-white"
                    : "border-border bg-surface text-ink",
                )}
              >
                Recruiter Tool
              </Link>
              <Link
                href="/akshaygpt"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium",
                  pathname === "/akshaygpt"
                    ? "border-accent bg-accent text-white"
                    : "border-border bg-surface-subtle text-accent",
                )}
              >
                AkshayGPT
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
