import {useEffect, useState} from 'react';
import {ChevronRight, CircleCheck} from 'lucide-react';
import {
  AnimatePresence,
  AuthShell,
  AuthTitle,
  Button,
  CodeInput,
  FormField,
  Input,
  PasswordInput,
  Segmented,
  Shake,
  SocialSignIn,
  StepIndicator,
  TextLink,
  cn,
  ease,
  motion,
} from '@ui';
import {go} from '../router.js';

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const rules = [
  {label: 'At least 8 characters', test: (p) => p.length >= 8},
  {label: 'One number', test: (p) => /\d/.test(p)},
  {label: 'One symbol (!@#$)', test: (p) => /[^A-Za-z0-9]/.test(p)},
];

// Figma: Build - Sign up & login / Sign up 1–4 (Details → Password → Verify email → Workspace).
export function Signup() {
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState({first: '', last: '', email: '', password: '', confirm: '', code: '', agency: '', website: '', team: '2–10'});
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e?.target ? e.target.value : e}));
  const move = (to) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
  };

  return (
    <AuthShell>
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={step}
          custom={dir}
          variants={{
            enter: (d) => ({opacity: 0, x: 24 * d}),
            center: {opacity: 1, x: 0},
            exit: (d) => ({opacity: 0, x: -24 * d}),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{duration: 0.32, ease}}
        >
          {step === 1 && <Details form={form} set={set} next={() => move(2)} />}
          {step === 2 && <Password form={form} set={set} back={() => move(1)} next={() => move(3)} />}
          {step === 3 && <Verify form={form} set={set} restart={() => move(1)} next={() => move(4)} />}
          {step === 4 && <Workspace form={form} set={set} />}
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
}

function Details({form, set, next}) {
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.first.trim()) err.first = 'Required';
    if (!form.last.trim()) err.last = 'Required';
    if (!emailOk(form.email)) err.email = 'Enter a valid work email.';
    setErrors(err);
    if (Object.keys(err).length) return setAttempt((n) => n + 1);
    next();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <AuthTitle eyebrow={<StepIndicator step={1} />} title="Create your workspace" subtitle="Start free. AI finds and drafts, you review and send." />
      <Shake trigger={attempt} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-5">
          <FormField label="First name" required error={errors.first}>
            <Input autoComplete="given-name" value={form.first} onChange={set('first')} autoFocus />
          </FormField>
          <FormField label="Last name" required error={errors.last}>
            <Input autoComplete="family-name" value={form.last} onChange={set('last')} />
          </FormField>
        </div>
        <FormField label="Work email" required error={errors.email}>
          <Input type="email" autoComplete="email" placeholder="name@company.com" value={form.email} onChange={set('email')} />
        </FormField>
      </Shake>
      <Button type="submit" block trailingIcon={ChevronRight}>
        Continue
      </Button>
      <SocialSignIn prompt="Already have an account?" action={<TextLink href="#/login">Log in</TextLink>} />
    </form>
  );
}

function Password({form, set, back, next}) {
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!rules.every((r) => r.test(form.password))) err.password = 'Your password needs all three of the checks below.';
    else if (form.confirm !== form.password) err.confirm = 'Passwords don’t match.';
    setErrors(err);
    if (Object.keys(err).length) return setAttempt((n) => n + 1);
    next();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <AuthTitle eyebrow={<StepIndicator step={2} />} title="Set a password" subtitle={`You’ll use this with ${form.email || 'your work email'}.`} />
      <Shake trigger={attempt} className="flex flex-col gap-4">
        <FormField label="Password" required error={errors.password}>
          <PasswordInput autoComplete="new-password" value={form.password} onChange={set('password')} autoFocus />
        </FormField>
        <FormField label="Confirm password" required error={errors.confirm}>
          <PasswordInput autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
        </FormField>
        <ul className="flex flex-col gap-2 pt-1">
          {rules.map((r) => {
            const ok = r.test(form.password);
            return (
              <li key={r.label} className={cn('flex items-center gap-2 text-caption transition-colors duration-200', ok ? 'text-fg-secondary' : 'text-fg-tertiary')}>
                <motion.span animate={{scale: ok ? [1, 1.25, 1] : 1}} transition={{duration: 0.3}} className="inline-flex">
                  <CircleCheck aria-hidden className={cn('size-4 transition-colors duration-200', ok ? 'text-success' : 'text-icon-tertiary')} />
                </motion.span>
                {r.label}
                <span className="sr-only">{ok ? ' — done' : ' — missing'}</span>
              </li>
            );
          })}
        </ul>
      </Shake>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={back}>
          Go back
        </Button>
        <Button type="submit" trailingIcon={ChevronRight}>
          Create account
        </Button>
      </div>
      <SocialSignIn prompt="Already have an account?" action={<TextLink href="#/login">Log in</TextLink>} />
    </form>
  );
}

function useCountdown(seconds) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, () => setLeft(seconds)];
}

function Verify({form, set, restart, next}) {
  const [left, reset] = useCountdown(132);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const submit = (e) => {
    e.preventDefault();
    const bad = form.code.length !== 6;
    setError(bad);
    if (bad) return setAttempt((n) => n + 1);
    next();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <AuthTitle eyebrow={<StepIndicator step={3} />} title="Check your inbox" subtitle={`We sent a 6-digit code to ${form.email || 'your email'}. It expires in 10 minutes.`} />
      <Shake trigger={attempt} className="flex flex-col gap-2">
        <CodeInput value={form.code} onChange={(v) => { set('code')(v); setError(false); }} invalid={error} autoFocus />
        {error ? <p role="alert" className="text-caption text-error">Enter all 6 digits from the email.</p> : null}
      </Shake>
      <Button type="submit" block trailingIcon={ChevronRight}>
        Verify email
      </Button>
      <p className="text-center text-body-md text-fg-secondary">
        Didn’t get it?{' '}
        {left > 0 ? (
          <span className="text-label-md tabular-nums text-fg-primary">
            Resend in {mm}:{ss}
          </span>
        ) : (
          <TextLink as="button" type="button" onClick={reset}>
            Resend code
          </TextLink>
        )}
      </p>
      <TextLink as="button" type="button" onClick={restart} className="self-center text-body-md text-fg-secondary">
        Use a different email
      </TextLink>
    </form>
  );
}

function Workspace({form, set}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!form.agency.trim()) return setError('Give your agency a name.');
    setLoading(true);
    setTimeout(() => go('dashboard'), 700);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <AuthTitle title="Set up your agency" subtitle="This names your workspace. You can change it later in Settings." />
      <div className="flex flex-col gap-4">
        <FormField label="Agency name" required error={error}>
          <Input value={form.agency} onChange={(e) => { set('agency')(e); setError(''); }} autoFocus />
        </FormField>
        <FormField label="Website" required>
          <Input inputMode="url" placeholder="youragency.com" value={form.website} onChange={set('website')} />
        </FormField>
        <div className="flex flex-col gap-1.5">
          <span className="text-label-md text-fg-label">Team size</span>
          <Segmented variant="tabs" label="Team size" options={['Just me', '2–10', '11–50', '50+']} value={form.team} onChange={set('team')} />
        </div>
      </div>
      <Button type="submit" block loading={loading} trailingIcon={ChevronRight}>
        Enter Creative OS
      </Button>
    </form>
  );
}
