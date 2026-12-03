import { Command } from 'cmdk'
import * as React from 'react'
import { createPortal } from 'react-dom'

const Page = () => {
  const [open, setOpen] = React.useState(false)
  const [subOpen, setSubOpen] = React.useState(false)
  const [subExiting, setSubExiting] = React.useState(false)
  const [unrelatedOpen, setUnrelatedOpen] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const popoverRef = React.useRef<HTMLDivElement | null>(null)
  const unrelatedRef = React.useRef<HTMLDivElement | null>(null)
  const subPrevOpenRef = React.useRef(subOpen)

  React.useEffect(() => {
    setOpen(true)
    // The unrelated popover can be pre-opened for tests via a query param,
    // because the Dialog's overlay would block clicking its trigger
    if (new URLSearchParams(window.location.search).get('unrelated') === 'true') {
      setUnrelatedOpen(true)
    }
  }, [])

  // The nested popover closes itself on Escape, like a submenu would
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSubOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // Keep the nested popover mounted while its exit animation plays
  if (subPrevOpenRef.current !== subOpen) {
    subPrevOpenRef.current = subOpen
    setSubExiting(!subOpen)
  }

  React.useLayoutEffect(() => {
    const element = popoverRef.current
    if (!element || !subOpen) return
    if (!element.matches(':popover-open')) element.showPopover()
  }, [subOpen])

  React.useEffect(() => {
    if (subOpen || !subExiting) return
    const element = popoverRef.current
    if (!element) {
      setSubExiting(false)
      return
    }

    const finish = () => {
      if (element.matches(':popover-open')) element.hidePopover()
      setSubExiting(false)
    }

    const duration = (parseFloat(getComputedStyle(element).animationDuration) || 0) * 1000
    if (duration > 0) {
      element.addEventListener('animationend', finish, { once: true })
      const timer = setTimeout(finish, duration + 50)
      return () => {
        element.removeEventListener('animationend', finish)
        clearTimeout(timer)
      }
    }
    finish()
  }, [subOpen, subExiting])

  // The unrelated popover lives outside of the Dialog, on the page itself
  React.useLayoutEffect(() => {
    const element = unrelatedRef.current
    if (!element) return
    if (unrelatedOpen) {
      element.showPopover()
    } else if (element.matches(':popover-open')) {
      element.hidePopover()
    }
  }, [unrelatedOpen])

  // Close the nested popover when clicking outside of it
  React.useEffect(() => {
    if (!subOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const element = popoverRef.current
      const trigger = triggerRef.current
      if (!element || !trigger) return
      if (element.contains(event.target as Node) || trigger.contains(event.target as Node)) return
      setSubOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [subOpen])

  return (
    <>
      <Command.Dialog open={open} onOpenChange={setOpen}>
        <Command.Input placeholder="Search…" />
        <Command.List>
          <Command.Item>Apple</Command.Item>
          <Command.Item>Banana</Command.Item>
          <button
            ref={triggerRef}
            data-testid="nested-trigger"
            onClick={() => setSubOpen(true)}
            aria-expanded={subOpen}
          >
            Actions
          </button>
        </Command.List>
        {(subOpen || subExiting) && (
          <div
            ref={popoverRef}
            data-testid="nested-popover"
            data-state={subExiting ? 'closed' : 'open'}
            {...({ popover: 'manual' } as any)}
            style={{
              position: 'fixed',
              inset: 'auto',
              left: 100,
              top: 100,
              background: 'white',
              border: '1px solid black',
              padding: 8,
            }}
          >
            <div role="menu" data-testid="nested-menu">
              <div role="menuitem">Open Application</div>
              <div role="menuitem">Show in Finder</div>
            </div>
          </div>
        )}
      </Command.Dialog>
      {/* A popover elsewhere on the page, unrelated to the Dialog */}
      <button data-testid="unrelated-trigger" onClick={() => setUnrelatedOpen((o) => !o)}>
        Toggle unrelated popover
      </button>
      {unrelatedOpen &&
        createPortal(
          <div
            ref={unrelatedRef}
            data-testid="unrelated-popover"
            {...({ popover: 'manual' } as any)}
            style={{
              position: 'fixed',
              inset: 'auto',
              left: 12,
              bottom: 12,
              background: 'white',
              border: '1px solid black',
              padding: 8,
            }}
          >
            Unrelated
          </div>,
          document.body,
        )}
    </>
  )
}

export default Page
