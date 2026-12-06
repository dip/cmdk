import { Command } from 'cmdk'
import * as React from 'react'

const Page = () => {
  return (
    <React.StrictMode>
      <Command>
        <Command.Input placeholder="Search…" />
        <Command.List>
          <Command.Item>Item</Command.Item>
          <Command.Item value="xxx">Value</Command.Item>
        </Command.List>
      </Command>
    </React.StrictMode>
  )
}

export default Page
