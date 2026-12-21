type Context = {
  request: Request
  env: {
    BFD_PRIVATE_API?: { fetch(request: Request): Promise<Response> }
    BFD_API_ORIGIN?: string
    BFD_ORIGIN?: string
    BFD_EDGE_KEY?: string
    CF_ACCESS_CLIENT_ID?: string
    CF_ACCESS_CLIENT_SECRET?: string
    TURNSTILE_SECRET?: string
  }
  waitUntil?: (p: Promise<unknown>) => void
}
const fail = (status: number, error = 'unavailable') =>
  Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
export async function onRequest({ request, env, waitUntil }: Context) {
  const url = new URL(request.url)
  const path = url.pathname
  const post = request.method === 'POST'
  const allowed = post
    ? /^\/api\/events(?:\/[0-9a-f]{64}\/(?:confirm|freeze|amend|cancel|incident|checks|profiles|collect|login|session|logout|publication))?$/.test(
        path,
      )
    : request.method === 'GET' &&
      /^\/api\/(?:log|events(?:\/[0-9a-f]{64}(?:\/(?:collection|status))?)?)$/.test(
        path,
      )
  if (!allowed) return fail(404, 'missing')
  const query = new URLSearchParams()
  for (const [key, value] of url.searchParams) {
    if (
      post ||
      query.has(key) ||
      !(
        (path === '/api/log' && key === 'after' && /^\d{1,15}$/.test(value)) ||
        (path === '/api/events' &&
          ((key === 'before' && /^[1-9]\d{0,14}$/.test(value)) ||
            (key === 'q' && value.length <= 120) ||
            (key === 'id' && /^[a-f0-9]{64}$/.test(value)) ||
            (key === 'source' && /^(?:BV\w{10}|[1-9]\d{0,19})$/.test(value))))
      )
    )
      return fail(400, 'invalid')
    query.set(key, value)
  }
  url.search = query.toString()
  try {
    const service = env.BFD_PRIVATE_API
    const ip = request.headers.get('CF-Connecting-IP')
    if (
      !ip ||
      url.origin !== env.BFD_ORIGIN ||
      !env.BFD_EDGE_KEY ||
      env.BFD_EDGE_KEY.length < 32 ||
      !env.TURNSTILE_SECRET
    )
      return fail(502)
    const headers = new Headers({
      'X-BFD-Key': env.BFD_EDGE_KEY,
      'X-BFD-IP': ip,
    })
    let upstream = 'https://bfd.internal'
    if (!service) {
      const endpoint = new URL(env.BFD_API_ORIGIN || '')
      if (
        endpoint.protocol !== 'https:' ||
        endpoint.origin === url.origin ||
        endpoint.origin !== env.BFD_API_ORIGIN ||
        !env.CF_ACCESS_CLIENT_ID ||
        !env.CF_ACCESS_CLIENT_SECRET
      )
        return fail(502)
      upstream = endpoint.origin
      headers.set('CF-Access-Client-Id', env.CF_ACCESS_CLIENT_ID)
      headers.set('CF-Access-Client-Secret', env.CF_ACCESS_CLIENT_SECRET)
    }
    const cache =
      !post &&
      !query.has('q') &&
      !query.has('id') &&
      typeof caches !== 'undefined'
        ? (caches as CacheStorage & { default?: Cache }).default
        : undefined
    const publicHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    const cached = await cache?.match(url.href)
    if (cached) return new Response(cached.body, { headers: publicHeaders })
    if (post) {
      const size = Number(request.headers.get('Content-Length'))
      if (size > (path.endsWith('/freeze') ? 48 * 1024 * 1024 : 128 * 1024))
        return fail(413, 'invalid')
      for (const key of [
        'Content-Type',
        'Authorization',
        'X-Invite',
        'X-BFD-Device',
      ]) {
        const value = request.headers.get(key)
        if (value) headers.set(key, value)
      }
      const action =
        path === '/api/events'
          ? 'create'
          : path.endsWith('/collect')
            ? 'collect'
            : ''
      if (action) {
        const token = request.headers.get('X-Turnstile')
        if (!token || token.length > 2048) return fail(403, 'challenge')
        const verified = await fetch(
          'https://challenges.cloudflare.com/turnstile/v0/siteverify',
          {
            method: 'POST',
            body: new URLSearchParams({
              secret: env.TURNSTILE_SECRET,
              response: token,
              remoteip: ip,
            }),
            redirect: 'manual',
            signal: AbortSignal.timeout(8000),
          },
        )
        if (!verified.ok) return fail(503, 'challenge')
        const result = await verified.json()
        if (
          result.success !== true ||
          result.hostname !== url.hostname ||
          result.action !== action
        )
          return fail(403, 'challenge')
      }
    }
    const target = new URL(path + url.search, upstream)
    const init: RequestInit = {
      method: request.method,
      headers,
      body: post ? request.body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(65000),
    }
    const response = service
      ? await service.fetch(new Request(target, init))
      : await fetch(target, init)
    // Workers with older compatibility dates require manual redirect handling.
    if (response.status >= 300 && response.status < 400) return fail(502)
    if (!response.headers.get('content-type')?.startsWith('application/json'))
      return fail(502)
    const reply = new Response(response.body, {
      status: response.status,
      headers: publicHeaders,
    })
    // Only completed, immutable proofs can have a long lifetime. Never cache errors or POSTs.
    const ttl =
      response.headers.get('X-BFD-Final') === '1'
        ? 86400
        : path === '/api/events'
          ? 30
          : response.headers.get('X-BFD-Frozen') === '1' ||
              path.endsWith('/status') ||
              path.endsWith('/collection') ||
              path === '/api/log'
            ? 3
            : 0
    if (cache && ttl && response.status === 200 && waitUntil) {
      const copy = reply.clone()
      copy.headers.set('Cache-Control', 'public, max-age=' + ttl)
      waitUntil(cache.put(url.href, copy).catch(() => {}))
    }
    return reply
  } catch {
    return fail(502)
  }
}
