export const ownsDraw = (id: string) => !!localStorage.getItem('owner.' + id)
export function drawLocation(
  event: { id: string; rulesHash: string },
  manage = false,
) {
  return {
    name: manage ? 'manage' : 'draw',
    params: { id: event.id },
    hash: '#' + event.rulesHash,
  }
}

export function sourceURL(source: string) {
  return source.startsWith('BV')
    ? `https://www.bilibili.com/video/${source}`
    : `https://t.bilibili.com/${source}`
}
