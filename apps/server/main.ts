import { createServer, type RequestListener } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { WebSocket, WebSocketServer } from 'ws'
import { type Peer, Room } from './room.ts'
import { tickHz } from '../../packages/sim/index.ts'
import { frameBytes } from '../../packages/protocol/voice.ts'
import { decode } from '../../packages/protocol/index.ts'

const room = new Room()
const port = Number(process.env.PORT ?? 5173)
const host = process.env.HOST ?? '127.0.0.1'
function connect(socket: WebSocket) {
  socket.on('error', () => socket.terminate())
  let session: ReturnType<Room['join']> = null
  const helloTimer = setTimeout(() => socket.close(4008, 'Handshake timeout'), 5000)
  let period = room.tick,
    count = 0,
    audioCount = 0
  const peer: Peer = {
    close: (replaced) => socket.close(replaced ? 4001 : 1000),
    voice(frame) {
      if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 4096) socket.send(frame)
    },
    send(packet) {
      if (socket.readyState !== WebSocket.OPEN) return
      if (socket.bufferedAmount > 128 * 1024) {
        socket.close(4013, 'Slow connection')
        return
      }
      if (socket.bufferedAmount > 8192 && packet.kind === 'snapshot') return
      socket.send(JSON.stringify(packet))
    },
  }
  socket.onmessage = ({ data }) => {
    if (room.tick - period >= tickHz) {
      period = room.tick
      count = 0
      audioCount = 0
    }
    if (typeof data !== 'string') {
      if (!session || !(data instanceof Uint8Array) || data.byteLength !== frameBytes) {
        socket.close(4008)
        return
      }
      // A delayed burst of speech should not disconnect the player.
      if (++audioCount <= 40) room.voice(session, peer, data)
      return
    }
    if (++count > 90 || data.length > 512) {
      socket.close(4008)
      return
    }
    const msg = decode(data)
    if (!msg) {
      socket.close(4008)
      return
    }
    if (!session && msg.kind === 'hello') {
      clearTimeout(helloTimer)
      session = room.join(peer, msg)
    } else if (session && msg.kind !== 'hello') room.receive(session, peer, msg)
    else socket.close(4008)
  }
  socket.onclose = () => {
    clearTimeout(helloTimer)
    if (session) room.leave(session, peer)
  }
}
async function clientHandler(): Promise<RequestListener> {
  if (process.argv.includes('--dev')) {
    const { createServer } = await import('vite')
    const vite = await createServer({ server: { middlewareMode: true, hmr: false } })
    return vite.middlewares
  }
  const files = new Map<string, { body: Buffer; type: string }>()
  files.set('/', { body: await readFile('dist/index.html'), type: 'text/html' })
  for (const file of await readdir('dist/assets')) {
    const path = '/assets/' + file
    files.set(path, {
      body: await readFile('dist' + path),
      type: file.endsWith('.glb')
        ? 'model/gltf-binary'
        : file.endsWith('.webp')
          ? 'image/webp'
          : file.endsWith('.mp3')
            ? 'audio/mpeg'
            : file.endsWith('.css')
              ? 'text/css'
              : 'text/javascript',
    })
  }
  return (req, res) => {
    const file = files.get(req.url?.split('?')[0] ?? '')
    if (!file) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-cache' })
    res.end(file.body)
  }
}
const server = createServer(await clientHandler())
const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 })
server.on('upgrade', (req, socket, head) => {
  const origin = req.headers.origin
  if (
    req.url !== '/game' ||
    !req.headers.host ||
    (origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host)
  ) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  sockets.handleUpgrade(req, socket, head, connect)
})
server.listen(port, host, () => console.log('Listening on http://' + host + ':' + port))
let next = performance.now()
function run() {
  const now = performance.now()
  if (now - next > 200) next = now
  while (next <= now) {
    room.update()
    next += 1000 / tickHz
  }
  setTimeout(run, Math.max(1, next - performance.now()))
}
run()
