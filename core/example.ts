import { register, freeze, resolveDraw } from './protocol.ts'
import demo from './demo.json' with { type: 'json' }
export const packet = demo.packet
export function example() {
  const cutoff = 1775001600
  const event = register(
    {
      title: 'BiliFairDraw · Demo',
      source: '1000000000000000001',
      prize: 'BFD Sticker',
      count: 3,
      reserves: 2,
      cutoff,
    },
    cutoff - 86400,
  )
  return resolveDraw(
    freeze(
      event,
      Array.from({ length: 128 }, (_, i) => ({
        uid: String(800001 + i),
        id: String(900001 + i),
        time: cutoff - 2 * i,
      })),
      demo.at,
      demo.timestamp,
    ),
    packet,
  )
}
