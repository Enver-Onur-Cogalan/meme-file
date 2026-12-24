import { ChevronRight } from 'lucide-react'
import { motion, type HTMLMotionProps } from 'motion/react'
import { spring, useFeel } from '../lib/motion'
import type { ChipSection } from '../lib/chipGroups'

interface Props extends HTMLMotionProps<'button'> {
  section: ChipSection
  dragging: boolean
  /** Sürüklenen chip bırakılırsa bu gruba girecek. */
  dropTarget: boolean
}

/** Grup başlığı. Malzemesi (bant, hologram, plaka, 98 başlığı) app.css'te temaya göre değişir. */
export function ChipGroupHeader({
  section,
  dragging,
  dropTarget,
  ...rest
}: Props): React.JSX.Element {
  const feel = useFeel()
  return (
    <motion.button
      layout="position"
      aria-expanded={section.open}
      data-drop={dropTarget || undefined}
      data-dragging={dragging || undefined}
      animate={{ scale: dragging || dropTarget ? 1.04 : 1 }}
      whileTap={{ scale: feel.press }}
      transition={spring}
      className="chip-group"
      {...rest}
    >
      <motion.span
        className="chip-group-arrow"
        initial={false}
        animate={{ rotate: section.open ? 90 : 0 }}
        transition={spring}
      >
        <ChevronRight size={15} strokeWidth={3} />
      </motion.span>
      <span className="chip-group-box" aria-hidden>
        {section.open ? '−' : '+'}
      </span>
      <span className="min-w-0 grow truncate text-left">{section.name}</span>
      <span className="chip-group-count">{section.total}</span>
    </motion.button>
  )
}
