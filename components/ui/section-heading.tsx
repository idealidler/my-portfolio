import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: React.ReactNode;
  as?: "h1" | "h2";
};

export function SectionHeading({
  title,
  description,
  align = "left",
  action,
  as = "h2",
}: SectionHeadingProps) {
  const HeadingTag = as;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        align === "center" && "mx-auto max-w-2xl text-center sm:flex-col sm:items-center",
      )}
    >
      <div>
        <HeadingTag className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {title}
        </HeadingTag>
        {description ? (
          <p className="mt-1.5 max-w-[65ch] text-sm leading-6 text-ink-secondary sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
