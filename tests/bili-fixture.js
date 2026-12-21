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
  if (u.pathname.endsWith('/nav'))
    return payload({
      mid: 42,
      isLogin: true,
      wbi_img: {
        img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
        sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
      },
    })
  if (u.pathname.endsWith('/relation'))
    return payload({
      be_relation: {
        attribute:
          u.searchParams.get('mid') === '12'
            ? 0
            : u.searchParams.get('mid') === '11'
              ? 6
              : 2,
        mtime:
          { 10: 1775001601, 12: 0, 11: 1775001600 }[
            u.searchParams.get('mid')
          ] ?? 1700000000,
      },
    })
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
  if (u.pathname.endsWith('/view'))
    return payload({ aid: 123, owner: { mid: 42 } })
  if (!u.pathname.endsWith('/reply/wbi/main') || !u.searchParams.has('w_rid'))
    throw Error('Unexpected comment request')
  const pn = u.searchParams.has('pagination_str') ? 2 : 1
  const replies = Array.from({ length: pn === 1 ? 20 : 1 }, (_, i) => {
    const n = (pn - 1) * 20 + i
    return {
      rcount: 0,
      rpid_str: (123456789012345678n + BigInt(n)).toString(),
      mid: n + 10,
      ctime: 1700000000 + n,
      content: {
        message:
          n === 0
            ? '抽奖！希望大家都能收到喜欢的礼物。\n' +
              '这是需要展开才能看全的评论。'.repeat(6)
            : n === 20 || n === 1
              ? '抽奖'
              : '普通',
      },
      member: {
        uname: '观众' + n,
        avatar: 'https://i0.hdslb.com/bfs/face/test.jpg',
        level_info: { current_level: n === 1 ? 2 : 5 },
        vip: { vipStatus: 1 },
      },
    }
  })
  return payload({
    cursor: {
      all_count: 21,
      is_end: pn === 2,
      pagination_reply: { next_offset: 'page2' },
    },
    replies,
  })
}
