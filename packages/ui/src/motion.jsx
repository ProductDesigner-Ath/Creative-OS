import {useEffect, useRef} from 'react';
import {animate, motion, MotionConfig, useAnimate, useInView, useMotionValue, useTransform} from 'motion/react';

/*
 * Motion rules for Creative OS (keep it smooth):
 *  - animate transform + opacity only (GPU), never width/height/top/left
 *  - 120–600ms, ease-out curves; springs for things the hand moves (pills, toggles)
 *  - honour prefers-reduced-motion (MotionConfig reducedMotion="user" + CSS guard in theme.css)
 */
export const ease = [0.22, 1, 0.36, 1];
export const spring = {type: 'spring', stiffness: 520, damping: 38, mass: 0.8};
export const softSpring = {type: 'spring', stiffness: 260, damping: 30};

export function MotionProvider({children}) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const containerVariants = {
  hidden: {},
  show: (stagger = 0.05) => ({transition: {staggerChildren: stagger, delayChildren: 0.04}}),
};
const itemVariants = {
  hidden: {opacity: 0, y: 10},
  show: {opacity: 1, y: 0, transition: {duration: 0.45, ease}},
};

// Staggered entrance: wrap a group in <Reveal>, mark children with <Reveal.Item>.
export function Reveal({as = 'div', stagger = 0.05, className, children, ...props}) {
  const Comp = motion[as];
  return (
    <Comp variants={containerVariants} custom={stagger} initial="hidden" animate="show" className={className} {...props}>
      {children}
    </Comp>
  );
}
Reveal.Item = function RevealItem({as = 'div', className, children, ...props}) {
  const Comp = motion[as];
  return (
    <Comp variants={itemVariants} className={className} {...props}>
      {children}
    </Comp>
  );
};

// Counts a number up from 0 when it scrolls into view. format: (n) => string
export function CountUp({value, format = (n) => Math.round(n).toLocaleString('en-US'), duration = 0.9, className}) {
  const ref = useRef(null);
  const inView = useInView(ref, {once: true});
  const mv = useMotionValue(0);
  const text = useTransform(mv, (n) => format(n));
  useEffect(() => {
    if (!inView) return;
    const controls = animate(mv, value, {duration, ease});
    return () => controls.stop();
  }, [inView, value, duration, mv]);
  return (
    <motion.span ref={ref} className={className} aria-label={format(value)}>
      {text}
    </motion.span>
  );
}

// Horizontal shake for validation errors. Runs whenever `trigger` changes to a new truthy value
// (pass a counter). Animates in place, so children keep focus and state.
export function Shake({trigger, className, children}) {
  const [scope, run] = useAnimate();
  useEffect(() => {
    if (trigger) run(scope.current, {x: [0, -6, 6, -4, 4, -2, 0]}, {duration: 0.42, ease: 'easeOut'});
  }, [trigger, run, scope]);
  return (
    <div ref={scope} className={className}>
      {children}
    </div>
  );
}

export {motion, AnimatePresence} from 'motion/react';
