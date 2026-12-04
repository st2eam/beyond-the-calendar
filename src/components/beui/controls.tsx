// Adapted from the beUI Button Base and Checkbox registry components.
// Upstream license is included beside this file.
import { AnimatePresence, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import * as m from 'motion/react-m'

const pressSpring = { type: 'spring', stiffness: 500, damping: 30 } as const
const easeOut = [0.23, 1, 0.32, 1] as const

export function Button({ disabled, ...props }: HTMLMotionProps<'button'>) {
  const reducedMotion = useReducedMotion()

  return (
    <m.button
      type="button"
      {...props}
      disabled={disabled}
      whileTap={reducedMotion || disabled ? undefined : { scale: 0.97 }}
      transition={pressSpring}
    />
  )
}

interface CheckboxProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  className?: string
}

export function Checkbox({ checked, onCheckedChange, label, className }: CheckboxProps) {
  const reducedMotion = useReducedMotion()

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={`beui-checkbox${className ? ` ${className}` : ''}`}
      onClick={() => onCheckedChange(!checked)}
    >
      <m.span
        className="beui-checkbox-mark"
        aria-hidden="true"
        animate={{ scale: checked && !reducedMotion ? [1, 0.92, 1] : 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.2, ease: easeOut }}
      >
        <AnimatePresence initial={false}>
          {checked && (
            <m.svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ opacity: reducedMotion ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.16, ease: easeOut }}
            >
              <m.path
                d="M5 13l4 4L19 7"
                initial={{ pathLength: reducedMotion ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reducedMotion ? 0 : 0.2, ease: easeOut }}
              />
            </m.svg>
          )}
        </AnimatePresence>
      </m.span>
      {label}
    </button>
  )
}
