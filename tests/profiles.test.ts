import test from 'node:test'
import assert from 'node:assert/strict'
import { avatarURL, profileOf } from '../core/filters.ts'
import { previewProfilesFor, profilesFor } from '../core/profiles.ts'

test('membership survives local review only when known and stays out of published profiles', () => {
  const entries = ['1', '2', '3', '4'].map((id) => ({ id, uid: id, time: 100 }))
  const rows = [
    { ...entries[0], name: '星星', level: 5, vip: true, following: true },
    { ...entries[1], vip: false },
    { ...entries[2], vip: true, uid: '8' },
    { ...entries[3], name: '月亮' },
  ]
  const preview = previewProfilesFor(entries, rows)
  assert.deepEqual(preview, [
    { id: '1', uid: '1', name: '星星', level: 5, vip: true },
    { id: '2', uid: '2', vip: false },
    { id: '4', uid: '4', name: '月亮' },
  ])
  assert.deepEqual(previewProfilesFor(entries, preview), preview)
  assert.deepEqual(
    previewProfilesFor(entries, rows, true),
    profilesFor(entries, rows, true),
  )
  assert.deepEqual(profilesFor(entries, preview), [
    { id: '1', uid: '1', name: '星星', level: 5 },
    { id: '4', uid: '4', name: '月亮' },
  ])
})
test('only eligible records and approved public profile fields are projected', () => {
  const row = {
    uid: '8',
    id: '2',
    time: 100,
    text: '抽奖',
    name: '星星',
    avatar: 'http://i1.hdslb.com/bfs/face/person.jpg',
    level: 0,
    following: true,
    vip: true,
  }
  assert.deepEqual(profilesFor([row], [row, { ...row, id: '3' }]), [
    {
      uid: '8',
      id: '2',
      text: '抽奖',
      name: '星星',
      avatar: 'https://i1.hdslb.com/bfs/face/person.jpg',
      level: 0,
    },
  ])
  assert.deepEqual(profilesFor([row], [{ ...row, uid: '9' }]), [])
  assert.deepEqual(profilesFor([row], [row], true), [
    {
      uid: '8',
      id: '2',
      name: '星星',
      avatar: 'https://i1.hdslb.com/bfs/face/person.jpg',
    },
  ])
  assert.deepEqual(
    profileOf({
      ...row,
      name: 'a\nb',
      level: 99,
      avatar: 'data:image/svg+xml,bad',
    }),
    { uid: '8', id: '2', text: '抽奖' },
  )
  assert.equal(
    avatarURL('https://i1.hdslb.com.example.com/bfs/face/1.png'),
    undefined,
  )
})
