import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onRequest } from '../functions/api/[[path]].ts'

test('Pages routes only application API paths to the configured origin', async (t) => {
  const origin = 'https://draw.example'
  const api = 'https://api.example'
  const id = '2'.repeat(64)
  const call = (path: string, method = 'GET', upstream = api) =>
    onRequest({
      request: new Request(origin + path, {
        method,
        headers: {
          Authorization: 'Bearer test',
          'X-Invite': 'fixture',
          Cookie: 'private',
          'Content-Type': 'application/json',
        },
        body: method === 'POST' ? '{}' : null,
      }),
      env: { BFD_API_ORIGIN: upstream },
    })
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { ok: true },
      { status: 201, headers: { 'Set-Cookie': 'private' } },
    ),
  )
  for (const path of [
    '/api/admin',
    '/api/admin/retry',
    '/assets/site.js',
    '/api/events/123',
    '/api/events/' + id + '/session',
    '/api/events/' + id + '/login',
    '/api/events/' + id + '/collect',
    '/api/log/extra',
  ]) {
    assert.equal((await call(path)).status, 404)
  }
  assert.equal((await call('/api/log', 'POST')).status, 404)
  for (const value of ['', origin, 'http://api.example'])
    assert.equal((await call('/api/events', 'GET', value)).status, 502)
  assert.equal(mock.mock.callCount(), 0)
  for (const path of [
    '/api/log',
    '/api/events',
    '/api/events/' + id,
    '/api/events/' + id + '/collection',
  ]) {
    const r = await call(path)
    const [target, init] = mock.mock.calls.at(-1)!.arguments
    assert.equal(String(target), api + path)
    assert.equal(new Headers(init!.headers).has('authorization'), false)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    assert.equal(r.headers.has('set-cookie'), false)
  }
  for (const path of [
    '/api/events',
    '/api/events/' + id + '/freeze',
    '/api/events/' + id + '/amend',
    '/api/events/' + id + '/checks',
    ...['login', 'session', 'logout', 'collect'].map(
      (action) => '/api/events/' + id + '/' + action,
    ),
  ]) {
    const r = await call(path, 'POST')
    assert.equal(r.status, 201)
    const [target, init] = mock.mock.calls.at(-1)!.arguments
    assert.equal(String(target), api + path)
    assert.equal(init!.method, 'POST')
    assert.equal(init!.redirect, 'error')
    const headers = new Headers(init!.headers)
    assert.equal(headers.get('Authorization'), 'Bearer test')
    assert.equal(headers.get('X-Invite'), 'fixture')
    assert.equal(headers.has('Cookie'), false)
    assert.equal(await new Response(init!.body).text(), '{}')
  }
})
