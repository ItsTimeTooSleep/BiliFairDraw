// Prepended only to the test copy of the service worker. No network calls to Bilibili.
globalThis.fetch = async (input) => {
  const u = new URL(input)
  if (u.hostname !== 'api.bilibili.com') throw Error('Unexpected origin')
  const payload = (data) => Response.json({ code: 0, data })
  if (u.pathname.endsWith('/reaction'))
    return payload({
      items: [10, 30].flatMap((mid) => [
        { mid, action: '赞了' },
        { mid, action: '转发了' },
      ]),
      has_more: false,
    })
  if (u.pathname.endsWith('/nav')) return payload({ mid: 42, isLogin: true })
  if (u.pathname.endsWith('/relation'))
    return payload({ be_relation: { attribute: 2 } })
  if (u.pathname.endsWith('/detail'))
    return payload({
      item: {
        modules: {
          module_author: { mid: 42 },
          module_stat: { like: { count: 2 }, forward: { count: 2 } },
        },
        basic: { comment_type: 17, comment_id_str: '91919191919' },
      },
    })
  if (u.pathname.endsWith('/view')) return payload({ aid: 123 })
  const pn = Number(u.searchParams.get('pn'))
  const replies = Array.from({ length: pn === 1 ? 20 : 1 }, (_, i) => {
    const n = (pn - 1) * 20 + i
    return {
      rcount: 0,
      rpid_str: (123456789012345678n + BigInt(n)).toString(),
      mid: n + 10,
      ctime: 1700000000 + n,
      content: { message: n === 0 || n === 20 || n === 1 ? '抽奖' : '普通' },
      member: {
        level_info: { current_level: n === 1 ? 2 : 5 },
        vip: { vipStatus: 1 },
      },
    }
  })
  return payload({ page: { count: 21, num: pn }, replies })
}
