import { check, validate, type Event } from '../core/protocol'
import { request } from './client'

export function rememberRegistration(event: Event, owner: string) {
  const id = event.id
  localStorage.setItem('owner.' + id, owner)
  if (!localStorage.getItem('rules.' + id))
    localStorage.setItem('rules.' + id, event.rulesHash)
  localStorage.removeItem('pending.' + id)
  if (sessionStorage.drawInstance === event.rules.instance) {
    sessionStorage.removeItem('drawInstance')
    sessionStorage.removeItem('draft')
    sessionStorage.removeItem('options')
  }
}

export async function recoverRegistration(id: string) {
  const owner = localStorage.getItem('pending.' + id)
  if (!owner) return
  const original = await request<Event>(
    'events/' + id + '/confirm',
    {},
    owner,
  ).catch((err) => {
    if (err.message === 'missing' || err.message === 'forbidden') return
    throw err
  })
  if (!original) return
  await validate(original)
  check(
    original.id === id &&
      !original.snapshot &&
      !original.result &&
      !original.cancellation &&
      !original.rules.changes,
    'mismatch',
  )
  rememberRegistration(original, owner)
  return original
}
