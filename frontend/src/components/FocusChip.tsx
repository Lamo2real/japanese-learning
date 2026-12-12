import { Blocks, Ear, Eye, Mic, PenLine, Shuffle } from 'lucide-react'
import { FOCUS, type Focus } from '../focus'

const ICON = { see: Eye, hear: Ear, write: PenLine, build: Blocks, speak: Mic, mix: Shuffle }

/** A small label for what a lesson trains: Reading, Listening, Writing... */
export default function FocusChip({ focus, prefix }: { focus: Focus; prefix?: string }) {
  const Icon = ICON[focus]
  return (
    <span className={`focus-chip focus-${focus}`} title={FOCUS[focus].blurb}>
      <Icon size={14} aria-hidden="true" />{prefix}{FOCUS[focus].label}
    </span>
  )
}
