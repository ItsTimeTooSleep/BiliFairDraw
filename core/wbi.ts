import { md5 } from '@noble/hashes/legacy'
import { bytesToHex } from '@noble/hashes/utils'

// Shared Bilibili Web API query format. These public image names come from /nav.
// MD5 is limited to API compatibility and never used for draw commitments.
const order = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
]
function imageName(url: unknown) {
  const name =
    typeof url === 'string' && url.match(/\/([a-zA-Z0-9]{32})\.[^/]+$/)?.[1]
  if (!name) throw Error('capture')
  return name
}
export function webQuery(images: { img_url: string; sub_url: string }) {
  const names = imageName(images?.img_url) + imageName(images?.sub_url)
  const mix = order.map((i) => names[i]).join('')
  return (params: Record<string, string | number>) => {
    const fields: Record<string, string | number> = {
      ...params,
      wts: Math.floor(Date.now() / 1000),
    }
    const query = Object.keys(fields)
      .sort()
      .map((key) => {
        const value = String(fields[key]).replace(/[!'()*]/g, '')
        return encodeURIComponent(key) + '=' + encodeURIComponent(value)
      })
      .join('&')
    return query + '&w_rid=' + bytesToHex(md5(query + mix))
  }
}
