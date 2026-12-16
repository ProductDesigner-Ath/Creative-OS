import {clsx} from 'clsx';
import {extendTailwindMerge} from 'tailwind-merge';

// Teach tailwind-merge the custom type scale so `text-body-md` and `text-fg-primary`
// are treated as different groups (size vs colour) and never cancel each other.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{text: ['display-xl', 'display-lg', 'h1', 'h2', 'h3', 'h4', 'auth-title', 'body-lg', 'body-md', 'body-sm', 'label-md', 'label-sm', 'caption', 'badge', 'button-md', 'button-sm', 'numeric-lg', 'numeric-md', 'mono-md', 'mono-sm', 'axis']}],
      shadow: [{shadow: ['xs', 'sm', 'md', 'lg', 'xl', 'card', 'input', 'bevel-primary', 'bevel-secondary', 'glow-brand', 'focus', 'focus-error', 'inner-top', 'nav-active']}],
      rounded: [{rounded: ['control', 'nav', 'card']}],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
