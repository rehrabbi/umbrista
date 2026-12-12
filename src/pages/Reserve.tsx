import { useState, type FormEvent } from 'react'
import { MAX_NIGHTS_AHEAD, arrivalSlots, bookableNights, checkArrival } from '../../shared/booking'
import { cafeNight } from '../../shared/hours'
import { MAX_PARTY, ReservationInput, fieldErrors } from '../../shared/schemas'
import { useSend } from '../api/useSend'
import { useNow } from '../time/useNow'
import { Button } from '../ui/Button'
import { Code, Confirmation } from '../ui/Confirmation'
import { Field } from '../ui/Field'
import { ReserveArt } from '../ui/heading-art/ReserveArt'
import { PageHeading } from '../ui/PageHeading'
import { SelectField } from '../ui/SelectField'
import { focusFirstError, nightLabel, without } from './forms'
import { LateScatter } from '../app/late'
import { GhostWord } from '../ui/scene/GhostWord'
import type { Bean } from '../ui/scene/Scatter'
import './Forms.css'

/** Beans behind the form, clear of the fields' middle. */
const BEANS: readonly Bean[] = [
  [-38, 4, 1.3, 200, 2.6],
  [-24, 30, 0.7, -140, 1.5],
  [-42, 58, 1.5, 160, 2.8],
  [112, 72, 0.8, -100, 1.6],
  [-30, 86, 1.1, 240, 2.2],
]

interface Booked {
  code: string
  night: string
  time: string
  party: number
}

const PARTY = Array.from({ length: MAX_PARTY }, (_, index) => {
  const n = String(index + 1)
  return { value: n, label: index === 0 ? '1 person' : `${n} people` }
})

/**
 * Reserve a table: a night (tonight or one up to 30 ahead), an arrival time while the café is open
 * that night (café time), the party, a name and a phone number. The times offered are the ones the
 * server accepts (shared/booking.ts), and it checks them again.
 */
export default function Reserve() {
  const now = useNow()
  const tonight = cafeNight(now)
  // Tonight is offered only while a table can still be booked for it.
  const nights = bookableNights(now).filter((night) => night !== tonight || arrivalSlots(night, now).length > 0)
  const [form, setForm] = useState({ night: nights[0] ?? '', time: '', party: '2', name: '', phone: '' })
  const { send, sending, fields, setFields, changed } = useSend<{ code: string }>('/api/reservations')
  const [booked, setBooked] = useState<Booked | null>(null)

  const times = arrivalSlots(form.night, now)

  const set = (field: keyof typeof form) => (value: string) => {
    setForm((current) => {
      const next = { ...current, [field]: value }
      // A time that the newly chosen night does not offer is cleared, not sent unseen.
      if (field === 'night' && !arrivalSlots(value, new Date()).includes(next.time)) next.time = ''
      return next
    })
    setFields((current) => without(current, field))
    changed()
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    const parsed = ReservationInput.safeParse({ ...form, party: Number(form.party) })
    if (!parsed.success) {
      setFields(fieldErrors(parsed.error))
      return focusFirstError(element)
    }
    const rules = checkArrival(parsed.data.night, parsed.data.time, new Date())
    if (!rules.ok) {
      setFields(rules.fields)
      return focusFirstError(element)
    }
    const reply = await send(parsed.data)
    if (!reply) return focusFirstError(element)
    setBooked({ code: reply.code, night: parsed.data.night, time: parsed.data.time, party: parsed.data.party })
  }

  if (booked) {
    return (
      <div className="page form-page">
        <GhostWord word="Booked" />
        <PageHeading art={<ReserveArt />}>Reserve a table</PageHeading>
        <Confirmation title="Your table is booked">
          <p>
            Your code is <Code>{booked.code}</Code>
          </p>
          <p>
            {booked.party === 1 ? '1 person' : `${booked.party} people`}, {nightLabel(booked.night, tonight)}, at {booked.time} café
            time. Give the code at the door.
          </p>
        </Confirmation>
      </div>
    )
  }

  return (
    <div className="page form-page">
      <GhostWord word="Tonight" />
      <LateScatter beans={BEANS} />
      <PageHeading art={<ReserveArt />}>Reserve a table</PageHeading>
      <p className="page-lede">
        A table for tonight or any night in the next {MAX_NIGHTS_AHEAD}, from sunset until 03:00. Every time here is café time,
        Calvessa’s clock.
      </p>
      <form className="form" noValidate onSubmit={submit}>
        <SelectField
          label="Night"
          value={form.night}
          onChange={(event) => set('night')(event.target.value)}
          options={nights.map((night) => ({ value: night, label: nightLabel(night, tonight) }))}
          error={fields.night}
        />
        <SelectField
          label="Time, café time"
          hint="We open at sunset and close at 03:00."
          value={times.includes(form.time) ? form.time : ''}
          onChange={(event) => set('time')(event.target.value)}
          placeholder="Choose a time"
          options={times.map((time) => ({ value: time, label: time }))}
          error={fields.time}
        />
        <SelectField
          label="How many of you"
          value={form.party}
          onChange={(event) => set('party')(event.target.value)}
          options={PARTY}
          error={fields.party}
        />
        <Field label="Name" autoComplete="name" value={form.name} onChange={(event) => set('name')(event.target.value)} error={fields.name} />
        <Field
          label="Phone number"
          type="tel"
          autoComplete="tel"
          hint="Only to reach you about this table."
          value={form.phone}
          onChange={(event) => set('phone')(event.target.value)}
          error={fields.phone}
        />
        <div className="form-actions">
          <Button type="submit" loading={sending}>
            Book the table
          </Button>
        </div>
      </form>
    </div>
  )
}
