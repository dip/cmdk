import { Command } from 'cmdk'
import * as React from 'react'

/**
 * The documented nested-pages pattern: the consumer handles Escape in
 * `onKeyDown` for stepping back pages, and the Dialog only dismisses at the
 * top level.
 */
const Page = () => {
  const [open, setOpen] = React.useState(false)
  const [pages, setPages] = React.useState<string[]>([])
  const page = pages[pages.length - 1]

  React.useEffect(() => {
    setOpen(true)
  }, [])

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          if (pages.length > 0) setPages((p) => p.slice(0, -1))
          else setOpen(false)
        }
      }}
    >
      <Command.Input placeholder="Search…" />
      <Command.List>
        {!page && <Command.Item onSelect={() => setPages(['apps'])}>Load app</Command.Item>}
        {page === 'apps' && <Command.Item>Apple</Command.Item>}
      </Command.List>
    </Command.Dialog>
  )
}

export default Page
