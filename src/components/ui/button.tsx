import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva("inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#103d24] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50", {
  variants: {
    variant: { primary: "bg-[#103d24] text-white hover:bg-[#185533]", secondary: "bg-[#b8e334] text-[#103d24] hover:bg-[#c5eb47]", outline: "border border-gray-300 bg-white text-[#202420] hover:bg-gray-50", ghost: "bg-transparent hover:bg-gray-100" },
    size: { default: "min-h-11", sm: "min-h-9 px-3", lg: "min-h-12 px-5" },
  }, defaultVariants: { variant: "primary", size: "default" },
});

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean };
export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
