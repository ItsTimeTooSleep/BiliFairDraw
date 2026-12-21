import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onRequest } from '../functions/api/[[path]].ts'

test('private binding forwards only approved requests and never falls back to public fetch', async (t) => {
  const network = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('unexpected public request')
  })
  const calls: Request[] = []
  const env = {
    BFD_ORIGIN: 'https://draw.test',
    BFD_EDGE_KEY: 'a'.repeat(64),
    TURNSTILE_SECRET: 'secret',
    BFD_PRIVATE_API: {
      async fetch(request: Request) {
        calls.push(request)
        if (request.url.endsWith('/log')) throw Error('offline')
        if (request.url.endsWith('/events'))
          return Response.json(
            {},
            { status: 307, headers: { Location: 'https://other.test' } },
          )
        return Response.json([])
      },
    },
  }
  const call = (path: string, method = 'GET') =>
    onRequest({
      env,
      request: new Request(env.BFD_ORIGIN + path, {
        method,
        headers: {
          'CF-Connecting-IP': '192.0.2.5',
          'CF-Access-Client-Secret': 'untrusted',
          'X-BFD-Key': 'untrusted',
        },
      }),
    })
  assert.equal((await call('/api/admin')).status, 404)
  assert.equal((await call('/api/events', 'POST')).status, 403)
  assert.equal(calls.length, 0)
  assert.equal((await call('/api/events?before=9')).status, 200)
  assert.equal(calls[0].url, 'https://bfd.internal/api/events?before=9')
  assert.equal(calls[0].headers.get('X-BFD-Key'), env.BFD_EDGE_KEY)
  assert.equal(calls[0].headers.has('CF-Access-Client-Secret'), false)
  assert.equal(calls[0].redirect, 'manual')
  assert.equal((await call('/api/events?q=Winter+event')).status, 200)
  assert.equal(
    calls.at(-1)?.url,
    'https://bfd.internal/api/events?q=Winter+event',
  )
  assert.equal((await call('/api/events?id=' + 'b'.repeat(64))).status, 200)
  assert.equal((await call('/api/events?q=' + 'x'.repeat(121))).status, 400)
  assert.equal((await call('/api/events')).status, 502)
  assert.equal((await call('/api/log')).status, 502)
  assert.equal(network.mock.callCount(), 0)
})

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
          'CF-Connecting-IP': '192.0.2.1',
          'X-BFD-IP': 'fake',
          'X-BFD-Key': 'fake',
          'X-Turnstile': 'once',
          Cookie: 'private',
          'Content-Type': 'application/json',
        },
        body: method === 'POST' ? '{}' : null,
      }),
      env: {
        BFD_API_ORIGIN: upstream,
        BFD_ORIGIN: origin,
        BFD_EDGE_KEY: 'a'.repeat(32),
        CF_ACCESS_CLIENT_ID: 'id',
        CF_ACCESS_CLIENT_SECRET: 'access',
        TURNSTILE_SECRET: 'secret',
      },
    })
  let action = 'create'
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes('siteverify')
        ? Response.json({
            success: true,
            hostname: 'draw.example',
            action: action,
          })
        : Response.json(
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
    '/api/events/' + id + '/confirm',
    '/api/events/' + id + '/freeze',
    '/api/events/' + id + '/amend',
    '/api/events/' + id + '/cancel',
    '/api/events/' + id + '/incident',
    '/api/events/' + id + '/checks',
    ...['login', 'session', 'logout', 'collect'].map(
      (action) => '/api/events/' + id + '/' + action,
    ),
  ]) {
    action = path.endsWith('/collect') ? 'collect' : 'create'
    const r = await call(path, 'POST')
    assert.equal(r.status, 201)
    const [target, init] = mock.mock.calls.at(-1)!.arguments
    assert.equal(String(target), api + path)
    assert.equal(init!.method, 'POST')
    assert.equal(init!.redirect, 'manual')
    const headers = new Headers(init!.headers)
    assert.equal(headers.get('Authorization'), 'Bearer test')
    assert.equal(headers.get('X-Invite'), 'fixture')
    assert.equal(headers.has('Cookie'), false)
    assert.equal(headers.get('X-BFD-IP'), '192.0.2.1')
    assert.equal(headers.get('X-BFD-Key'), 'a'.repeat(32))
    assert.equal(headers.has('X-Turnstile'), false)
    assert.equal(await new Response(init!.body).text(), '{}')
  }
  const before = mock.mock.callCount()
  assert.equal((await call('/api/events', 'POST')).status, 403)
  assert.equal(mock.mock.callCount(), before + 1)
  assert.equal((await call('/api/events?before=0')).status, 400)
  assert.equal((await call('/api/events?before=9')).status, 201)
  assert.equal((await call('/api/events/' + id + '/status')).status, 201)
  assert.equal(
    (await call('/api/events/' + id + '/publication', 'POST')).status,
    201,
  )
})

test('Turnstile fails closed without any origin requests on invalid inputs', async (t) => {
  const env = {
    BFD_API_ORIGIN: 'https://origin.test',
    BFD_ORIGIN: 'https://draw.test',
    BFD_EDGE_KEY: 'a'.repeat(32),
    CF_ACCESS_CLIENT_ID: 'id',
    CF_ACCESS_CLIENT_SECRET: 'token',
    TURNSTILE_SECRET: 'secret',
  }
  const call = (token: string, config: typeof env = env) =>
    onRequest({
      env: config,
      request: new Request('https://draw.test/api/events', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '192.0.2.3', 'X-Turnstile': token },
        body: '{}',
      }),
    })
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL) => {
      assert.equal(
        String(url),
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      )
      return Response.json({
        success: true,
        hostname: 'untrusted.test',
        action: 'create',
      })
    },
  )
  assert.equal((await call('')).status, 403)
  assert.equal((await call('x', { ...env, BFD_EDGE_KEY: '' })).status, 502)
  assert.equal((await call('x', { ...env, TURNSTILE_SECRET: '' })).status, 502)
  assert.equal(mock.mock.callCount(), 0)
  assert.equal((await call('x')).status, 403)
  assert.equal(mock.mock.callCount(), 1)
})

test('only public reads use edge cache and completed proofs get long TTL', async (t) => {
  const env = {
    BFD_API_ORIGIN: 'https://origin.test',
    BFD_ORIGIN: 'https://draw.test',
    BFD_EDGE_KEY: 'a'.repeat(32),
    CF_ACCESS_CLIENT_ID: 'id',
    CF_ACCESS_CLIENT_SECRET: 'token',
    TURNSTILE_SECRET: 'secret',
  }
  const cache = new Map<string, Response>()
  const tasks: Promise<unknown>[] = []
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: {
      default: {
        match: (key: string) => cache.get(key)?.clone(),
        put: async (key: string, res: Response) => {
          cache.set(key, res)
        },
      },
    },
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'caches')
  })
  const path = 'https://draw.test/api/events/' + 'a'.repeat(64)
  const call = (suffix: string, method = 'GET') =>
    onRequest({
      env,
      request: new Request(path + suffix, {
        method,
        headers: { 'CF-Connecting-IP': '192.0.2.3' },
      }),
      waitUntil: (p) => tasks.push(p),
    })
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL) =>
      Response.json(
        { ok: true },
        { headers: String(url).endsWith('a') ? { 'X-BFD-Final': '1' } : {} },
      ),
  )
  await call('/status')
  await call('')
  await call('/session', 'POST')
  await Promise.all(tasks)
  assert.equal(cache.size, 2)
  assert.equal(
    cache.get(path + '/status')?.headers.get('Cache-Control'),
    'public, max-age=3',
  )
  assert.equal(
    cache.get(path)?.headers.get('Cache-Control'),
    'public, max-age=86400',
  )
  assert.equal((await call('')).headers.get('Cache-Control'), 'no-store')
  assert.equal(mock.mock.callCount(), 3)
})
