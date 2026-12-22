import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/shared/utils/cn";

/**
 * Button variants follow ui-ux/design-system.md and ui-ux/ui-components.md.
 * `brand-emergency` is reserved for Call now / emergency CTAs; `danger` uses
 * the error (never ruby) palette.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-sage-700 active:bg-sage-800 dark:hover:bg-sage-400",
        primary:
          "bg-primary text-primary-foreground hover:bg-sage-700 active:bg-sage-800 dark:hover:bg-sage-400",
        "brand-emergency":
          "bg-brand text-brand-foreground hover:bg-ruby-600 active:bg-ruby-800 dark:hover:bg-ruby-500",
        secondary:
          "border border-sage-200 bg-transparent text-sage-700 hover:bg-sage-50 dark:border-sage-800 dark:text-sage-300 dark:hover:bg-sage-900/40",
        outline:
          "border border-input bg-background text-foreground hover:bg-muted",
        ghost:
          "text-sage-700 hover:bg-sage-50 dark:text-sage-300 dark:hover:bg-sage-900/40",
        danger:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "text-brand underline-offset-4 hover:underline dark:text-ruby-400",
      },
      size: {
        default: "h-11 px-4 has-[>svg]:px-3",
        md: "h-11 px-4 has-[>svg]:px-3",
        sm: "h-9 gap-1.5 px-3 text-xs has-[>svg]:px-2.5",
        xs: "h-8 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        lg: "h-12 rounded-md px-6 text-base has-[>svg]:px-5",
        emergency: "h-12 rounded-md px-8 text-base has-[>svg]:px-6",
        icon: "size-11",
        "icon-xs": "size-8 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
