import { useLocation } from 'react-router'
import { useNightSound } from '../sound/useNightSound'

/**
 * The night's sound, on or off (owner's word, 2026-12-12: immersive): a speaker in the header,
 * always off until pressed, and remembered. Its name says what it is; its pressed state says
 * whether it plays. The waves are drawn only while it does.
 */
export function SoundToggle() {
  const { pathname } = useLocation()
  const { on, toggle } = useNightSound(pathname)
  return (
    <button type="button" className="nav-sound" aria-pressed={on} onClick={toggle} title="Night sounds">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" className="nav-sound-speaker" />
        {on ? (
          <g className="nav-sound-waves">
            <path d="M15 9a4 4 0 0 1 0 6" />
            <path d="M17.5 6.5a7.5 7.5 0 0 1 0 11" />
          </g>
        ) : (
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" className="nav-sound-off" />
        )}
      </svg>
      <span className="visually-hidden">Night sounds</span>
    </button>
  )
}
