import {cn} from './cn.js';

// Figma: ⚛️ Atoms / Link. Label/MD, white → brand-hover on hover.
export function TextLink({as: Tag = 'a', className, ...props}) {
  return (
    <Tag
      className={cn('cursor-pointer rounded-xs text-label-md text-fg-link transition-colors hover:text-brand-hover focus-visible:shadow-focus', className)}
      {...props}
    />
  );
}

// Figma: ⚛️ Atoms / Divider (Plain · Label).
export function Divider({label, className}) {
  if (!label) return <hr className={cn('h-px w-full border-0 bg-[var(--co-alpha-white-10)]', className)} />;
  return (
    <div role="separator" className={cn('flex w-full items-center gap-3', className)}>
      <span className="h-px flex-1 bg-[var(--co-alpha-white-10)]" />
      <span className="text-caption uppercase text-fg-tertiary">{label}</span>
      <span className="h-px flex-1 bg-[var(--co-alpha-white-10)]" />
    </div>
  );
}

// Figma: 🧩 Composites / Row highlight. Hover wash for list rows.
export function RowHighlight({as: Tag = 'div', className, ...props}) {
  return <Tag className={cn('rounded-md transition-colors hover:bg-hover', className)} {...props} />;
}

// Small keyboard hint used in the search field.
export function Kbd({className, children}) {
  return <kbd className={cn('inline-flex h-[18px] items-center rounded-xs border border-line-strong px-[5px] font-mono text-mono-sm text-fg-tertiary', className)}>{children}</kbd>;
}
