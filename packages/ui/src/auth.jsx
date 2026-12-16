import {useRef} from 'react';
import {Info} from 'lucide-react';
import {cn} from './cn.js';
import {Logo} from './brand.jsx';
import {Divider} from './primitives.jsx';
import {SocialButton} from './SocialButton.jsx';
import portal from '../assets/auth-portal.jpg';

// Figma: 🧩 Composites / Auth header. Logo left, Help & Support right.
export function AuthHeader({helpHref = '#help'}) {
  return (
    <header className="absolute inset-x-6 top-6 z-20 flex items-center justify-between sm:inset-x-[60px] sm:top-[36px]">
      <Logo size={28} />
      <a href={helpHref} className="flex items-center gap-2 rounded-xs text-label-md text-fg-secondary transition-colors hover:text-fg-primary focus-visible:shadow-focus">
        Help &amp; Support
        <Info aria-hidden className="size-4" />
      </a>
    </header>
  );
}

function Sparkle({className}) {
  // Four-point star used where the panel hairlines cross (Figma "Subtract").
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('absolute size-6 -translate-x-1/2 -translate-y-1/2 text-[var(--co-alpha-white-8)]', className)}>
      <path fill="currentColor" d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
    </svg>
  );
}

const hLine = 'pointer-events-none absolute h-px';
const vLine = 'pointer-events-none absolute w-px';

// Figma: 🧩 Composites / Auth shell. Portal art on the left, hairline frame around the form.
export function AuthShell({children}) {
  return (
    <div className="relative isolate min-h-dvh overflow-clip bg-auth">
      <img
        src={portal}
        alt=""
        aria-hidden
        className="co-breathe pointer-events-none absolute left-0 top-[120px] hidden w-[80%] max-w-[1280px] select-none [mask-image:linear-gradient(90deg,#000_75%,transparent_99%)] lg:block"
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 h-[480px] bg-[radial-gradient(60%_60%_at_30%_100%,rgb(241_107_50/0.18),transparent)] lg:hidden" />
      <AuthHeader />
      <main className="relative z-10 flex min-h-dvh items-center justify-center px-6 py-28 lg:justify-end lg:px-[60px]">
        <div className="relative flex w-full max-w-[538px] items-center justify-center lg:translate-y-[34px] lg:min-h-[649px]">
          {/* hairline frame */}
          <div aria-hidden className="absolute inset-0 hidden lg:block">
            <span className={cn(hLine, '-left-[200px] right-[-60px] top-0 bg-[linear-gradient(90deg,transparent,var(--co-alpha-white-5)_30%,var(--co-alpha-white-5))]')} />
            <span className={cn(hLine, '-left-[200px] right-[-60px] bottom-0 bg-[linear-gradient(90deg,transparent,var(--co-alpha-white-5)_30%,var(--co-alpha-white-5))]')} />
            <span className={cn(vLine, '-top-[160px] -bottom-[100px] left-0 bg-[linear-gradient(180deg,transparent,var(--co-alpha-white-5)_25%,var(--co-alpha-white-5)_75%,transparent)]')} />
            <span className={cn(vLine, '-top-[160px] -bottom-[100px] right-0 bg-[linear-gradient(180deg,transparent,var(--co-alpha-white-5)_25%,var(--co-alpha-white-5)_75%,transparent)]')} />
            <Sparkle className="left-0 top-0" />
            <Sparkle className="left-full top-0" />
            <Sparkle className="left-0 top-full" />
            <Sparkle className="left-full top-full" />
          </div>
          <div className="relative w-full max-w-[360px]">{children}</div>
        </div>
      </main>
    </div>
  );
}

// Figma: 🧩 Composites / Auth title. Auth title + muted subtitle, 12px gap.
export function AuthTitle({title, subtitle, eyebrow}) {
  return (
    <div className="flex flex-col gap-3">
      {eyebrow}
      <h1 className="text-auth-title text-fg-primary">{title}</h1>
      {subtitle ? <p className="text-body-md text-fg-muted">{subtitle}</p> : null}
    </div>
  );
}

// Figma: 🧩 Composites / Step indicator (Step 1·2·3). Active bar 32px, others 16px.
export function StepIndicator({step, total = 3}) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Step ${step} of ${total}`}>
      {Array.from({length: total}, (_, i) => {
        const n = i + 1;
        return (
          <span
            key={n}
            aria-hidden
            className={cn('h-1 rounded-[2px] transition-all duration-300 ease-out', n === step ? 'w-8 bg-brand' : 'w-4', n < step && 'bg-brand-border', n > step && 'bg-[var(--co-alpha-white-10)]')}
          />
        );
      })}
      <span className="ml-0.5 text-caption text-fg-secondary">
        Step {step} of {total}
      </span>
    </div>
  );
}

// Figma: 🧩 Composites / Code input (Empty · Filled · Error). Six 52×56 cells.
export function CodeInput({value, onChange, length = 6, invalid = false, autoFocus = false}) {
  const refs = useRef([]);
  const digits = Array.from({length}, (_, i) => value[i] ?? '');

  const setAt = (index, char) => {
    const next = digits.slice();
    next[index] = char;
    onChange(next.join('').slice(0, length));
  };

  const handleChange = (index, e) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) return setAt(index, '');
    if (raw.length > 1) {
      onChange((digits.slice(0, index).join('') + raw).slice(0, length));
      refs.current[Math.min(index + raw.length, length - 1)]?.focus();
      return;
    }
    setAt(index, raw);
    refs.current[index + 1]?.focus();
  };

  const handleKey = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1]?.focus();
    if (e.key === 'ArrowLeft') refs.current[index - 1]?.focus();
    if (e.key === 'ArrowRight') refs.current[index + 1]?.focus();
  };

  return (
    <div className="flex gap-2" role="group" aria-label="Verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKey(i, e)}
          onFocus={(e) => e.target.select()}
          className={cn(
            'h-14 w-[52px] rounded-md border bg-input text-center text-auth-title text-fg-primary caret-brand outline-none transition-[border-color,box-shadow] focus:border-2 focus:border-line-focus',
            invalid ? 'border-error focus:border-error' : 'border-line-input',
          )}
        />
      ))}
    </div>
  );
}

// Figma: 🧩 Composites / Social sign-in. "OR" divider, provider icons, account prompt.
export function SocialSignIn({prompt, action, onGoogle, onApple}) {
  return (
    <div className="flex flex-col items-center gap-5">
      <Divider label="or" />
      <div className="flex gap-2.5">
        <SocialButton provider="google" onClick={onGoogle} />
        <SocialButton provider="apple" onClick={onApple} />
      </div>
      {prompt ? (
        <p className="flex items-center gap-1 text-body-md text-fg-secondary">
          {prompt} {action}
        </p>
      ) : null}
    </div>
  );
}
