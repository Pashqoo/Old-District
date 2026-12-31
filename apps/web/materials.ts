export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  return canvas
}
export function surface(kind: 'road' | 'concrete' | 'grass' | 'brick' | 'paving') {
  const rand = random(132)
  return paint(512, 512, (c) => {
    c.fillStyle = {
      road: '#646365',
      concrete: '#b6ad98',
      grass: '#7e8644',
      brick: '#af7957',
      paving: '#a69f91',
    }[kind]
    c.fillRect(0, 0, 512, 512)
    const size = kind === 'paving' ? 64 : 16
    if (kind === 'paving' || kind === 'brick') {
      c.fillStyle = '#322e2566'
      for (let y = 0; y < 512; y += size) {
        c.fillRect(0, y, 512, 1.8)
        for (let x = -size; x < 512; x += 2 * size) {
          const x0 = x + ((y / size) % 2) * size
          c.fillStyle = '#322e2555'
          c.fillRect(x0, y, 1.6, size)
          c.fillStyle = rand() < 0.5 ? '#fff1' : '#0001'
          c.fillRect(x0, y, size * 2, size)
        }
      }
    }
    for (let i = 0; i < 1100; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        r = rand() * 50
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, rand() < 0.5 ? '#28160418' : '#ffefd512')
      g.addColorStop(1, '#0000')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    const pixels = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grain = (rand() - 0.5) * (kind === 'road' || kind === 'grass' ? 65 : 32)
      for (let j = 0; j < 3; j++) pixels.data[i + j] += grain
    }
    c.putImageData(pixels, 0, 0)
    if (kind === 'road') {
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = '#2825268c'
        c.lineWidth = 1 + rand()
        let x = rand() * 512,
          y = rand() * 512
        c.beginPath()
        c.moveTo(x, y)
        for (let j = 0; j < 18; j++) {
          x += rand() * 14 - 6
          y += rand() * 7
          c.lineTo(x, y)
        }
        c.stroke()
      }
    }
    if (kind === 'grass') {
      for (let i = 0; i < 3000; i++) {
        c.fillStyle = rand() < 0.5 ? '#d9cd6d75' : '#3238197a'
        c.fillRect(rand() * 512, rand() * 512, 1, 6 * rand())
      }
    }
  })
}
export function sign(title: string, bg: string, fg: string) {
  return paint(1024, 180, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 180)
    c.strokeStyle = fg
    c.lineWidth = 4
    c.strokeRect(9, 9, 1006, 162)
    c.font = '900 126px Arial'
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(title, 512, 100, 940)
  })
}
export function facade(columns: number, seed: number) {
  const rand = random(seed)
  const width = columns * 128
  return paint(width, 640, (c) => {
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < 5; j++) {
        c.save()
        c.translate(i * 128, j * 128)
        c.fillStyle = ['#b9b29f', '#d3c8b3', '#c8bcaa', '#c9beb0'][Math.floor(rand() * 4)]
        c.fillRect(0, 0, 128, 128)
        c.strokeStyle = '#615a50'
        c.lineWidth = 2
        c.strokeRect(0, 0, 128, 128)
        for (let k = 0; k < 16; k++) {
          c.fillStyle = '#41352110'
          c.fillRect(20 + rand() * 84, 85, rand() * 7, rand() * 43)
        }
        c.fillStyle = '#454643'
        c.fillRect(29, 23, 71, 66)
        c.fillStyle = rand() < 0.25 ? '#6a5246' : '#fff4d6'
        c.fillRect(32, 26, 65, 61)
        for (let k = 0; k < 3; k++) {
          const x = 35 + k * 21
          const g = c.createLinearGradient(0, 26, 0, 85)
          g.addColorStop(0, rand() < 0.12 ? '#ffc677' : '#34424e')
          g.addColorStop(1, rand() < 0.4 ? '#98a6a6' : '#566874')
          c.fillStyle = g
          c.fillRect(x, 29, 18, 55)
          if (rand() < 0.6) {
            c.fillStyle = '#f9ebce77'
            c.fillRect(x, 29, rand() * 16, 55)
          }
          if (k === 2) {
            c.fillStyle = '#d5ccba'
            c.fillRect(x, 47, 18, 2)
          }
        }
        c.fillStyle = '#291e1844'
        c.fillRect(30, 88, 74, 7)
        c.fillStyle = '#e7e1d4'
        c.fillRect(28, 86, 75, 3)
        c.restore()
      }
    }
    const p = c.getImageData(0, 0, width, 640)
    for (let i = 0; i < p.data.length; i += 4) {
      const n = (rand() - 0.5) * 27
      for (let j = 0; j < 3; j++) p.data[i + j] += n
    }
    c.putImageData(p, 0, 0)
  })
}

export function litWindows(face: HTMLCanvasElement, seed: number) {
  const rand = random(seed * 71)
  return paint(face.width / 2, face.height / 2, (c) => {
    c.scale(0.5, 0.5)
    c.fillStyle = '#000'
    c.fillRect(0, 0, face.width, face.height)
    for (let x = 0; x < face.width; x += 128)
      for (let y = 0; y < face.height; y += 128) {
        if (rand() > 0.27) continue
        const shade = c.createLinearGradient(0, y + 29, 0, y + 84)
        shade.addColorStop(0, rand() > 0.25 ? '#ffcd83' : '#ccdeef')
        shade.addColorStop(1, '#6a4328')
        for (let k = 0; k < 3; k++) {
          c.fillStyle = shade
          c.fillRect(x + 35 + k * 21, y + 29, 18, 55)
        }
        c.fillStyle = '#392e29'
        c.fillRect(x + 77, y + 47, 18, 2)
      }
  })
}

export function frost(base: HTMLCanvasElement, road: boolean) {
  const rand = random(992)
  return paint(base.width, base.height, (c) => {
    c.drawImage(base, 0, 0)
    c.fillStyle = road ? '#e4edf558' : '#e4edf5c9'
    c.fillRect(0, 0, base.width, base.height)
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = rand() < 0.5 ? '#ffffff49' : '#7b84921c'
      c.fillRect(rand() * base.width, rand() * base.height, 2, 2)
    }
  })
}
