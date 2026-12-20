import { timedRules, reviewList } from './review-fixture.ts'
export const serverRules = { ...timedRules, collection: 'server' as const }
export function simulatedBili() {
  let incomplete = false,
    author = 42
  const log: string[] = []
  const send: typeof fetch = async (input, options) => {
    const url = new URL(String(input))
    const path = url.pathname
    log.push(path)
    const reply = (data: unknown) => Response.json({ code: 0, data })
    if (path.endsWith('/generate'))
      return reply({
        url: 'https://account.bilibili.com/mock',
        qrcode_key: 'sample',
      })
    if (path.endsWith('/poll'))
      return Response.json(
        { code: 0, data: { code: 0 } },
        {
          headers: {
            'Set-Cookie':
              'mock=demo; Secure; Domain=.bilibili.com; Path=/; HttpOnly',
          },
        },
      )
    const signed = new Headers(options?.headers).get('cookie') === 'mock=demo'
    if (path.endsWith('/nav'))
      return reply({
        mid: 42,
        uname: '测试作者',
        isLogin: signed,
        wbi_img: {
          img_url: 'https://example.org/' + 'a'.repeat(32) + '.png',
          sub_url: 'https://example.org/' + 'b'.repeat(32) + '.png',
        },
      })
    if (path.endsWith('/view'))
      return reply({ aid: 123, owner: { mid: author }, stat: { reply: 7 } })
    if (path.endsWith('/relation') && signed)
      return reply({ be_relation: { attribute: 2, mtime: serverRules.cutoff } })
    if (path.endsWith('/main'))
      return reply({
        cursor: { is_end: true, all_count: incomplete ? 8 : 7 },
        replies: [
          ...reviewList,
          { ...reviewList[0], id: '555', time: 1700000099 },
          { uid: '55', id: '556', time: serverRules.cutoff + 1 },
        ].map((row) => ({
          mid: row.uid,
          rpid: row.id,
          ctime: row.time,
          rcount: 0,
          member: { uname: 'User' + row.uid },
          content: { message: 'test' },
        })),
      })
    throw Error('Unexpected fixture request')
  }
  return {
    send,
    log,
    truncate: (value: boolean) => {
      incomplete = value
    },
    author: (value: number) => {
      author = value
    },
  }
}
