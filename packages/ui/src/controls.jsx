import {useId} from 'react';
import {DropdownMenu} from 'radix-ui';
import {Check, ChevronDown, ChevronRight, Search} from 'lucide-react';
import {cn} from './cn.js';
import {Kbd} from './primitives.jsx';
import {motion, spring} from './motion.jsx';

// Figma: 🧩 Composites / Segmented (Month · Quarter · Custom). Selected pill glides between options.
// variant="tabs" = Figma ⚛️ Atoms / Tab (no track, 34px, r10, Body/MD).
export function Segmented({options, value, onChange, label, variant = 'segmented', className}) {
  const id = useId();
  const tabs = variant === 'tabs';
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(tabs ? 'inline-flex flex-wrap items-center gap-1' : 'inline-flex h-8 items-center gap-0.5 rounded-control border border-line-default bg-action-secondary p-[3px]', className)}
    >
      {options.map((opt) => {
        const v = typeof opt === 'string' ? opt : opt.value;
        const text = typeof opt === 'string' ? opt : opt.label;
        const selected = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange?.(v)}
            className={cn(
              'co-press relative focus-visible:shadow-focus',
              tabs ? 'h-[34px] rounded-nav px-4 text-body-md' : 'h-6 rounded-[7px] px-2.5 text-caption',
              selected ? 'text-fg-primary' : tabs ? 'text-fg-muted hover:bg-hover' : 'text-fg-secondary hover:text-fg-primary',
            )}
          >
            {selected ? (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring}
                className={cn('absolute inset-0', tabs ? 'rounded-nav border border-line-input bg-active' : 'rounded-[7px] bg-[var(--co-alpha-white-10)]')}
              />
            ) : null}
            <span className="relative">{text}</span>
          </button>
        );
      })}
    </div>
  );
}

// Figma: 🧩 Composites / Dropdown (Default · Hover · Open). 28px trigger, raised menu with check.
export function Dropdown({value, options, onChange, label, align = 'end', className}) {
  const current = options.find((o) => (o.value ?? o) === value);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={label}
        className={cn(
          'co-press group inline-flex h-7 items-center gap-1.5 rounded-control border border-line-default bg-action-secondary pl-2.5 pr-2 text-caption text-fg-primary hover:bg-active focus-visible:shadow-focus data-[state=open]:border-line-strong data-[state=open]:bg-active',
          className,
        )}
      >
        {current?.label ?? current ?? value}
        <ChevronDown aria-hidden className="size-3.5 text-icon-secondary transition-transform duration-200 ease-out group-data-[state=open]:rotate-180" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="co-pop z-50 flex min-w-[170px] origin-[var(--radix-dropdown-menu-content-transform-origin)] flex-col gap-0.5 rounded-[10px] border border-line-default bg-surface-raised p-1 shadow-lg"
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map((o) => {
              const v = o.value ?? o;
              return (
                <DropdownMenu.RadioItem
                  key={v}
                  value={v}
                  className="flex h-[34px] cursor-pointer select-none items-center gap-2 rounded-sm px-2.5 text-body-sm text-fg-secondary outline-none transition-colors data-[highlighted]:bg-hover data-[highlighted]:text-fg-primary data-[state=checked]:text-fg-primary"
                >
                  <span className="flex-1">{o.label ?? o}</span>
                  <DropdownMenu.ItemIndicator>
                    <Check aria-hidden className="size-3.5 animate-[co-check-pop_160ms_var(--co-ease-out)]" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              );
            })}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

// Figma: 🧩 Composites / Search field (Default · Hover · Focused). 38px, r10, ⌘K hint.
export function SearchField({placeholder = 'Search leads, clients, invoices', shortcut = '⌘K', className, ...props}) {
  return (
    <label
      className={cn(
        'group flex h-[38px] items-center gap-2 rounded-nav border border-line-default bg-hover pl-3 pr-2 transition-[background-color,border-color] duration-200 ease-out hover:border-line-strong hover:bg-active focus-within:border-brand-border focus-within:bg-active',
        className,
      )}
    >
      <Search aria-hidden className="size-[18px] shrink-0 text-icon-tertiary transition-colors group-focus-within:text-icon-secondary" />
      <input
        type="search"
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-body-md text-fg-primary outline-none placeholder:text-fg-tertiary focus:placeholder:text-fg-secondary"
        {...props}
      />
      {shortcut ? <Kbd>{shortcut}</Kbd> : null}
    </label>
  );
}

// Figma: 🧩 Composites / Icon button (Default · Hover · Active). 38px square, r10, optional live dot.
export function IconButton({icon: Icon, label, dot = false, className, ...props}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'co-press group relative inline-flex size-[38px] shrink-0 items-center justify-center rounded-nav border border-[#292929] text-icon-primary hover:bg-hover focus-visible:shadow-focus active:border-line-strong active:bg-active',
        className,
      )}
      {...props}
    >
      <Icon aria-hidden className="size-[18px] transition-transform duration-300 ease-out group-hover:-rotate-12" />
      {dot ? <span aria-hidden className="co-ping absolute right-[7px] top-[7px] size-2.5 rounded-full border border-canvas bg-[var(--co-green-400)]" /> : null}
    </button>
  );
}

// Figma: 🧩 Composites / Card link (Default · Hover). Body/SM + chevron that nudges right.
export function CardLink({children = 'View', className, ...props}) {
  return (
    <a
      className={cn('group inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xs text-body-sm text-fg-secondary transition-colors hover:text-fg-primary focus-visible:shadow-focus', className)}
      {...props}
    >
      {children}
      <ChevronRight aria-hidden className="size-3.5 text-icon-secondary transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
    </a>
  );
}
