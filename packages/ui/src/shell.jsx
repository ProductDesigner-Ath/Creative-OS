import {useState} from 'react';
import {DropdownMenu} from 'radix-ui';
import {ChevronRight, ChevronsUpDown, PanelLeft} from 'lucide-react';
import {cn} from './cn.js';
import {Logo} from './brand.jsx';
import {motion, spring} from './motion.jsx';

/*
 * Figma: 🧩 Composites / Sidebar (Page=…), Nav row, Sub row, Profile.
 * items: [{id, label, icon, count?, children?: [{id, label}]}, … , 'divider', …]
 */
export function Sidebar({items, activeId, onNavigate, profile, collapsed = false, onToggleCollapsed, className}) {
  const [open, setOpen] = useState(() => new Set(items.filter((i) => i.children?.some((c) => c.id === activeId)).map((i) => i.id)));
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className={cn(
        'group/sidebar flex h-full shrink-0 flex-col justify-between overflow-hidden px-4 pb-4 pt-[22px] transition-[width] duration-300 ease-out',
        collapsed ? 'w-[76px]' : 'w-(--co-sidebar-width)',
        className,
      )}
    >
      <nav aria-label="Primary" className="flex min-h-0 flex-col gap-0.5">
        <div className="mb-1.5 flex h-[50px] items-center gap-3 border-b border-[#1e1e1e] px-1 pb-3.5">
          <span className={cn('transition-opacity duration-200', collapsed && 'group-hover/sidebar:opacity-0')}>
            <Logo type="tile" size={36} />
          </span>
          <span className={cn('flex-1 truncate text-h4 text-fg-primary transition-opacity duration-200', collapsed && 'opacity-0')}>Creative OS</span>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className={cn(
              'co-press flex size-9 shrink-0 items-center justify-center rounded-nav text-icon-secondary hover:bg-hover hover:text-fg-primary focus-visible:shadow-focus',
              collapsed && 'absolute left-[20px] opacity-0 group-hover/sidebar:opacity-100 focus-visible:opacity-100',
            )}
          >
            <PanelLeft className="size-[18px]" />
          </button>
        </div>
        <div className="co-scroll -mx-1 flex flex-col gap-0.5 overflow-y-auto px-1">
          {items.map((item, i) =>
            item === 'divider' ? (
              <div key={`d${i}`} className="my-1.5 h-px shrink-0 bg-line-default" />
            ) : (
              <NavRow
                key={item.id}
                item={item}
                activeId={activeId}
                expanded={open.has(item.id)}
                collapsed={collapsed}
                onToggle={() => toggle(item.id)}
                onNavigate={onNavigate}
              />
            ),
          )}
        </div>
      </nav>
      {profile ? <ProfileMenu {...profile} collapsed={collapsed} /> : null}
    </aside>
  );
}

function ActivePill() {
  return <motion.span layoutId="co-nav-active" transition={spring} className="absolute inset-0 rounded-nav bg-active shadow-inner-top" />;
}

export function NavRow({item, activeId, expanded, collapsed, onToggle, onNavigate}) {
  const {id, label, icon: Icon, count, children} = item;
  const active = activeId === id;
  const childActive = children?.some((c) => c.id === activeId);
  const rowClass = cn(
    'co-press group relative flex h-11 w-full items-center gap-3 rounded-nav px-3 text-left text-body-lg outline-none focus-visible:shadow-focus',
    active ? 'text-fg-primary' : 'text-fg-nav hover:bg-hover hover:text-fg-nav-hover',
    (expanded || childActive) && !active && 'text-fg-nav-hover',
  );
  const content = (
    <>
      {active ? <ActivePill /> : null}
      <Icon aria-hidden className="relative size-[22px] shrink-0 transition-transform duration-200 ease-out group-hover:scale-105" strokeWidth={1.75} />
      <span className={cn('relative flex-1 truncate transition-opacity duration-200', collapsed && 'opacity-0')}>{label}</span>
      {count != null && !collapsed ? (
        <span className="relative inline-flex size-5 items-center justify-center rounded-full bg-active text-caption text-fg-secondary">{count}</span>
      ) : null}
      {children && !collapsed ? (
        <ChevronRight aria-hidden className={cn('relative size-[18px] text-icon-secondary transition-transform duration-200 ease-out', expanded && 'rotate-90')} />
      ) : null}
    </>
  );

  if (!children) {
    return (
      <a href={`#/${id}`} aria-current={active ? 'page' : undefined} title={collapsed ? label : undefined} onClick={() => onNavigate?.(id)} className={rowClass}>
        {content}
      </a>
    );
  }
  return (
    <div>
      <button type="button" aria-expanded={expanded} title={collapsed ? label : undefined} onClick={onToggle} className={rowClass}>
        {content}
      </button>
      <div className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-out', expanded && !collapsed ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
        <div className="overflow-hidden" inert={!expanded || collapsed}>
          <div className="ml-[23px] flex flex-col gap-0.5 border-l border-line-default py-1 pl-3">
            {children.map((c) => {
              const on = c.id === activeId;
              return (
                <a
                  key={c.id}
                  href={`#/${c.id}`}
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onNavigate?.(c.id)}
                  className={cn('co-press relative flex h-10 items-center rounded-nav px-3 text-body-lg outline-none focus-visible:shadow-focus', on ? 'text-fg-primary' : 'text-fg-nav hover:bg-hover hover:text-fg-nav-hover')}
                >
                  {on ? <ActivePill /> : null}
                  <span className="relative">{c.label}</span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// Figma: 🧩 Composites / Profile (Closed · Open). Workspace card that opens an account menu upward.
export function ProfileMenu({name, role, avatar, menu = [], collapsed}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'co-press group flex h-[46px] w-full items-center gap-[7px] rounded-nav border border-[#333232] bg-[linear-gradient(180deg,#202020,#111113)] py-1.5 pl-1.5 pr-3.5 text-left outline-none hover:border-line-strong focus-visible:shadow-focus data-[state=open]:border-line-strong',
        )}
      >
        <img src={avatar} alt="" className="size-[33px] shrink-0 rounded-sm object-cover" />
        <span className={cn('flex min-w-0 flex-1 flex-col transition-opacity duration-200', collapsed && 'opacity-0')}>
          <span className="truncate text-body-md text-[#cacaca]">{name}</span>
          <span className="truncate text-caption text-fg-secondary">{role}</span>
        </span>
        <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-icon-secondary" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          align="start"
          sideOffset={8}
          className="co-pop z-50 flex w-[224px] origin-[var(--radix-dropdown-menu-content-transform-origin)] flex-col gap-0.5 rounded-lg border border-line-default bg-surface-raised p-1.5 shadow-lg"
        >
          <DropdownMenu.Label className="flex flex-col gap-0.5 px-2.5 py-2">
            <span className="text-label-md text-fg-primary">{name}</span>
            <span className="text-caption text-fg-secondary">{role.split(' · ').reverse().join(' · ')} workspace</span>
          </DropdownMenu.Label>
          {menu.map((m, i) =>
            m === 'divider' ? (
              <DropdownMenu.Separator key={`s${i}`} className="my-0.5 h-px bg-line-default" />
            ) : (
              <DropdownMenu.Item
                key={m.label}
                onSelect={m.onSelect}
                className={cn(
                  'group flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-body-md outline-none transition-colors data-[highlighted]:bg-hover',
                  m.danger ? 'text-error' : 'text-fg-primary',
                )}
              >
                <m.icon aria-hidden className={cn('size-[18px] transition-transform duration-200 group-data-[highlighted]:translate-x-0.5', m.danger ? 'text-error' : 'text-icon-secondary')} />
                {m.label}
              </DropdownMenu.Item>
            ),
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

// Figma: 🧩 Composites / Global header. Greeting + summary on the left, actions on the right.
export function GlobalHeader({title, subtitle, actions}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-h3 text-[#eeeeee]">{title}</h1>
        {subtitle ? <p className="text-body-md text-[var(--co-neutral-400)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}
