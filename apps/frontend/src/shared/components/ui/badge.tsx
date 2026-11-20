import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/shared/lib/utils"

const badgeStyles = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-accent focus-visible:ring-[3px] focus-visible:ring-accent/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-danger aria-invalid:ring-danger/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-sunken text-ink-2",
        accent: "bg-accent-soft text-accent",
        success: "bg-success-tint text-success-ink",
        warning: "bg-warning-tint text-warning-ink",
        destructive: "bg-danger-tint text-danger-ink",
        outline: "border-line-2 bg-surface text-ink-2",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

/** The classes for these variants, merged so a variant's border or colour replaces the base one even where they are used without the component. */
const badgeVariants = (props?: Parameters<typeof badgeStyles>[0]) => cn(badgeStyles(props));

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeStyles>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
