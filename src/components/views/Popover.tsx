import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../../lib/format'

/** Click-to-open panel anchored under its trigger; closes on outside click or Escape. */
export function Popover({
  trigger,
  children,
  align = 'left',
  width = 'w-[min(420px,calc(100vw-2rem))]',
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  align?: 'left' | 'right'
  width?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const close = () => setOpen(false)
  return (
    <div className="relative" ref={ref}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div className={cx('pop-in absolute z-40 mt-2 rounded-xl border border-line bg-surface p-4 shadow-pop', align === 'right' ? 'right-0' : 'left-0', width)}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}
