import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:border-border disabled:bg-surface-subtle disabled:text-ink-muted",
  {
    variants: {
      variant: {
        primary: "border border-accent bg-accent text-white hover:border-accent-hover hover:bg-accent-hover",
        secondary:
          "border border-border-strong bg-surface text-ink hover:border-ink hover:bg-surface-subtle",
        ghost:
          "border border-transparent bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink",
        accent: "border border-accent bg-accent text-white hover:border-accent-hover hover:bg-accent-hover",
      },
      size: {
        sm: "min-h-[38px] px-3.5 text-sm",
        md: "min-h-[42px] px-4 text-sm",
        lg: "min-h-[44px] px-5 text-sm font-semibold",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);
