import { Command } from 'cmdk'
import * as React from 'react'

const Page = () => {
  return (
    <Command>
      <Command.Input />
      <Command.List>
        <Command.Empty>No results.</Command.Empty>

        <Command.Item value="Settings Account">Settings Account</Command.Item>
        <Command.Item disabled value="SMS campaigns Marketing">
          SMS campaigns Marketing
        </Command.Item>

        <Command.Group heading="Fruit">
          <Command.Item>Apple</Command.Item>
          <Command.Item>Banana</Command.Item>
          <Command.Item>Orange</Command.Item>
          <Command.Item disabled>Dragon Fruit</Command.Item>
          <Command.Item>Pear</Command.Item>
        </Command.Group>

        <Command.Item disabled>Trailing Disabled</Command.Item>
        <Command.Item>System messages</Command.Item>
        <Command.Item disabled forceMount value="Pinned">
          Pinned
        </Command.Item>
      </Command.List>
    </Command>
  )
}

export default Page
