// Only the application API is public. Admin endpoints stay on the VPS.
type Context = { request: Request; env: { BFD_API_ORIGIN?: string } }
export async function onRequest({ request, env }: Context) {
  const url = new URL(request.url)
  const allowed =
    (request.method === 'GET' &&
      /^\/api\/(?:log|events(?:\/[0-9a-f]{64}(?:\/collection)?)?)$/.test(url.pathname)) ||
    (request.method === 'POST' &&
      /^\/api\/events(?:\/[0-9a-f]{64}\/(?:freeze|amend|checks|profiles|collect|login|session|logout))?$/.test(url.pathname))
  if (!allowed) return Response.json({ error: 'missing' }, { status: 404 })
  const unavailable = () =>
    Response.json(
      { error: 'unavailable' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  try {
    const upstream = new URL(env.BFD_API_ORIGIN || '')
    if (
      upstream.protocol !== 'https:' ||
      upstream.origin === url.origin ||
      upstream.username ||
      upstream.password ||
      upstream.pathname !== '/' ||
      upstream.search ||
      upstream.hash
    )
      return unavailable()
    const headers = new Headers()
    if (request.method === 'POST') {
      for (const key of ['Content-Type', 'Authorization', 'X-Invite']) {
        const value = request.headers.get(key)
        if (value) headers.set(key, value)
      }
    }
    const response = await fetch(new URL(url.pathname, upstream), {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'error',
    })
    if (!response.headers.get('content-type')?.startsWith('application/json'))
      return unavailable()
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return unavailable()
  }
}
