import {cva} from 'class-variance-authority';
import {User} from 'lucide-react';
import {cn} from './cn.js';
import {ease, motion} from './motion.jsx';

// Figma: ⚛️ Atoms / Badge (Tone). 18px pill, 5px dot, Caption/Badge.
const badgeVariants = cva('inline-flex h-[18px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 text-badge', {
  variants: {
    tone: {
      neutral: 'border-line-input bg-active text-fg-muted [--dot:var(--co-icon-tertiary)]',
      brand: 'border-brand-pill-border bg-brand-pill text-brand-pill-text [--dot:var(--co-brand)]',
      success: 'border-success-border bg-success-subtle text-success [--dot:var(--co-success)]',
      warning: 'border-warning-border bg-warning-subtle text-warning [--dot:var(--co-warning)]',
      error: 'border-error-border bg-error-subtle text-error [--dot:var(--co-error)]',
      info: 'border-info-border bg-info-subtle text-info [--dot:var(--co-info)]',
    },
  },
  defaultVariants: {tone: 'neutral'},
});

export function Badge({tone, dot = true, className, children, ...props}) {
  return (
    <span className={cn(badgeVariants({tone}), className)} {...props}>
      {dot ? <span aria-hidden className="size-[5px] rounded-full bg-[var(--dot)]" /> : null}
      {children}
    </span>
  );
}

// Light priority pill used on dark cards (Needs attention). Figma: Priority Status.
const priorityTone = {
  high: 'bg-priority-high-bg text-priority-high-fg border-[color-mix(in_srgb,var(--co-red-700)_45%,transparent)]',
  medium: 'bg-priority-medium-bg text-priority-medium-fg border-[color-mix(in_srgb,var(--co-amber-700)_45%,transparent)]',
  low: 'bg-priority-low-bg text-priority-low-fg border-[color-mix(in_srgb,var(--co-blue-700)_45%,transparent)]',
};
export function PriorityTag({level = 'medium', className, children}) {
  return (
    <span className={cn('inline-flex h-[21px] items-center rounded-full border px-2 text-caption capitalize', priorityTone[level], className)}>
      {children ?? level}
    </span>
  );
}

// Figma: ⚛️ Atoms / Avatar (Size XS·SM·MD·LG × Type Initials·Icon·Image).
const avatarSize = {
  xs: 'size-5 text-[8px] [&_svg]:size-[11px]',
  sm: 'size-6 text-caption [&_svg]:size-[13px]',
  md: 'size-8 text-label-sm [&_svg]:size-[18px]',
  lg: 'size-10 text-label-md [&_svg]:size-[22px]',
};
export function Avatar({size = 'sm', initials, src, alt = '', className}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-default font-medium',
        initials && !src ? 'bg-brand-subtle text-brand-text' : 'bg-surface-raised text-icon-secondary',
        avatarSize[size],
        className,
      )}
    >
      {src ? <img src={src} alt={alt} className="size-full object-cover" /> : initials ? initials : <User aria-hidden />}
    </span>
  );
}

export function AvatarStack({people, size = 28, className}) {
  return (
    <span className={cn('flex items-center', className)}>
      {people.map((p, i) => (
        <img
          key={p.name}
          src={p.src}
          alt={p.name}
          title={p.name}
          style={{width: size, height: size, marginLeft: i ? -size * 0.43 : 0}}
          className="rounded-full border-2 border-surface object-cover"
        />
      ))}
    </span>
  );
}

// Progress track (Project updates). Figma: Track 6px, alpha-white-8, r3.
export function ProgressBar({value, tone = 'brand', label = true, className}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-active">
        <motion.div
          className={cn('h-full rounded-[3px]', tone === 'danger' ? 'bg-error-strong' : 'bg-brand')}
          style={{width: `${clamped}%`, originX: 0}}
          initial={{scaleX: 0}}
          whileInView={{scaleX: 1}}
          viewport={{once: true}}
          transition={{duration: 0.8, ease, delay: 0.2}}
        />
      </div>
      {label ? <span className="w-[30px] text-right text-caption tabular-nums text-fg-secondary">{clamped}%</span> : null}
    </div>
  );
}
