import {useState} from 'react';
import {Eye, EyeOff} from 'lucide-react';
import {cn} from './cn.js';

// Figma: ⚛️ Atoms / Input (Default · Filled · Focused · Error · Disabled). 40px, r8, 12px inset.
const shell =
  'group/input flex h-10 w-full items-center gap-2 rounded-md border border-line-input bg-input px-3 shadow-input transition-[border-color,box-shadow,background-color] duration-200 ease-out hover:border-line-highlight focus-within:border-line-strong focus-within:shadow-[0_0_0_1px_var(--co-border-focus)] has-[input:disabled]:cursor-not-allowed';
const invalidShell = 'border-error focus-within:border-error focus-within:shadow-focus-error';
const field =
  'peer h-full min-w-0 flex-1 bg-transparent text-body-md text-fg-primary outline-none placeholder:text-fg-placeholder disabled:text-fg-disabled disabled:placeholder:text-fg-disabled';
const adornment =
  'flex size-4 shrink-0 items-center justify-center text-icon-tertiary transition-colors duration-150 group-focus-within/input:text-icon-secondary [&_svg]:size-4';

export function Input({leadingIcon: Leading, trailing, invalid, className, inputClassName, ...props}) {
  return (
    <div className={cn(shell, invalid && invalidShell, className)}>
      {Leading ? (
        <span className={adornment} aria-hidden>
          <Leading />
        </span>
      ) : null}
      <input aria-invalid={invalid || undefined} className={cn(field, inputClassName)} {...props} />
      {trailing ? <span className={adornment}>{trailing}</span> : null}
    </div>
  );
}

// Figma: ⚛️ Atoms / Password input (Visibility × State).
export function PasswordInput({defaultVisible = false, ...props}) {
  const [visible, setVisible] = useState(defaultVisible);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Input
      type={visible ? 'text' : 'password'}
      autoComplete="current-password"
      {...props}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="co-press rounded-xs text-icon-tertiary hover:text-fg-primary focus-visible:shadow-focus"
        >
          <Icon className="size-4" />
        </button>
      }
    />
  );
}
