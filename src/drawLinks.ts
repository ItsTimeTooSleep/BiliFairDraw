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
