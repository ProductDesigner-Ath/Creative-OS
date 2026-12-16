import {cva} from 'class-variance-authority';
import {LoaderCircle} from 'lucide-react';
import {cn} from './cn.js';

// Figma: ⚛️ Atoms / Button (Style × State). Pill, 38px, 6px gap, Button/MD label.
export const buttonVariants = cva(
  'co-bevel co-press group/btn inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-sans focus-visible:outline-none disabled:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'co-shine bg-action-primary text-action-on-primary shadow-bevel-primary hover:bg-[color-mix(in_srgb,var(--co-neutral-0),var(--co-orange-500)_20%)] hover:text-action-on-primary-hover active:bg-action-primary-pressed focus-visible:bg-[color-mix(in_srgb,var(--co-neutral-0),var(--co-orange-500)_9%)] focus-visible:text-action-on-primary-hover disabled:bg-action-disabled disabled:text-action-on-disabled',
        secondary:
          'bg-action-secondary text-fg-primary shadow-bevel-secondary hover:bg-action-secondary-hover focus-visible:bg-action-secondary-focus disabled:bg-action-secondary-disabled disabled:text-fg-disabled',
        brand:
          'co-shine bg-brand text-action-on-primary shadow-glow-brand hover:bg-brand-hover active:bg-brand-pressed focus-visible:shadow-focus disabled:bg-action-secondary-disabled disabled:text-fg-disabled disabled:shadow-none',
        ghost:
          'text-fg-muted before:hidden hover:bg-hover hover:text-fg-primary focus-visible:bg-active focus-visible:text-fg-primary disabled:text-fg-disabled',
        destructive:
          'bg-action-secondary text-error shadow-bevel-secondary hover:bg-error hover:text-fg-primary focus-visible:bg-action-secondary-focus focus-visible:shadow-focus disabled:bg-action-secondary-disabled disabled:text-fg-disabled',
      },
      size: {
        sm: 'h-8 px-3 text-button-sm [&_svg]:size-3.5',
        md: 'h-[38px] px-3.5 text-button-md [&_svg]:size-4',
        lg: 'h-10 px-4 text-button-md [&_svg]:size-4',
      },
      block: {true: 'w-full'},
    },
    defaultVariants: {variant: 'primary', size: 'md'},
  },
);

const accentHover = {primary: true, secondary: true};

export function Button({
  variant = 'primary',
  size,
  block,
  loading = false,
  leadingIcon: Leading,
  trailingIcon: Trailing,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      data-accent-hover={accentHover[variant] ? 'true' : undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({variant, size, block}), className)}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="animate-spin" /> : Leading ? <Leading aria-hidden /> : null}
      <span className={cn('px-0.5', loading && 'opacity-70')}>{children}</span>
      {Trailing && !loading ? <Trailing aria-hidden className="transition-transform duration-200 ease-out group-hover/btn:translate-x-0.5" /> : null}
    </button>
  );
}
