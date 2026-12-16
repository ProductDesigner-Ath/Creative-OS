import {useState} from 'react';
import {ChevronRight} from 'lucide-react';
import {AuthShell, AuthTitle, Button, Checkbox, FormField, Input, PasswordInput, Reveal, Shake, SocialSignIn, TextLink} from '@ui';
import {go} from '../router.js';

const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Figma: Build - Sign up & login / Login, Login — wrong password.
// No auth backend is wired yet: any valid email + a password of 8+ characters signs in.
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!emailOk(email)) next.email = 'Enter a valid work email.';
    if (password.length < 8) next.password = 'That password doesn’t match. Try again or reset it.';
    setErrors(next);
    if (Object.keys(next).length) return setAttempt((n) => n + 1);
    setLoading(true);
    setTimeout(() => go('dashboard'), 700);
  };

  return (
    <AuthShell>
      <Reveal as="form" noValidate onSubmit={submit} className="flex flex-col gap-6" stagger={0.06}>
        <Reveal.Item>
          <AuthTitle title="Welcome back" subtitle="Log in to see today’s replies, meetings and drafts waiting for you." />
        </Reveal.Item>
        <Reveal.Item>
          <Shake trigger={attempt} className="flex flex-col gap-4">
            <FormField label="Work email" required error={errors.email}>
              <Input type="email" autoComplete="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </FormField>
            <FormField label="Password" required error={errors.password}>
              <PasswordInput placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </FormField>
            <div className="flex items-center justify-between">
              <Checkbox label="Remember for 30 days" />
              <TextLink href="#/login">Forgot password?</TextLink>
            </div>
          </Shake>
        </Reveal.Item>
        <Reveal.Item>
          <Button type="submit" block loading={loading} trailingIcon={ChevronRight}>
            Log in
          </Button>
        </Reveal.Item>
        <Reveal.Item>
          <SocialSignIn prompt="Don’t have an account?" action={<TextLink href="#/signup">Sign up</TextLink>} />
        </Reveal.Item>
      </Reveal>
    </AuthShell>
  );
}
