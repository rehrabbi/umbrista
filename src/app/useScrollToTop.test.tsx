import { act, render } from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useScrollToTop } from './useScrollToTop'

let go: NavigateFunction = () => undefined

function Probe() {
  useScrollToTop()
  const navigate = useNavigate()
  useEffect(() => {
    go = navigate
  }, [navigate])
  return null
}

function renderAt(path: string) {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Probe />
    </MemoryRouter>,
  )
  return scrollTo
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useScrollToTop', () => {
  it('leaves the first page where the browser put it', () => {
    const scrollTo = renderAt('/menu')
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('opens each new page at its top', () => {
    const scrollTo = renderAt('/menu')
    act(() => go('/visit'))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    act(() => go('/story'))
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it('leaves back and forward to the browser, and a link to a section to its jump', () => {
    const scrollTo = renderAt('/menu')
    act(() => go('/visit'))
    act(() => go(-1))
    act(() => go('/story#craft'))
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('does not scroll for a change of query on the same page', () => {
    const scrollTo = renderAt('/menu')
    act(() => go('/menu?drink=lungo'))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
