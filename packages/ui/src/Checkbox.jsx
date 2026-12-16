import {useEffect, useRef} from 'react';
import {Check} from 'lucide-react';
import {cn} from './cn.js';

// Figma: ⚛️ Atoms / Checkbox (Checked Off·On·Indeterminate × State). 16px box, r4, 8px gap.
export function Checkbox({label, indeterminate = false, className, disabled, ...props}) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label className={cn('inline-flex cursor-pointer select-none items-center gap-2 text-body-md text-fg-primary', disabled && 'cursor-not-allowed text-fg-disabled', className)}>
      <span className="relative inline-flex size-4 shrink-0">
        <input
          ref={ref}
          type="checkbox"
          disabled={disabled}
          className="peer size-4 cursor-[inherit] appearance-none rounded-xs border border-line-strong bg-input transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-90 hover:border-line-highlight checked:border-transparent checked:bg-brand checked:hover:bg-brand-hover indeterminate:border-transparent indeterminate:bg-brand focus-visible:shadow-focus disabled:border-line-subtle disabled:bg-surface-sunken disabled:checked:bg-action-disabled"
          {...props}
        />
        <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute inset-0.5 size-3 text-fg-on-brand opacity-0 peer-checked:opacity-100 peer-checked:animate-[co-check-pop_180ms_var(--co-ease-out)] peer-indeterminate:opacity-0" />
        <span aria-hidden className="pointer-events-none absolute left-1 top-[7px] h-0.5 w-2 rounded-[1px] bg-fg-on-brand opacity-0 peer-indeterminate:opacity-100" />
      </span>
      {label ? <span>{label}</span> : null}
    </label>
  );
}
