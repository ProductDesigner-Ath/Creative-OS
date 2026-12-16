import {cn} from './cn.js';
import {ease, motion} from './motion.jsx';

const grow = (i, step = 0.035) => ({
  initial: {scaleY: 0},
  whileInView: {scaleY: 1},
  viewport: {once: true},
  transition: {duration: 0.6, ease, delay: 0.1 + i * step},
});

function Tip({children, show}) {
  return (
    <span
      className={cn(
        'pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-line-strong bg-surface-raised px-2 py-0.5 text-caption text-fg-primary shadow-md transition-[opacity,transform] duration-200 ease-out',
        show ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0 group-hover/bar:translate-y-0 group-hover/bar:opacity-100',
      )}
    >
      {children}
    </span>
  );
}

// Revenue by month. Figma: 26px bars, r7, brand @35%; current month solid brand with a value pill.
export function BarChart({data, current, format = (v) => v, maxHeight = 62, className}) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className={cn('flex items-end justify-between gap-1.5', className)} role="img" aria-label="Revenue by month">
      {data.map((d, i) => {
        const on = d.label === current;
        return (
          <div key={d.label} className="group/bar flex min-w-0 max-w-[26px] flex-1 flex-col items-center gap-1.5">
            <div className="relative flex w-full items-end" style={{height: maxHeight}}>
              <motion.div
                {...grow(i)}
                style={{height: Math.max(8, (d.value / max) * maxHeight), originY: 1}}
                className={cn('w-full rounded-[7px] transition-[filter] duration-200 group-hover/bar:brightness-125', on ? 'bg-brand shadow-[0_0_18px_rgb(241_107_50/0.35)]' : 'bg-chart-muted')}
              >
                <Tip show={on}>{format(d.value)}</Tip>
              </motion.div>
            </div>
            <span className={cn('text-caption max-sm:text-[10px]', on ? 'text-fg-primary' : 'text-fg-tertiary')}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Daily counts (New leads per day). Figma: 9px bars, gap 4, r3, white @16%; today in brand.
export function SparkBars({values, height = 70, className}) {
  const max = Math.max(...values);
  return (
    <div className={cn('flex items-end justify-between gap-1', className)} style={{height}} role="img" aria-label="New leads per day">
      {values.map((v, i) => {
        const last = i === values.length - 1;
        return (
          <div key={i} className="group/bar relative flex h-full flex-1 items-end justify-center">
            <motion.div
              {...grow(i, 0.018)}
              style={{height: Math.max(6, (v / max) * height), originY: 1}}
              className={cn('w-full max-w-[9px] rounded-[3px] transition-colors duration-200', last ? 'bg-brand' : 'bg-chart-neutral group-hover/bar:bg-[var(--co-alpha-white-40)]')}
            />
            <Tip>{v}</Tip>
          </div>
        );
      })}
    </div>
  );
}

// Dot matrix (Cold emails sent). Figma: 8px dots, 4px gap, #363637 off, brand for today.
export function DotMatrix({columns, rows = 12, ticks = [30, 20, 10, 0], className}) {
  return (
    <div className={cn('flex gap-2', className)}>
      <div className="flex flex-col justify-between py-0.5 text-axis text-[var(--co-neutral-400)]" aria-hidden>
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="relative flex flex-1 items-end justify-between" role="img" aria-label="Cold emails sent per day">
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {ticks.map((t) => (
            <span key={t} className="h-px bg-[var(--co-alpha-white-4)]" />
          ))}
        </div>
        {columns.map((count, c) => {
          const last = c === columns.length - 1;
          return (
            <motion.div
              key={c}
              className="relative flex flex-col-reverse gap-1"
              initial={{opacity: 0, y: 6}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true}}
              transition={{duration: 0.4, ease, delay: 0.15 + c * 0.025}}
            >
              {Array.from({length: Math.min(count, rows)}, (_, r) => (
                <span key={r} className={cn('size-2 rounded-full', last ? 'bg-brand' : 'bg-chart-off')} />
              ))}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// Segmented proportion bar + legend (Leads right now). Figma: 10px, gap 3, r4.
export function SplitBar({segments, className}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <div className={cn('flex h-2.5 gap-[3px]', className)} role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(', ')}>
      {segments.map((s, i) => (
        <motion.span
          key={s.label}
          className="h-full rounded-xs"
          style={{flexGrow: s.value / total, background: s.color, originX: 0}}
          initial={{scaleX: 0}}
          whileInView={{scaleX: 1}}
          viewport={{once: true}}
          transition={{duration: 0.6, ease, delay: 0.15 + i * 0.08}}
        />
      ))}
    </div>
  );
}

// Small inline bar (Pending tasks). Figma: 6px, brand @70%, r3.
export function MiniBar({value, max, width = 60, delay = 0}) {
  return (
    <span className="inline-flex justify-end" style={{width}}>
      <motion.span
        className="h-1.5 rounded-[3px] bg-[rgb(241_107_50/0.7)]"
        style={{width: `${(value / max) * 100}%`, originX: 1}}
        initial={{scaleX: 0}}
        whileInView={{scaleX: 1}}
        viewport={{once: true}}
        transition={{duration: 0.55, ease, delay: 0.2 + delay}}
      />
    </span>
  );
}
