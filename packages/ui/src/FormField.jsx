import {Children, cloneElement, isValidElement, useId} from 'react';
import {cn} from './cn.js';

// Figma: 🧩 Composites / Form field (Type × State). Label/MD + 6px gap + control + caption hint.
export function FormField({label, required, hint, error, className, children}) {
  const id = useId();
  const messageId = `${id}-msg`;
  const message = error || hint;
  const control = Children.only(children);
  const enhanced = isValidElement(control)
    ? cloneElement(control, {
        id: control.props.id ?? id,
        invalid: control.props.invalid ?? Boolean(error),
        required: control.props.required ?? required,
        'aria-describedby': message ? messageId : undefined,
      })
    : control;

  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={control.props?.id ?? id} className="flex items-center gap-0.5 text-label-md text-fg-label">
          {label}
          {required ? (
            <span aria-hidden className="text-fg-placeholder">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {enhanced}
      {message ? (
        <p id={messageId} role={error ? 'alert' : undefined} className={cn('text-caption', error ? 'text-error' : 'text-fg-tertiary')}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
