import test from 'node:test'
import assert from 'node:assert/strict'
import { avatarURL, profileOf } from '../core/filters.ts'
import { profilesFor } from '../core/profiles.ts'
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
