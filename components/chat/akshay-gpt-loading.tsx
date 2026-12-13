import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AkshayGptLoading() {
  return (
    <div className="py-8">
      <div className="rounded-lg border border-border bg-surface p-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Back home
          </Link>
          <span className="text-xs font-medium text-ink-muted">Loading...</span>
        </div>

        <div className="mx-auto max-w-2xl py-12 text-center">
          <p className="text-sm font-semibold text-accent">AkshayGPT</p>
          <div className="mx-auto mt-3 h-9 w-64 rounded-md bg-surface-subtle" />
          <div className="mt-6 h-14 rounded-lg border border-border bg-surface-subtle" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-10 rounded-md border border-border bg-surface-subtle" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
