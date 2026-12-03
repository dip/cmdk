'use client'

import { createPortal } from 'react-dom'
import * as React from 'react'
import { commandScore } from './command-score'

type Children = { children?: React.ReactNode }
type DivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>

type LoadingProps = Children &
  DivProps & {
    /** Estimated progress of loading asynchronous options. */
    progress?: number
    /**
     * Accessible label for this loading progressbar. Not shown visibly.
     */
    label?: string
  }

type EmptyProps = Children & DivProps & {}
type SeparatorProps = DivProps & {
  /** Whether this separator should always be rendered. Useful if you disable automatic filtering. */
  alwaysRender?: boolean
}
type DialogProps = CommandProps & {
  /** Whether the Dialog is open. */
  open?: boolean
  /** Event handler called when the Dialog is opened or closed. */
  onOpenChange?: (open: boolean) => void
  /** Provide a className to the Dialog overlay. */
  overlayClassName?: string
  /** Provide a className to the Dialog content. */
  contentClassName?: string
  /**
   * Provide a custom element the Dialog should render into.
   * By default the Dialog is rendered in place and elevated to the top layer
   * by the [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API),
   * so a portal is rarely needed.
   */
  container?: HTMLElement
}
type ListProps = Children &
  DivProps & {
    /**
     * Accessible label for this List of suggestions. Not shown visibly.
     */
    label?: string
  }
type ItemProps = Children &
  Omit<DivProps, 'disabled' | 'onSelect' | 'value'> & {
    /** Whether this item is currently disabled. */
    disabled?: boolean
    /** Event handler for when this item is selected, either via click or keyboard selection. */
    onSelect?: (value: string) => void
    /**
     * A unique value for this item.
     * If no value is provided, it will be inferred from `children` or the rendered `textContent`. If your `textContent` changes between renders, you _must_ provide a stable, unique `value`.
     */
    value?: string
    /** Optional keywords to match against when filtering. */
    keywords?: string[]
    /** Whether this item is forcibly rendered regardless of filtering. */
    forceMount?: boolean
  }
type GroupProps = Children &
  Omit<DivProps, 'heading' | 'value'> & {
    /** Optional heading to render for this group. */
    heading?: React.ReactNode
    /** If no heading is provided, you must provide a value that is unique for this group. */
    value?: string
    /** Whether this group is forcibly rendered regardless of filtering. */
    forceMount?: boolean
  }
type InputProps = Omit<React.ComponentPropsWithoutRef<typeof Primitive.input>, 'value' | 'onChange' | 'type'> & {
  /**
   * Optional controlled state for the value of the search input.
   */
  value?: string
  /**
   * Event handler called when the search value changes.
   */
  onValueChange?: (search: string) => void
}
type CommandFilter = (value: string, search: string, keywords?: string[]) => number
type CommandProps = Children &
  DivProps & {
    /**
     * Accessible label for this command menu. Not shown visibly.
     */
    label?: string
    /**
     * Optionally set to `false` to turn off the automatic filtering and sorting.
     * If `false`, you must conditionally render valid items based on the search query yourself.
     */
    shouldFilter?: boolean
    /**
     * Custom filter function for whether each command menu item should matches the given search query.
     * It should return a number between 0 and 1, with 1 being the best match and 0 being hidden entirely.
     * By default, uses the `command-score` library.
     */
    filter?: CommandFilter
    /**
     * Optional default item value when it is initially rendered.
     */
    defaultValue?: string
    /**
     * Optional controlled state of the selected command menu item.
     */
    value?: string
    /**
     * Event handler called when the selected item of the menu changes.
     */
    onValueChange?: (value: string) => void
    /**
     * Optionally set to `true` to turn on looping around when using the arrow keys.
     */
    loop?: boolean
    /**
     * Optionally set to `true` to disable selection via pointer events.
     */
    disablePointerSelection?: boolean
    /**
     * Set to `false` to disable ctrl+n/j/p/k shortcuts. Defaults to `true`.
     */
    vimBindings?: boolean
  }

type Context = {
  value: (id: string, value: string, keywords?: string[]) => void
  item: (id: string, groupId: string) => () => void
  group: (id: string) => () => void
  filter: () => boolean
  label: string
  getDisablePointerSelection: () => boolean
  // Ids
  listId: string
  labelId: string
  inputId: string
  // Refs
  listInnerRef: React.RefObject<HTMLDivElement | null>
}
type State = {
  search: string
  value: string
  selectedItemId?: string
  filtered: { count: number; items: Map<string, number>; groups: Set<string> }
}
type Store = {
  subscribe: (callback: () => void) => () => void
  snapshot: () => State
  setState: <K extends keyof State>(key: K, value: State[K], opts?: any) => void
  emit: () => void
}
type Group = {
  id: string
  forceMount?: boolean
}

const GROUP_SELECTOR = `[cmdk-group=""]`
const GROUP_ITEMS_SELECTOR = `[cmdk-group-items=""]`
const GROUP_HEADING_SELECTOR = `[cmdk-group-heading=""]`
const ITEM_SELECTOR = `[cmdk-item=""]`
const VALID_ITEM_SELECTOR = `${ITEM_SELECTOR}:not([aria-disabled="true"])`
const SELECT_EVENT = `cmdk-item-select`
const VALUE_ATTR = `data-value`
/** Elements that can receive keyboard focus, used by the Dialog's focus trap. */
const FOCUSABLE_SELECTOR = `button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])`
const defaultFilter: CommandFilter = (value, search, keywords) => commandScore(value, search, keywords)

/** Radix's `useId` is no longer needed, React ships its own since 18. */
const useId = React.useId

const CommandContext = React.createContext<Context>(undefined)
const useCommand = () => React.useContext(CommandContext)
const StoreContext = React.createContext<Store>(undefined)
const useStore = () => React.useContext(StoreContext)
const GroupContext = React.createContext<Group>(undefined)

const Command = React.forwardRef<HTMLDivElement, CommandProps>((props, forwardedRef) => {
  const state = useLazyRef<State>(() => ({
    /** Value of the search query. */
    search: '',
    /** Currently selected item value. */
    value: props.value ?? props.defaultValue ?? '',
    /** Currently selected item id. */
    selectedItemId: undefined,
    filtered: {
      /** The count of all visible items. */
      count: 0,
      /** Map from visible item id to its search score. */
      items: new Map(),
      /** Set of groups with at least one visible item. */
      groups: new Set(),
    },
  }))
  const allItems = useLazyRef<Set<string>>(() => new Set()) // [...itemIds]
  const allGroups = useLazyRef<Map<string, Set<string>>>(() => new Map()) // groupId → [...itemIds]
  const ids = useLazyRef<Map<string, { value: string; keywords?: string[] }>>(() => new Map()) // id → { value, keywords }
  const listeners = useLazyRef<Set<() => void>>(() => new Set()) // [...rerenders]
  const propsRef = useAsRef(props)
  const {
    label,
    children,
    value,
    onValueChange,
    filter,
    shouldFilter,
    loop,
    disablePointerSelection = false,
    vimBindings = true,
    ...etc
  } = props

  const listId = useId()
  const labelId = useId()
  const inputId = useId()

  const listInnerRef = React.useRef<HTMLDivElement>(null)

  const schedule = useScheduleLayoutEffect()

  /** Controlled mode `value` handling. */
  useLayoutEffect(() => {
    if (value !== undefined) {
      const v = value.trim()
      state.current.value = v
      store.emit()
    }
  }, [value])

  useLayoutEffect(() => {
    schedule(6, scrollSelectedIntoView)
  }, [])

  const store: Store = React.useMemo(() => {
    return {
      subscribe: (cb) => {
        listeners.current.add(cb)
        return () => listeners.current.delete(cb)
      },
      snapshot: () => {
        return state.current
      },
      setState: (key, value, opts) => {
        if (Object.is(state.current[key], value)) return
        state.current[key] = value

        if (key === 'search') {
          // Filter synchronously before emitting back to children
          filterItems()
          sort()
          schedule(1, selectFirstItem)
        } else if (key === 'value') {
          // Force focus input or root so accessibility works
          if (document.activeElement.hasAttribute('cmdk-input') || document.activeElement.hasAttribute('cmdk-root')) {
            const input = document.getElementById(inputId)
            if (input) input.focus()
            else document.getElementById(listId)?.focus()
          }

          schedule(7, () => {
            state.current.selectedItemId = getSelectedItem()?.id
            store.emit()
          })

          // opts is a boolean referring to whether it should NOT be scrolled into view
          if (!opts) {
            // Scroll the selected item into view
            schedule(5, scrollSelectedIntoView)
          }
          if (propsRef.current?.value !== undefined) {
            // If controlled, just call the callback instead of updating state internally
            const newValue = (value ?? '') as string
            propsRef.current.onValueChange?.(newValue)
            return
          }
        }

        // Notify subscribers that state has changed
        store.emit()
      },
      emit: () => {
        listeners.current.forEach((l) => l())
      },
    }
  }, [])

  const context: Context = React.useMemo(
    () => ({
      // Keep id → {value, keywords} mapping up-to-date
      value: (id, value, keywords) => {
        if (value !== ids.current.get(id)?.value) {
          ids.current.set(id, { value, keywords })
          state.current.filtered.items.set(id, score(value, keywords))
          schedule(2, () => {
            sort()
            store.emit()
          })
        }
      },
      // Track item lifecycle (mount, unmount)
      item: (id, groupId) => {
        allItems.current.add(id)

        // Track this item within the group
        if (groupId) {
          if (!allGroups.current.has(groupId)) {
            allGroups.current.set(groupId, new Set([id]))
          } else {
            allGroups.current.get(groupId).add(id)
          }
        }

        // Batch this, multiple items can mount in one pass
        // and we should not be filtering/sorting/emitting each time
        schedule(3, () => {
          filterItems()
          sort()

          // Could be initial mount, select the first item if none already selected
          if (!state.current.value) {
            selectFirstItem()
          }

          store.emit()
        })

        return () => {
          ids.current.delete(id)
          allItems.current.delete(id)
          state.current.filtered.items.delete(id)
          const selectedItem = getSelectedItem()

          // Batch this, multiple items could be removed in one pass
          schedule(4, () => {
            filterItems()

            // The item removed have been the selected one,
            // so selection should be moved to the first
            if (selectedItem?.getAttribute('id') === id) selectFirstItem()

            store.emit()
          })
        }
      },
      // Track group lifecycle (mount, unmount)
      group: (id) => {
        if (!allGroups.current.has(id)) {
          allGroups.current.set(id, new Set())
        }

        return () => {
          ids.current.delete(id)
          allGroups.current.delete(id)
        }
      },
      filter: () => {
        return propsRef.current.shouldFilter
      },
      label: label || props['aria-label'],
      getDisablePointerSelection: () => {
        return propsRef.current.disablePointerSelection
      },
      listId,
      inputId,
      labelId,
      listInnerRef,
    }),
    [],
  )

  function score(value: string, keywords?: string[]) {
    const filter = propsRef.current?.filter ?? defaultFilter
    return value ? filter(value, state.current.search, keywords) : 0
  }

  /** Sorts items by score, and groups by highest item score. */
  function sort() {
    if (
      !state.current.search ||
      // Explicitly false, because true | undefined is the default
      propsRef.current.shouldFilter === false
    ) {
      return
    }

    const scores = state.current.filtered.items

    // Sort the groups
    const groups: [string, number][] = []
    state.current.filtered.groups.forEach((value) => {
      const items = allGroups.current.get(value)

      // Get the maximum score of the group's items
      let max = 0
      items.forEach((item) => {
        const score = scores.get(item)
        max = Math.max(score, max)
      })

      groups.push([value, max])
    })

    // Sort items within groups to bottom
    // Sort items outside of groups
    // Sort groups to bottom (pushes all non-grouped items to the top)
    const listInsertionElement = listInnerRef.current

    // Sort the items
    getValidItems()
      .sort((a, b) => {
        const valueA = a.getAttribute('id')
        const valueB = b.getAttribute('id')
        return (scores.get(valueB) ?? 0) - (scores.get(valueA) ?? 0)
      })
      .forEach((item) => {
        const group = item.closest(GROUP_ITEMS_SELECTOR)

        if (group) {
          group.appendChild(item.parentElement === group ? item : item.closest(`${GROUP_ITEMS_SELECTOR} > *`))
        } else {
          listInsertionElement.appendChild(
            item.parentElement === listInsertionElement ? item : item.closest(`${GROUP_ITEMS_SELECTOR} > *`),
          )
        }
      })

    groups
      .sort((a, b) => b[1] - a[1])
      .forEach((group) => {
        const element = listInnerRef.current?.querySelector(
          `${GROUP_SELECTOR}[${VALUE_ATTR}="${encodeURIComponent(group[0])}"]`,
        )
        element?.parentElement.appendChild(element)
      })
  }

  function selectFirstItem() {
    const item = getValidItems().find((item) => item.getAttribute('aria-disabled') !== 'true')
    const value = item?.getAttribute(VALUE_ATTR)
    store.setState('value', value || undefined)
  }

  /** Filters the current items. */
  function filterItems() {
    if (
      !state.current.search ||
      // Explicitly false, because true | undefined is the default
      propsRef.current.shouldFilter === false
    ) {
      state.current.filtered.count = allItems.current.size
      // Do nothing, each item will know to show itself because search is empty
      return
    }

    // Reset the groups
    state.current.filtered.groups = new Set()
    let itemCount = 0

    // Check which items should be included
    for (const id of allItems.current) {
      const value = ids.current.get(id)?.value ?? ''
      const keywords = ids.current.get(id)?.keywords ?? []
      const rank = score(value, keywords)
      state.current.filtered.items.set(id, rank)
      if (rank > 0) itemCount++
    }

    // Check which groups have at least 1 item shown
    for (const [groupId, group] of allGroups.current) {
      for (const itemId of group) {
        if (state.current.filtered.items.get(itemId) > 0) {
          state.current.filtered.groups.add(groupId)
          break
        }
      }
    }

    state.current.filtered.count = itemCount
  }

  function scrollSelectedIntoView() {
    const item = getSelectedItem()

    if (item) {
      if (item.parentElement?.firstChild === item) {
        // First item in Group, ensure heading is in view
        item.closest(GROUP_SELECTOR)?.querySelector(GROUP_HEADING_SELECTOR)?.scrollIntoView({ block: 'nearest' })
      }

      // Ensure the item is always in view
      item.scrollIntoView({ block: 'nearest' })
    }
  }

  /** Getters */

  function getSelectedItem() {
    return listInnerRef.current?.querySelector(`${ITEM_SELECTOR}[aria-selected="true"]`)
  }

  function getValidItems() {
    return Array.from(listInnerRef.current?.querySelectorAll(VALID_ITEM_SELECTOR) || [])
  }

  /** Setters */

  function updateSelectedToIndex(index: number) {
    const items = getValidItems()
    const item = items[index]
    if (item) store.setState('value', item.getAttribute(VALUE_ATTR))
  }

  function updateSelectedByItem(change: 1 | -1) {
    const selected = getSelectedItem()
    const items = getValidItems()
    const index = items.findIndex((item) => item === selected)

    // Get item at this index
    let newSelected = items[index + change]

    if (propsRef.current?.loop) {
      newSelected =
        index + change < 0
          ? items[items.length - 1]
          : index + change === items.length
            ? items[0]
            : items[index + change]
    }

    if (newSelected) store.setState('value', newSelected.getAttribute(VALUE_ATTR))
  }

  function updateSelectedByGroup(change: 1 | -1) {
    const selected = getSelectedItem()
    let group = selected?.closest(GROUP_SELECTOR)
    let item: HTMLElement

    while (group && !item) {
      group = change > 0 ? findNextSibling(group, GROUP_SELECTOR) : findPreviousSibling(group, GROUP_SELECTOR)
      item = group?.querySelector(VALID_ITEM_SELECTOR)
    }

    if (item) {
      store.setState('value', item.getAttribute(VALUE_ATTR))
    } else {
      updateSelectedByItem(change)
    }
  }

  const last = () => updateSelectedToIndex(getValidItems().length - 1)

  const next = (e: React.KeyboardEvent) => {
    e.preventDefault()

    if (e.metaKey) {
      // Last item
      last()
    } else if (e.altKey) {
      // Next group
      updateSelectedByGroup(1)
    } else {
      // Next item
      updateSelectedByItem(1)
    }
  }

  const prev = (e: React.KeyboardEvent) => {
    e.preventDefault()

    if (e.metaKey) {
      // First item
      updateSelectedToIndex(0)
    } else if (e.altKey) {
      // Previous group
      updateSelectedByGroup(-1)
    } else {
      // Previous item
      updateSelectedByItem(-1)
    }
  }

  return (
    <Primitive.div
      ref={forwardedRef}
      tabIndex={-1}
      {...etc}
      cmdk-root=""
      onKeyDown={(e) => {
        etc.onKeyDown?.(e)

        // Check if IME composition is finished before triggering key binds
        // This prevents unwanted triggering while user is still inputting text with IME
        // e.keyCode === 229 is for the CJK IME with Legacy Browser [https://w3c.github.io/uievents/#determine-keydown-keyup-keyCode]
        // isComposing is for the CJK IME with Modern Browser [https://developer.mozilla.org/en-US/docs/Web/API/CompositionEvent/isComposing]
        const isComposing = e.nativeEvent.isComposing || e.keyCode === 229

        if (e.defaultPrevented || isComposing) {
          return
        }

        switch (e.key) {
          case 'n':
          case 'j': {
            // vim keybind down
            if (vimBindings && e.ctrlKey) {
              next(e)
            }
            break
          }
          case 'ArrowDown': {
            next(e)
            break
          }
          case 'p':
          case 'k': {
            // vim keybind up
            if (vimBindings && e.ctrlKey) {
              prev(e)
            }
            break
          }
          case 'ArrowUp': {
            prev(e)
            break
          }
          case 'Home': {
            // First item
            e.preventDefault()
            updateSelectedToIndex(0)
            break
          }
          case 'End': {
            // Last item
            e.preventDefault()
            last()
            break
          }
          case 'Enter': {
            // Trigger item onSelect
            e.preventDefault()
            const item = getSelectedItem()
            if (item) {
              const event = new Event(SELECT_EVENT)
              item.dispatchEvent(event)
            }
          }
        }
      }}
    >
      <label
        cmdk-label=""
        htmlFor={context.inputId}
        id={context.labelId}
        // Screen reader only
        style={srOnlyStyles}
      >
        {label}
      </label>
      {SlottableWithNestedChildren(props, (child) => (
        <StoreContext.Provider value={store}>
          <CommandContext.Provider value={context}>{child}</CommandContext.Provider>
        </StoreContext.Provider>
      ))}
    </Primitive.div>
  )
})

/**
 * Command menu item. Becomes active on pointer enter or through keyboard navigation.
 * Preferably pass a `value`, otherwise the value will be inferred from `children` or
 * the rendered item's `textContent`.
 */
const Item = React.forwardRef<HTMLDivElement, ItemProps>((props, forwardedRef) => {
  const id = useId()
  const ref = React.useRef<HTMLDivElement>(null)
  const groupContext = React.useContext(GroupContext)
  const context = useCommand()
  const propsRef = useAsRef(props)
  const forceMount = propsRef.current?.forceMount ?? groupContext?.forceMount

  useLayoutEffect(() => {
    if (!forceMount) {
      return context.item(id, groupContext?.id)
    }
  }, [forceMount])

  const value = useValue(id, ref, [props.value, props.children, ref], props.keywords)

  const store = useStore()
  const selected = useCmdk((state) => state.value && state.value === value.current)
  const render = useCmdk((state) =>
    forceMount ? true : context.filter() === false ? true : !state.search ? true : state.filtered.items.get(id) > 0,
  )

  React.useEffect(() => {
    const element = ref.current
    if (!element || props.disabled) return
    element.addEventListener(SELECT_EVENT, onSelect)
    return () => element.removeEventListener(SELECT_EVENT, onSelect)
  }, [render, props.onSelect, props.disabled])

  function onSelect() {
    select()
    propsRef.current.onSelect?.(value.current)
  }

  function select() {
    store.setState('value', value.current, true)
  }

  if (!render) return null

  const { disabled, value: _, onSelect: __, forceMount: ___, keywords: ____, ...etc } = props

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      id={id}
      cmdk-item=""
      role="option"
      aria-disabled={Boolean(disabled)}
      aria-selected={Boolean(selected)}
      data-disabled={Boolean(disabled)}
      data-selected={Boolean(selected)}
      onPointerMove={disabled || context.getDisablePointerSelection() ? undefined : select}
      onClick={disabled ? undefined : onSelect}
    >
      {props.children}
    </Primitive.div>
  )
})

/**
 * Group command menu items together with a heading.
 * Grouped items are always shown together.
 */
const Group = React.forwardRef<HTMLDivElement, GroupProps>((props, forwardedRef) => {
  const { heading, children, forceMount, ...etc } = props
  const id = useId()
  const ref = React.useRef<HTMLDivElement>(null)
  const headingRef = React.useRef<HTMLDivElement>(null)
  const headingId = useId()
  const context = useCommand()
  const render = useCmdk((state) =>
    forceMount ? true : context.filter() === false ? true : !state.search ? true : state.filtered.groups.has(id),
  )

  useLayoutEffect(() => {
    return context.group(id)
  }, [])

  useValue(id, ref, [props.value, props.heading, headingRef])

  const contextValue = React.useMemo(() => ({ id, forceMount }), [forceMount])

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      cmdk-group=""
      role="presentation"
      hidden={render ? undefined : true}
    >
      {heading && (
        <div ref={headingRef} cmdk-group-heading="" aria-hidden id={headingId}>
          {heading}
        </div>
      )}
      {SlottableWithNestedChildren(props, (child) => (
        <div cmdk-group-items="" role="group" aria-labelledby={heading ? headingId : undefined}>
          <GroupContext.Provider value={contextValue}>{child}</GroupContext.Provider>
        </div>
      ))}
    </Primitive.div>
  )
})

/**
 * A visual and semantic separator between items or groups.
 * Visible when the search query is empty or `alwaysRender` is true, hidden otherwise.
 */
const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>((props, forwardedRef) => {
  const { alwaysRender, ...etc } = props
  const ref = React.useRef<HTMLDivElement>(null)
  const render = useCmdk((state) => !state.search)

  if (!alwaysRender && !render) return null
  return <Primitive.div ref={composeRefs(ref, forwardedRef)} {...etc} cmdk-separator="" role="separator" />
})

/**
 * Command menu input.
 * All props are forwarded to the underyling `input` element.
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>((props, forwardedRef) => {
  const { onValueChange, ...etc } = props
  const isControlled = props.value != null
  const store = useStore()
  const search = useCmdk((state) => state.search)
  const selectedItemId = useCmdk((state) => state.selectedItemId)
  const context = useCommand()

  React.useEffect(() => {
    if (props.value != null) {
      store.setState('search', props.value)
    }
  }, [props.value])

  return (
    <Primitive.input
      ref={forwardedRef}
      {...etc}
      cmdk-input=""
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      aria-autocomplete="list"
      role="combobox"
      aria-expanded={true}
      aria-controls={context.listId}
      aria-labelledby={context.labelId}
      aria-activedescendant={selectedItemId}
      id={context.inputId}
      type="text"
      value={isControlled ? props.value : search}
      onChange={(e) => {
        if (!isControlled) {
          store.setState('search', e.target.value)
        }

        onValueChange?.(e.target.value)
      }}
    />
  )
})

/**
 * Contains `Item`, `Group`, and `Separator`.
 * Use the `--cmdk-list-height` CSS variable to animate height based on the number of results.
 */
const List = React.forwardRef<HTMLDivElement, ListProps>((props, forwardedRef) => {
  const { children, label = 'Suggestions', ...etc } = props
  const ref = React.useRef<HTMLDivElement>(null)
  const height = React.useRef<HTMLDivElement>(null)
  const selectedItemId = useCmdk((state) => state.selectedItemId)
  const context = useCommand()

  React.useEffect(() => {
    if (height.current && ref.current) {
      const el = height.current
      const wrapper = ref.current
      let animationFrame
      const observer = new ResizeObserver(() => {
        animationFrame = requestAnimationFrame(() => {
          const height = el.offsetHeight
          wrapper.style.setProperty(`--cmdk-list-height`, height.toFixed(1) + 'px')
        })
      })
      observer.observe(el)
      return () => {
        cancelAnimationFrame(animationFrame)
        observer.unobserve(el)
      }
    }
  }, [])

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      cmdk-list=""
      role="listbox"
      tabIndex={-1}
      aria-activedescendant={selectedItemId}
      aria-label={label}
      id={context.listId}
    >
      {SlottableWithNestedChildren(props, (child) => (
        <div ref={composeRefs(height, context.listInnerRef)} cmdk-list-sizer="">
          {child}
        </div>
      ))}
    </Primitive.div>
  )
})

/**
 * Renders the command menu in a dialog, elevated to the top layer with the
 * native [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API).
 * The popover closes itself on Escape and clicks outside, and the overlay
 * closes it on click. The Dialog renders only while `open`, and stays
 * mounted briefly afterwards while its exit animation plays.
 */
const Dialog = React.forwardRef<HTMLDivElement, DialogProps>((props, forwardedRef) => {
  const { open, onOpenChange, overlayClassName, contentClassName, container, ...etc } = props
  const propsRef = useAsRef(props)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const dialogRef = React.useRef<HTMLDivElement>(null)
  /** Whether the Dialog is playing its exit animation, before it unmounts. */
  const [exiting, setExiting] = React.useState(false)
  const exitingRef = React.useRef(false)
  const finishingRef = React.useRef(false)
  /** Whether the exit animation already ran for the current `open` cycle. */
  const exitDoneRef = React.useRef(false)
  /** How many popovers were nested inside the Dialog when Escape was pressed. */
  const nestedCountRef = React.useRef(0)
  const prevOpenRef = React.useRef(open)
  const pendingExitRef = React.useRef<{
    element: HTMLElement
    timer: ReturnType<typeof setTimeout>
    onTransitionEnd: (event: TransitionEvent) => void
    onAnimationEnd: (event: AnimationEvent) => void
  } | null>(null)

  function setExitingState(value: boolean) {
    exitingRef.current = value
    setExiting(value)
  }

  /**
   * When `open` turns false, keep the content mounted so the exit animation
   * can play, unmounting once it finishes. Runs during render, the React
   * equivalent of `getDerivedStateFromProps`.
   */
  if (prevOpenRef.current !== open) {
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = open
    if (wasOpen && !open && !exitDoneRef.current) setExitingState(true)
    else if (open) setExitingState(false)
  }

  /** Show the popover when open, or cancel a pending exit when reopening. */
  useLayoutEffect(() => {
    const element = rootRef.current
    if (!element || typeof element.showPopover !== 'function') {
      // Without the Popover API there is no exit animation to wait for
      if (!open) setExitingState(false)
      return
    }

    if (open) {
      cancelPendingExit()
      finishingRef.current = false
      exitDoneRef.current = false
      if (!isPopoverOpen(element)) element.showPopover()
    } else if (isPopoverOpen(element)) {
      // The consumer closed the Dialog with the `open` prop, the exit
      // animation (started by the render update) schedules its own finish
      scheduleExitFinish(element)
    }
  }, [open, container])

  /**
   * The popover is `manual`, so Escape and clicks outside are closed by the
   * Dialog itself. This keeps the element in the top layer while the exit
   * animation plays, which the browser's own light dismiss would skip.
   */
  React.useEffect(() => {
    const element = rootRef.current
    if (!element || !open) return
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Read the nested popover count during capture, before React state
      // updates from other Escape handlers can flush and race the check
      nestedCountRef.current = element.querySelectorAll(`:popover-open:not([data-state="closed"])`).length
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // Bubble phase, so consumer `onKeyDown` handlers (for example the
      // documented page-stepping pattern) run first and can preventDefault
      // to opt out of the Dialog's own dismissal
      if (event.defaultPrevented) return
      if (event.key !== 'Escape') return
      if (isPopoverOpen(element)) {
        // Only dismiss when no popover nested inside the Dialog is open, so
        // submenus can handle Escape and step back a level first. Popovers
        // that are already animating out (`data-state="closed"`) do not
        // count, so a second quick Escape dismisses the Dialog itself.
        if (nestedCountRef.current > 0) return
        event.preventDefault()
        startExit(element)
        return
      }
      // Without the Popover API the Dialog is rendered in place, Escape
      // should still dismiss it
      if (typeof element.showPopover !== 'function') {
        event.preventDefault()
        startExit(element)
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (element.contains(event.target as Node)) return
      if (typeof element.showPopover === 'function' && !isPopoverOpen(element)) return
      startExit(element)
    }
    document.addEventListener('keydown', onKeyDownCapture, true)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDownCapture, true)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open])

  /**
   * The only hide is the one after the exit animation, clean up its flag.
   * Other unexpected hides close the Dialog without an animation.
   */
  React.useEffect(() => {
    const element = rootRef.current
    if (!element) return
    const onToggle = (event: PopoverToggleEvent) => {
      if (event.newState !== 'closed') return
      if (finishingRef.current) {
        finishingRef.current = false
        return
      }
      startExit(element)
    }
    element.addEventListener('toggle', onToggle)
    return () => element.removeEventListener('toggle', onToggle)
  }, [open])

  /**
   * Move focus into the Dialog when it opens. Restoring focus happens in
   * `finishExit`, after the popover leaves the top layer, because focus
   * cannot leave the top layer while the Dialog is showing.
   */
  const previouslyFocusedRef = React.useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const element = rootRef.current
    if (!element || !open) return
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null
    const input = element.querySelector<HTMLElement>(`[cmdk-input]`)
    ;(input ?? dialogRef.current)?.focus()
  }, [open])

  /** Lock body scrolling while the Dialog is open, as the previous Dialog did. */
  useLayoutEffect(() => {
    if (!open) return
    const { body, documentElement } = document
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth
    const originalOverflow = body.style.overflow
    const originalPaddingRight = body.style.paddingRight
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    return () => {
      body.style.overflow = originalOverflow
      body.style.paddingRight = originalPaddingRight
    }
  }, [open])

  /** Never leave a pending exit running behind, for example when unmounting. */
  React.useEffect(() => {
    return () => cancelPendingExit()
  }, [])

  /** Begin the exit: report the close, animate out, then unmount. */
  function startExit(element: HTMLElement) {
    if (exitingRef.current) return
    setExitingState(true)
    propsRef.current.onOpenChange?.(false)
    scheduleExitFinish(element)
  }

  function cancelPendingExit() {
    const pending = pendingExitRef.current
    if (!pending) return
    clearTimeout(pending.timer)
    pending.element.removeEventListener('transitionend', pending.onTransitionEnd, true)
    pending.element.removeEventListener('animationend', pending.onAnimationEnd, true)
    pendingExitRef.current = null
  }

  function finishExit() {
    cancelPendingExit()
    exitDoneRef.current = true
    // Now the popover can leave the top layer, nothing is animating anymore
    finishingRef.current = true
    const element = rootRef.current
    if (isPopoverOpen(element)) element!.hidePopover()
    previouslyFocusedRef.current?.focus?.()
    setExitingState(false)
  }

  /**
   * Unmount the Dialog after its exit animation finished. The exit is driven
   * by CSS on `[data-state='closed']`, so a transition or animation ending on
   * the overlay element signals the end, with the computed durations of the
   * Dialog as a fallback.
   */
  function scheduleExitFinish(element: HTMLElement) {
    cancelPendingExit()

    const duration = getExitDuration(element) * 1000
    const onTransitionEnd = (event: TransitionEvent) => {
      // Ignore bubbled events from children, only the overlay itself counts
      if (event.target === element) finishExit()
    }
    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target === element) finishExit()
    }

    if (duration > 0) {
      element.addEventListener('transitionend', onTransitionEnd, true)
      element.addEventListener('animationend', onAnimationEnd, true)
      const timer = setTimeout(finishExit, duration + 50)
      pendingExitRef.current = { element, timer, onTransitionEnd, onAnimationEnd }
    } else {
      // No exit animation is configured, unmount right away
      finishExit()
    }
  }

  if (!open && !exiting) return null

  const dataState = exiting ? 'closed' : 'open'
  const content = (
    // `popover` is typed with a cast, it is missing from older React types.
    <div
      ref={rootRef}
      cmdk-overlay=""
      data-state={dataState}
      {...({ popover: 'manual' } as any)}
      className={overlayClassName}
      style={overlayResetStyles}
      onPointerDown={(event) => {
        // Clicking the overlay itself (not the dialog content) closes the Dialog.
        if (event.target !== event.currentTarget) return
        // Ignore right clicks, and ctrl+click which is right click on Mac.
        const isCtrlLeftClick = event.button === 0 && event.ctrlKey
        if (event.button !== 0 || isCtrlLeftClick) return
        const element = rootRef.current
        if (element) startExit(element)
      }}
    >
      <div
        ref={dialogRef}
        cmdk-dialog=""
        role="dialog"
        aria-modal="true"
        aria-label={props.label}
        data-state={dataState}
        tabIndex={-1}
        className={contentClassName}
        onKeyDown={(event) => {
          // The Popover API does not trap focus, keep Tab within the dialog.
          trapFocus(event, dialogRef.current)
        }}
      >
        <Command ref={forwardedRef} {...etc} />
      </div>
    </div>
  )

  // The Popover API elevates the dialog to the top layer from wherever it is
  // rendered, so a portal is only needed when a `container` is provided.
  if (container) return createPortal(content, container)
  return content
})

/**
 * Automatically renders when there are no results for the search query.
 */
const Empty = React.forwardRef<HTMLDivElement, EmptyProps>((props, forwardedRef) => {
  const render = useCmdk((state) => state.filtered.count === 0)

  if (!render) return null
  return <Primitive.div ref={forwardedRef} {...props} cmdk-empty="" role="presentation" />
})

/**
 * You should conditionally render this with `progress` while loading asynchronous items.
 */
const Loading = React.forwardRef<HTMLDivElement, LoadingProps>((props, forwardedRef) => {
  const { progress, children, label = 'Loading...', ...etc } = props

  return (
    <Primitive.div
      ref={forwardedRef}
      {...etc}
      cmdk-loading=""
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {SlottableWithNestedChildren(props, (child) => (
        <div aria-hidden>{child}</div>
      ))}
    </Primitive.div>
  )
})

const pkg = Object.assign(Command, {
  List,
  Item,
  Input,
  Group,
  Separator,
  Dialog,
  Empty,
  Loading,
})

export { useCmdk as useCommandState }
export { pkg as Command }
export { defaultFilter }

export { Command as CommandRoot }
export { List as CommandList }
export { Item as CommandItem }
export { Input as CommandInput }
export { Group as CommandGroup }
export { Separator as CommandSeparator }
export { Dialog as CommandDialog }
export { Empty as CommandEmpty }
export { Loading as CommandLoading }

/**
 *
 *
 * Helpers
 *
 *
 */

/** Fired on the popover element whenever it is shown or hidden. */
type PopoverToggleEvent = Event & {
  oldState?: string
  newState?: string
}

/**
 * Resets the user-agent styles that the Popover API applies to the overlay,
 * so it is invisible and covers the viewport by default, just like the
 * previous Dialog's overlay. Style it with CSS using `[cmdk-overlay]`.
 */
const overlayResetStyles = {
  background: 'transparent',
  border: 'none',
  padding: 0,
  color: 'inherit',
  overflow: 'visible',
  width: 'auto',
  height: 'auto',
} as const

function composeRefs<T>(...refs: (React.Ref<T> | undefined)[]) {
  return (node: T) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === 'function') {
        ref(node)
      } else {
        ;(ref as React.MutableRefObject<T>).current = node
      }
    }
  }
}

function mergeSlotProps(slotProps: Record<string, any>, childProps: Record<string, any>) {
  const merged: Record<string, any> = { ...childProps }

  for (const key in childProps) {
    const slotValue = slotProps[key]
    const childValue = childProps[key]

    if (/^on[A-Z]/.test(key)) {
      // Handlers compose, the child's handler runs first
      if (slotValue && childValue) {
        merged[key] = (...args: any[]) => {
          const result = childValue(...args)
          slotValue(...args)
          return result
        }
      } else if (slotValue) {
        merged[key] = slotValue
      }
    } else if (key === 'style') {
      merged[key] = { ...slotValue, ...childValue }
    } else if (key === 'className') {
      merged[key] = [slotValue, childValue].filter(Boolean).join(' ')
    }
  }

  return { ...slotProps, ...merged }
}

/**
 * Minimal replacement for Radix's `Slot`: merges the props of the component
 * using `asChild` onto its single child element.
 */
const Slot = React.forwardRef<any, Record<string, any>>((props, forwardedRef) => {
  const { children, ...slotProps } = props

  if (!React.isValidElement(children)) {
    if (children || children === 0) {
      throw new Error('`asChild` requires a single React element child.')
    }
    return null
  }

  const child = children as React.ReactElement<any>
  const childRef = child.props.ref ?? (child as any).ref

  return React.cloneElement(child, {
    ...mergeSlotProps(slotProps, child.props),
    ref: composeRefs(forwardedRef, childRef),
  })
})

/**
 * Minimal replacement for Radix's `Primitive`: renders a plain element, or
 * merges all props onto the single child element when `asChild` is passed.
 */
function createPrimitive<P>(tag: 'div' | 'input', displayName: string) {
  const Primitive = React.forwardRef<any, P>((props, forwardedRef) => {
    const { asChild, children, ...etc }: any = props

    if (asChild) {
      return (
        <Slot {...etc} ref={forwardedRef}>
          {children}
        </Slot>
      )
    }

    return React.createElement(tag, { ...etc, ref: forwardedRef }, children)
  })

  Primitive.displayName = displayName
  return Primitive
}

const Primitive = {
  div: createPrimitive<React.ComponentPropsWithoutRef<'div'> & { asChild?: boolean }>('div', 'Primitive.div'),
  input: createPrimitive<React.ComponentPropsWithoutRef<'input'> & { asChild?: boolean }>('input', 'Primitive.input'),
}

/**
 * Whether the element is a currently showing popover. Returns false on
 * engines without the Popover API, where `:popover-open` would throw.
 */
function isPopoverOpen(element: HTMLElement | null) {
  return !!element && typeof element.showPopover === 'function' && element.matches(':popover-open')
}

/**
 * The longest transition or animation duration within the element, in
 * seconds. Used to know how long a Dialog's exit animation runs.
 */
function getExitDuration(element: HTMLElement) {
  let max = 0

  const elements = [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))]

  for (const el of elements) {
    const style = getComputedStyle(el)

    const durations = (style.transitionDuration || '').split(',').map(parseFloat)
    const delays = (style.transitionDelay || '').split(',').map(parseFloat)
    durations.forEach((duration, index) => {
      max = Math.max(max, duration + (delays[index] || 0))
    })

    const isInfinite = (style.animationIterationCount || '').includes('infinite')
    if (!isInfinite) {
      const animationDurations = (style.animationDuration || '').split(',').map(parseFloat)
      const animationDelays = (style.animationDelay || '').split(',').map(parseFloat)
      animationDurations.forEach((duration, index) => {
        max = Math.max(max, duration + (animationDelays[index] || 0))
      })
    }
  }

  // Cap runaway values, for example a very long transition on a child
  return Math.min(max, 10)
}

/** Keeps keyboard focus within the dialog, as the focus-trapped Dialog did. */
function trapFocus(event: React.KeyboardEvent, container: HTMLElement | null) {
  if (event.key !== 'Tab' || !container) return

  const focusableElements = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  if (focusableElements.length === 0) {
    event.preventDefault()
    return
  }

  const first = focusableElements[0]
  const last = focusableElements[focusableElements.length - 1]
  const activeElement = document.activeElement

  if (event.shiftKey) {
    if (!container.contains(activeElement) || activeElement === first) {
      event.preventDefault()
      last.focus()
    }
  } else {
    if (!container.contains(activeElement) || activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

function findNextSibling(el: Element, selector: string) {
  let sibling = el.nextElementSibling

  while (sibling) {
    if (sibling.matches(selector)) return sibling
    sibling = sibling.nextElementSibling
  }
}

function findPreviousSibling(el: Element, selector: string) {
  let sibling = el.previousElementSibling

  while (sibling) {
    if (sibling.matches(selector)) return sibling
    sibling = sibling.previousElementSibling
  }
}

function useAsRef<T>(data: T) {
  const ref = React.useRef<T>(data)

  useLayoutEffect(() => {
    ref.current = data
  })

  return ref
}

const useLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

function useLazyRef<T>(fn: () => T) {
  const ref = React.useRef<T>()

  if (ref.current === undefined) {
    ref.current = fn()
  }

  return ref as React.MutableRefObject<T>
}

/** Run a selector against the store state. */
function useCmdk<T = any>(selector: (state: State) => T): T {
  const store = useStore()
  const cb = () => selector(store.snapshot())
  return React.useSyncExternalStore(store.subscribe, cb, cb)
}

function useValue(
  id: string,
  ref: React.RefObject<HTMLElement>,
  deps: (string | React.ReactNode | React.RefObject<HTMLElement>)[],
  aliases: string[] = [],
) {
  const valueRef = React.useRef<string>()
  const context = useCommand()

  useLayoutEffect(() => {
    const value = (() => {
      for (const part of deps) {
        if (typeof part === 'string') {
          return part.trim()
        }

        if (typeof part === 'object' && 'current' in part) {
          if (part.current) {
            return part.current.textContent?.trim()
          }
          return valueRef.current
        }
      }
    })()

    const keywords = aliases.map((alias) => alias.trim())

    context.value(id, value, keywords)
    ref.current?.setAttribute(VALUE_ATTR, value)
    valueRef.current = value
  })

  return valueRef
}

/** Imperatively run a function on the next layout effect cycle. */
const useScheduleLayoutEffect = () => {
  const [s, ss] = React.useState<object>()
  const fns = useLazyRef(() => new Map<string | number, () => void>())

  useLayoutEffect(() => {
    fns.current.forEach((f) => f())
    fns.current = new Map()
  }, [s])

  return (id: string | number, cb: () => void) => {
    fns.current.set(id, cb)
    ss({})
  }
}

function renderChildren(children: React.ReactElement) {
  const childrenType = children.type as any
  // The children is a component
  if (typeof childrenType === 'function') return childrenType(children.props)
  // The children is a component with `forwardRef`
  else if ('render' in childrenType) return childrenType.render(children.props)
  // It's a string, boolean, etc.
  else return children
}

function SlottableWithNestedChildren(
  { asChild, children }: { asChild?: boolean; children?: React.ReactNode },
  render: (child: React.ReactNode) => JSX.Element,
) {
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(renderChildren(children), { ref: (children as any).ref }, render(children.props.children))
  }
  return render(children)
}

const srOnlyStyles = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  borderWidth: '0',
} as const
