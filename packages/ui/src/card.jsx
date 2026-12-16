import {cn} from './cn.js';
import {CountUp, Reveal} from './motion.jsx';

// Dashboard card: surface + radial sheen, 1px border, r20, 18px padding (Figma: Revenue, Leads … cards).
// Use inside <Reveal> to get the staggered entrance.
export function Card({as, padded = true, className, children, ...props}) {
  return (
    <Reveal.Item as={as} className={cn('co-card co-card-interactive flex min-w-0 flex-col', padded && 'p-[18px]', className)} {...props}>
      {children}
    </Reveal.Item>
  );
}

export function CardHeader({title, action, className}) {
  return (
    <div className={cn('flex min-h-5 flex-wrap items-center justify-between gap-2', className)}>
      <h2 className="truncate text-body-sm text-fg-secondary">{title}</h2>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

// Big number + supporting text. Numeric/LG, counts up on first view.
export function Stat({value, format, caption, captionTone = 'tertiary', extra, className}) {
  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2.5 gap-y-1', className)}>
      <CountUp value={value} format={format} className="text-numeric-lg tabular-nums text-fg-primary" />
      {caption ? <span className={cn('text-body-sm', captionTone === 'success' ? 'text-success' : 'text-fg-tertiary')}>{caption}</span> : null}
      {extra}
    </div>
  );
}
