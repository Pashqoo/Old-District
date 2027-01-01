import { billboards } from '../../world/places.ts'
import type { Mesh } from './geometry.ts'
import { paint, random } from './materials.ts'
import { frontage } from './places.ts'

function poster(brand: (typeof billboards)[number]['brand']) {
  const rand = random(1996)
  return paint(768, 384, (c) => {
    const paper = '#fff6d8',
      navy = '#152952'
    const bg = c.createLinearGradient(0, 0, 768, 384)
    bg.addColorStop(0, brand === 'Pepsi' ? '#21539f' : brand === 'МММ' ? '#fff5ce' : navy)
    bg.addColorStop(1, brand === 'Pepsi' ? '#091b44' : brand === 'МММ' ? '#c2af7b' : '#276589')
    c.fillStyle = bg
    c.fillRect(0, 0, 768, 384)
    c.textAlign = 'center'
    function text(label: string, x: number, y: number, width: number, font: string, color = paper) {
      c.font = font
      c.fillStyle = color
      c.fillText(label, x, y, width)
    }
    if (brand === 'Pepsi') {
      for (let i = 0; i < 200; i++) {
        c.strokeStyle = '#a2d8ff59'
        c.beginPath()
        c.arc(rand() * 768, rand() * 384, rand() * 8, 0, 2 * Math.PI)
        c.stroke()
      }
      c.save()
      c.translate(185, 189)
      c.rotate(-0.2)
      c.fillStyle = paper
      c.beginPath()
      c.arc(0, 0, 143, 0, 2 * Math.PI)
      c.fill()
      c.beginPath()
      c.arc(0, 0, 135, 0, 2 * Math.PI)
      c.clip()
      c.fillStyle = '#d4202e'
      c.fill(new Path2D('M-150 -150H150V-52C50 58 -35 -115 -150 0Z'))
      c.fillStyle = '#164590'
      c.fill(new Path2D('M-150 150H150V-6C50 104 -35 -69 -150 46Z'))
      c.restore()
      text('PEPSI', 535, 215, 390, 'italic 1000 126px Arial')
      text('ВЫБОР НОВОГО ПОКОЛЕНИЯ', 530, 273, 394, 'bold 29px Arial')
    } else if (brand === 'МММ') {
      c.fillStyle = '#802428'
      c.fillRect(0, 293, 768, 91)
      for (let i = 0; i < 3; i++) {
        const x = 52 + i * 103
        c.fillStyle = ['#a52e28', '#1e553d', '#252827'][i]
        c.fill(new Path2D(`M${x} 255v-170h27l23 72 22-72h28v170h-26v-90l-24 77-24-77v90Z`))
      }
      text('Я не халявщик,', 566, 150, 345, 'italic bold 51px Georgia', navy)
      text('я — партнёр!', 566, 222, 347, 'italic bold 56px Georgia', navy)
      text('А О   « М М М »     •     1 9 9 4', 384, 355, 682, 'bold 48px Georgia')
    } else {
      c.strokeStyle = '#ceab58'
      c.lineWidth = 7
      c.strokeRect(16, 16, 736, 352)
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(294, 62 + i * 18)
        c.bezierCurveTo(348, 15 + i * 18, 407, 112 + i * 18, 474, 62 + i * 18)
        c.stroke()
      }
      text('Балтика', 384, 237, 663, 'bold 159px Georgia')
      text('С А Н К Т - П Е Т Е Р Б У Р Г', 384, 321, 547, 'bold 38px Georgia', '#efcf83')
    }
    for (let i = 0; i < 768; i += 128) {
      c.fillStyle = '#35261335'
      c.fillRect(i, 0, 2, 384)
      c.fillStyle = '#fff7e339'
      c.fillRect(i + 2, 0, 2, 384)
    }
    for (let i = 0; i < 6200; i++) {
      c.fillStyle = rand() < 0.5 ? '#38241331' : '#fff1c32a'
      c.fillRect(rand() * 768, rand() * 384, rand() * 3, rand() * 2)
    }
  })
}
export function advertising(mesh: Mesh) {
  for (const { x, z, dx, dz, brand } of billboards) {
    const { box, panel, pos } = frontage(mesh, x, z, dx, dz)
    box(0, 0.32, 0, 0.6, 0.43, 0.6, '#837f71')
    mesh.rod(pos(0, 0.47, -0.13), pos(0, 4.27, -0.13), 0.156, '#53605e', 10)
    box(0, 4.16, 0, 5.92, 3.04, 0.18, '#494c48')
    panel(0, 4.16, 0.1, 5.78, 2.89, poster(brand))
    for (const s of [-1, 1]) {
      box(0, 4.16 + s * 1.1, -0.14, 5.75, 0.08, 0.09, '#737670')
      mesh.rod(pos(0, 1.98, 0), pos(s * 1.8, 3.06, -0.14), 0.045, '#535956')
    }
  }
}
