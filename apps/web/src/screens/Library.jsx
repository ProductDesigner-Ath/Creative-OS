import {useState} from 'react';
import {ArrowRight, Bell, Mail, Plus} from 'lucide-react';
import {
  Avatar,
  Badge,
  BarChart,
  Button,
  Card,
  CardLink,
  Checkbox,
  CodeInput,
  Divider,
  Dropdown,
  FormField,
  IconButton,
  Input,
  Logo,
  PasswordInput,
  PriorityTag,
  ProgressBar,
  Reveal,
  SearchField,
  Segmented,
  SocialButton,
  SparkBars,
  StepIndicator,
  TextLink,
} from '@ui';

const colors = [
  ['Background', ['canvas', 'sidebar', 'surface', 'surface-raised', 'surface-sunken', 'input', 'active']],
  ['Text', ['fg-primary', 'fg-secondary', 'fg-tertiary', 'fg-muted', 'fg-label', 'fg-placeholder', 'fg-disabled']],
  ['Border', ['line-subtle', 'line-default', 'line-strong', 'line-input']],
  ['Brand', ['brand', 'brand-hover', 'brand-pressed', 'brand-subtle', 'brand-text', 'brand-border']],
  ['Status', ['success', 'warning', 'error', 'info', 'success-subtle', 'warning-subtle', 'error-subtle', 'info-subtle']],
  ['Charts', ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6']],
];
const type = ['display-xl', 'display-lg', 'h1', 'h2', 'h3', 'h4', 'auth-title', 'body-lg', 'body-md', 'body-sm', 'label-md', 'label-sm', 'caption', 'badge', 'numeric-lg', 'mono-md'];
const radii = ['xs', 'sm', 'md', 'control', 'nav', 'lg', 'xl', 'card', '3xl', 'full'];
const shadows = ['xs', 'sm', 'md', 'lg', 'xl', 'card', 'bevel-primary', 'bevel-secondary', 'glow-brand', 'focus', 'focus-error'];

function Section({title, note, children}) {
  return (
    <Card className="gap-5 p-6">
      <div>
        <h2 className="text-h4 text-fg-primary">{title}</h2>
        {note ? <p className="text-body-sm text-fg-tertiary">{note}</p> : null}
      </div>
      {children}
    </Card>
  );
}
const Row = ({label, children}) => (
  <div className="flex flex-col gap-2.5">
    <span className="text-caption uppercase tracking-wider text-fg-tertiary">{label}</span>
    <div className="flex flex-wrap items-center gap-3">{children}</div>
  </div>
);

export function Library() {
  const [seg, setSeg] = useState('Month');
  const [tab, setTab] = useState('2–10');
  const [dd, setDd] = useState('Dec 2026');
  const [code, setCode] = useState('4829');

  return (
    <div className="min-h-dvh bg-app px-6 py-10">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Logo size={36} labelClassName="text-h4" />
            <span className="text-body-md text-fg-tertiary">Design system · v0.1</span>
          </div>
          <div className="flex gap-4">
            <TextLink href="#/login">Login</TextLink>
            <TextLink href="#/signup">Sign up</TextLink>
            <TextLink href="#/dashboard">Dashboard</TextLink>
          </div>
        </header>

        <Reveal className="flex flex-col gap-6" stagger={0.05}>
          <Section title="Color" note="Semantic tokens from Figma › Color (Dark). Utilities: bg-*, text-fg-*, border-line-*.">
            {colors.map(([group, names]) => (
              <Row key={group} label={group}>
                {names.map((n) => (
                  <div key={n} className="flex w-[118px] flex-col gap-1.5">
                    <span className={`bg-${n} h-12 rounded-md border border-line-default`} />
                    <span className="truncate font-mono text-mono-sm text-fg-secondary">{n}</span>
                  </div>
                ))}
              </Row>
            ))}
          </Section>

          <Section title="Typography" note="Geist / Geist Mono. Utilities: text-{style}.">
            <div className="flex flex-col gap-3">
              {type.map((t) => (
                <div key={t} className="flex items-baseline gap-6 border-b border-line-subtle pb-3 last:border-0">
                  <span className="w-28 shrink-0 font-mono text-mono-sm text-fg-tertiary">{t}</span>
                  <span className={`text-${t} ${t.startsWith('mono') ? 'font-mono' : ''} truncate text-fg-primary`}>Win clients on autopilot</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Radius & elevation">
            <Row label="Radius">
              {radii.map((r) => (
                <div key={r} className="flex flex-col items-center gap-1.5">
                  <span className={`rounded-${r} size-14 border border-line-strong bg-surface-raised`} />
                  <span className="font-mono text-mono-sm text-fg-tertiary">{r}</span>
                </div>
              ))}
            </Row>
            <Row label="Shadow">
              {shadows.map((s) => (
                <div key={s} className="flex flex-col items-center gap-2">
                  <span className={`shadow-${s} size-16 rounded-lg bg-surface-raised`} />
                  <span className="font-mono text-mono-sm text-fg-tertiary">{s}</span>
                </div>
              ))}
            </Row>
          </Section>

          <Section title="Buttons" note="Press dips 3%, solid styles get a shine sweep, trailing icons nudge on hover.">
            {['primary', 'secondary', 'brand', 'ghost', 'destructive'].map((v) => (
              <Row key={v} label={v}>
                <Button variant={v} leadingIcon={Plus}>Button</Button>
                <Button variant={v} trailingIcon={ArrowRight}>Continue</Button>
                <Button variant={v} loading>Saving</Button>
                <Button variant={v} disabled>Disabled</Button>
                <Button variant={v} size="sm">Small</Button>
              </Row>
            ))}
            <Row label="Social & icon">
              <SocialButton provider="google" />
              <SocialButton provider="apple" />
              <SocialButton provider="google" layout="full" className="w-[280px]" />
              <IconButton icon={Bell} label="Notifications" dot />
            </Row>
          </Section>

          <Section title="Form controls">
            <div className="grid gap-5 md:grid-cols-2">
              <FormField label="Work email" required>
                <Input leadingIcon={Mail} placeholder="name@company.com" />
              </FormField>
              <FormField label="Work email" required error="Enter a valid work email.">
                <Input leadingIcon={Mail} defaultValue="ath@satavue" />
              </FormField>
              <FormField label="Password" required hint="At least 8 characters.">
                <PasswordInput defaultValue="Satavue#2027" />
              </FormField>
              <FormField label="Disabled">
                <Input disabled defaultValue="ath@satavue.com" />
              </FormField>
            </div>
            <Row label="Checkbox">
              <Checkbox label="Remember me" />
              <Checkbox label="Checked" defaultChecked />
              <Checkbox label="Indeterminate" indeterminate />
              <Checkbox label="Disabled" disabled />
            </Row>
            <Row label="Segmented · tabs · dropdown · search">
              <Segmented label="Period" options={['Month', 'Quarter', 'Custom']} value={seg} onChange={setSeg} />
              <Segmented variant="tabs" label="Team size" options={['Just me', '2–10', '11–50', '50+']} value={tab} onChange={setTab} />
              <Dropdown label="Month" value={dd} onChange={setDd} options={['Dec 2026', 'Nov 2026', 'Oct 2026']} />
              <SearchField className="w-[300px]" />
            </Row>
            <Row label="Code input · step indicator">
              <CodeInput value={code} onChange={setCode} />
              <div className="flex flex-col gap-3">
                <StepIndicator step={1} />
                <StepIndicator step={2} />
                <StepIndicator step={3} />
              </div>
            </Row>
          </Section>

          <Section title="Display">
            <Row label="Badge">
              {['neutral', 'brand', 'success', 'warning', 'error', 'info'].map((t) => (
                <Badge key={t} tone={t}>{t}</Badge>
              ))}
              <PriorityTag level="high" />
              <PriorityTag level="medium" />
              <PriorityTag level="low" />
            </Row>
            <Row label="Avatar">
              <Avatar size="xs" initials="AK" />
              <Avatar size="sm" initials="AK" />
              <Avatar size="md" initials="AK" />
              <Avatar size="lg" initials="AK" />
              <Avatar size="lg" />
            </Row>
            <Row label="Divider · link · card link">
              <Divider label="or" className="w-[280px]" />
              <TextLink href="#">Forgot password?</TextLink>
              <CardLink href="#">Detail View</CardLink>
            </Row>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="flex flex-col gap-3">
                <ProgressBar value={68} tone="danger" />
                <ProgressBar value={45} />
              </div>
              <SparkBars values={[3, 5, 4, 6, 2, 7, 5, 4, 8, 6, 3, 9, 7, 5, 10, 6, 4, 8, 11, 9]} height={56} />
            </div>
            <BarChart data={['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((label, i) => ({label, value: [8, 7, 9, 9, 10, 12][i]}))} current="Dec" format={(v) => `$${v}k`} className="max-w-[320px]" />
          </Section>
        </Reveal>
      </div>
    </div>
  );
}
