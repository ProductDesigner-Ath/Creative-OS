import {cn} from './cn.js';
import {AppleIcon, GoogleIcon} from './brand.jsx';

const providers = {
  google: {label: 'Continue with Google', Icon: GoogleIcon},
  apple: {label: 'Continue with Apple', Icon: AppleIcon},
};

// Figma: ⚛️ Atoms / Social sign-in button (Layout Icon·Full × Provider × State).
export function SocialButton({provider, layout = 'icon', className, disabled, ...props}) {
  const {label, Icon} = providers[provider];
  return (
    <button
      type="button"
      data-accent-hover="true"
      aria-label={layout === 'icon' ? label : undefined}
      disabled={disabled}
      className={cn(
        'co-bevel co-press inline-flex h-10 items-center justify-center gap-2.5 rounded-full bg-action-secondary text-button-md text-fg-primary shadow-bevel-secondary hover:bg-action-secondary-hover focus-visible:bg-action-secondary-focus disabled:pointer-events-none disabled:bg-action-secondary-disabled disabled:text-fg-disabled disabled:[&_svg]:opacity-40',
        layout === 'icon' ? 'w-10' : 'w-full px-4',
        className,
      )}
      {...props}
    >
      <Icon />
      {layout === 'full' ? <span>{label}</span> : null}
    </button>
  );
}
