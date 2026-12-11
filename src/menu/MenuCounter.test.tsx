import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DRINKS } from '../../shared/menu'
import { resetSceneGate } from '../scene/gate'
import { frameUrl } from '../sequence/plan'
import { FakeImage, useFakeFrames } from '../test/frames'
import { useFakeIntersectionObserver } from '../test/intersection'
import { setMatchMedia } from '../test/setup'
import { MenuCounter } from './MenuCounter'

const REDUCED = '(prefers-reduced-motion: reduce)'

useFakeIntersectionObserver()
useFakeFrames()

beforeEach(() => {
  resetSceneGate()
})

afterEach(() => {
  resetSceneGate()
})

/** The visitor moves the pointer: anything waiting for intent may start. */
function intent() {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
}

describe('MenuCounter', () => {
  it('is a listbox of every drink, in menu order, each named with its price', () => {
    render(<MenuCounter onPick={() => {}} />)
    const list = screen.getByRole('listbox', { name: 'Drinks on the counter' })
    const options = within(list).getAllByRole('option')
    expect(options).toHaveLength(DRINKS.length)
    expect(options).toHaveLength(9)
    expect(options[0]).toHaveAccessibleName('Last Tram 2.80')
    expect(options[8]).toHaveAccessibleName('Three O’Clock 5.40')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
  })

  it('moves the choice with the arrow keys, Home and End', () => {
    render(<MenuCounter onPick={() => {}} />)
    const list = screen.getByRole('listbox')
    const selected = () => within(list).getByRole('option', { selected: true })
    list.focus()

    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(selected()).toHaveAccessibleName('Fog Line 3.40')
    expect(list).toHaveAttribute('aria-activedescendant', selected().id)
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(selected()).toHaveAccessibleName('Lantern 4.20')
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    fireEvent.keyDown(list, { key: 'ArrowUp' })
    expect(selected()).toHaveAccessibleName('Last Tram 2.80')
    // No wrapping at the ends.
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(selected()).toHaveAccessibleName('Last Tram 2.80')
    fireEvent.keyDown(list, { key: 'End' })
    expect(selected()).toHaveAccessibleName('Three O’Clock 5.40')
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(selected()).toHaveAccessibleName('Three O’Clock 5.40')
    fireEvent.keyDown(list, { key: 'Home' })
    expect(selected()).toHaveAccessibleName('Last Tram 2.80')
    expect(within(list).getAllByRole('option', { selected: true })).toHaveLength(1)
  })

  it('jumps to the chosen drink on Enter', () => {
    const onPick = vi.fn()
    render(<MenuCounter onPick={onPick} />)
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(onPick).not.toHaveBeenCalled()
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledExactlyOnceWith('lantern')
  })

  it('jumps to a drink when it is tapped', () => {
    const onPick = vi.fn()
    render(<MenuCounter onPick={onPick} />)
    fireEvent.click(screen.getByRole('option', { name: 'Umbra 4.90' }))
    expect(onPick).toHaveBeenCalledExactlyOnceWith('umbra')
    expect(screen.getByRole('option', { name: 'Umbra 4.90' })).toHaveAttribute('aria-selected', 'true')
  })

  it('does not jump when the counter was dragged along rather than tapped', () => {
    const onPick = vi.fn()
    render(<MenuCounter onPick={onPick} />)
    const list = screen.getByRole('listbox')
    const option = screen.getByRole('option', { name: 'Umbra 4.90' })
    fireEvent.pointerDown(list, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 300, isPrimary: true })
    fireEvent.pointerMove(list, { pointerId: 1, pointerType: 'mouse', clientX: 220, isPrimary: true })
    fireEvent.pointerUp(list, { pointerId: 1, pointerType: 'mouse', clientX: 220, isPrimary: true })
    fireEvent.click(option)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('shows every drink as the first frame of its turn, from the first paint, lazily and at the phone tier', () => {
    render(<MenuCounter onPick={() => {}} />)
    const options = screen.getAllByRole('option')
    options.forEach((option, index) => {
      const still = option.querySelector('img')!
      expect(still).not.toBeNull()
      expect(still).toHaveAttribute('src', frameUrl(DRINKS[index]!.sequence!, 'm', 0))
      // The name is the option's text; the picture is for the eye.
      expect(still).toHaveAttribute('alt', '')
      expect(still).toHaveAttribute('loading', 'lazy')
      expect(still).toHaveAttribute('width', '360')
      expect(still).toHaveAttribute('height', '360')
    })
    expect(options[0]!.querySelector('img')).toHaveAttribute('src', frameUrl('cup-crema', 'm', 0))
  })

  it('never draws a canvas or loads a sequence, even once the visitor shows intent', () => {
    const { container } = render(<MenuCounter onPick={() => {}} />)
    intent()
    expect(container.querySelector('canvas')).toBeNull()
    expect(container.querySelector('[data-scene-host]')).toBeNull()
    expect(FakeImage.all).toHaveLength(0)
  })

  it('under reduced motion is the same row of stills', () => {
    setMatchMedia(REDUCED, true)
    const { container } = render(<MenuCounter onPick={() => {}} />)
    intent()
    expect(container.querySelector('canvas')).toBeNull()
    for (const option of screen.getAllByRole('option')) expect(option.querySelector('img')).not.toBeNull()
  })
})
