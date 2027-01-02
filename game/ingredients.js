'use strict'

// 食材与成品共用 100 × 100 的绘图坐标，每种食物只需绘制一次。
function createFoodPainter(target, makeCanvas) {
  const cache = {}
  const brown = '#865336'
  const cream = '#fff9db'
  let ctx, seed

  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  function wash(top, bottom, y1 = 12, y2 = 90) {
    const color = ctx.createLinearGradient(0, y1, 12, y2)
    color.addColorStop(0, top)
    color.addColorStop(1, bottom)
    return color
  }

  function paint(fill, edge, width) {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = width
      ctx.stroke()
    }
  }

  // 两个坐标为直线，四个为二次曲线，六个为三次曲线。
  function shape(fill, edge, width, start, ...segments) {
    ctx.beginPath()
    ctx.moveTo(...start)
    for (const points of segments) {
      if (points.length === 2) ctx.lineTo(...points)
      else if (points.length === 4) ctx.quadraticCurveTo(...points)
      else ctx.bezierCurveTo(...points)
    }
    if (fill) ctx.closePath()
    paint(fill, edge, width)
  }

  function stroke(color, width, ...points) {
    shape(null, color, width, ...points)
  }

  function oval(x, y, rx, ry, fill, edge, width = 1.3, angle = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(rx, ry)
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, 2 * Math.PI)
    ctx.restore()
    paint(fill, edge, width)
  }

  function place(x, y, angle, scale, draw) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(scale, scale)
    draw()
    ctx.restore()
  }

  function eggs() {
    function shell() {
      shape(wash('#ffe5b4', '#cc7742', -30, 22), brown, 1.65, [0,-30],
        [13,-30,22,-7,21,5], [20,32,-21,32,-21,4], [-21,-11,-12,-30,0,-30])
      shape('#b965352e', null, 0, [-20,7], [-5,23,18,10,17,-12], [32,26,-14,35,-20,7])
      stroke('#fff2ca', 2, [-16,-7], [-13,-20,-5,-24])
      oval(-12, -10, 2.5, 4, '#fff8d4', null, 0, 0.3)
      for (let i = 0; i < 38; i++) {
        const a = random()*6.28, r = Math.sqrt(random())
        oval(Math.cos(a)*17*r, Math.sin(a)*22*r-2, 0.3+random()*0.65, 0.65, '#a5522580')
      }
    }
    place(54, 41, 0.34, 1.06, shell)
    place(29, 57, -0.46, 1.03, shell)
    place(63, 64, -0.36, 1, () => {
      shape('#e5bd95', brown, 1.6, [-28,-2], [-31,30,29,33,29,-1], [15,-12,-23,-15,-28,-2])
      oval(0,-3,29,18,'#fffae9',brown,1.4)
      oval(-2,-2,16,11,'#f3a12a','#d48027',1.1)
      oval(-3,-4,13,8,'#ffcb41')
      stroke('#fff1ab',2.6,[-12,-5],[-9,-10,-2,-9])
      oval(5,-8,1.6,1.1,cream)
    })
  }

  function lettuce() {
    function leaf(light, dark) {
      shape(wash(light,dark,-52,0),'#58682c',1.45,[0,0],[-14,-1,-23,-12,-22,-20],
        [-32,-24,-29,-36,-23,-36],[-26,-48,-15,-50,-11,-46],[-8,-59,4,-57,9,-50],
        [19,-55,27,-44,22,-37],[33,-35,28,-22,23,-21],[23,-11,14,-3,0,0])
      stroke('#eff5b2',1.7,[-22,-40],[-20,-47,-11,-43],[-6,-54,6,-52,8,-46],[19,-50,21,-43,19,-38])
      shape('#fff8beaa',null,0,[-4,0],[3,-16,2,-27,-4,-45],[6,-28,7,-12,3,0])
      for (const side of [-1,1]) {
        stroke('#eff7b799',1.7,[0,-10],[side*16,-21,side*16,-34])
        stroke('#647d365e',1.2,[side*6,-22],[side*10,-28,side*9,-35])
        stroke('#fff5b9b0',1.2,[side*12,-24],[side*19,-27,side*21,-32])
      }
    }
    place(42,62,-0.28,1,()=>leaf('#c5dc68','#659444'))
    place(48,65,0.66,1.04,()=>leaf('#dfe97f','#598b45'))
    place(50,79,-0.83,1.04,()=>leaf('#b9d864','#6c9c46'))
    place(45,83,0.9,1,()=>leaf('#a6cb57','#709140'))
    place(52,89,-0.25,0.94,()=>leaf('#e3e990','#86b248'))
    stroke('#fff1b7',3,[46,85],[53,87,59,84])
  }

  function sweetPotato() {
    shape(wash('#cf6876','#843951'), '#723947',1.8,[5,70], [12,56,12,34,38,25],
      [56,18,69,24,80,15],[87,12,90,20,85,26],[82,38,78,61,61,67],[44,74,27,72,13,78],[5,81,3,77,5,70])
    stroke('#ec9791',3,[17,51],[29,25,55,30,66,25])
    for (let i=0;i<30;i++) {
      const x=17+random()*57, y=67-x*0.5+(random()-0.5)*23
      stroke(i%3 ? '#77323f99':'#ffe2b1aa',1.3,[x,y],[x+2,y+2])
    }
    place(65,62,-0.65,1,()=>{
      shape('#a74c65','#783945',1.6,[-25,-7],[-32,26,17,35,25,3],[23,-15])
      oval(0,-5,27,22,'#ffbc45',brown,1.7)
      oval(0,-5,24,19,wash('#ffde72','#f29a23',-24,14),'#fff2ae',1.3)
      for(let i=0;i<17;i++) {
        const angle=i*0.37
        stroke(i%2 ? '#db762d80':'#fff4a2a0',1.4,[Math.cos(angle)*14,Math.sin(angle)*11-5],
          [Math.cos(angle)*21,Math.sin(angle)*16-5])
      }
      stroke('#ffef9e',2.4,[-17,-11],[-10,-19,2,-18])
      oval(0,-4,8,6,'#ffd054')
    })
  }

  function broccoli() {
    shape(wash('#80ae44','#d5db80'), '#506330',1.8,[22,45],[40,53,41,67,39,84],
      [47,90,57,90,64,83],[59,62,68,57,78,49],[71,42],[58,56,56,53],[59,33],[45,32],[44,53],[31,40])
    stroke('#f3f5af',2.5,[45,82],[49,63,44,58])
    stroke('#84994b',2,[55,84],[51,62,65,53])
    oval(52,83,12,4.5,'#ebeb9a','#68743c',1.4)
    for (const [x,y,r] of [[30,34,18],[70,34,18],[50,26,20],[23,48,17],[74,48,18],[48,47,21]]) {
      place(x,y,0,r/20,()=>{
        shape(wash('#96c961','#347343',-18,17),'#3d6038',1.6,[-20,0],[-23,-8,-18,-13,-13,-13],
          [-12,-20,-3,-22,2,-18],[10,-22,16,-16,16,-12],[23,-11,24,-1,20,3],
          [24,12,14,16,10,14],[6,20,-6,21,-10,15],[-18,17,-25,8,-20,0])
        for(let i=0;i<72;i++) {
          const a=random()*6.28, d=Math.sqrt(random())
          const u=17*d*Math.cos(a), v=15*d*Math.sin(a)
          oval(u,v,1.6,1.5,v+u*0.4>4?'#275c3d77':'#d6eb7290')
        }
        stroke('#d7ee8a',1.7,[-16,-6],[-14,-12,-9,-11],[-8,-17,0,-15])
      })
    }
  }

  function corn() {
    place(51,49,0.7,1,()=>{
      shape('#f9b43c',brown,2,[-21,23],[-24,-20,-18,-42,0,-44],[18,-44,23,-21,21,25],[2,44,-21,23])
      for(let row=0; row<7; row++) {
        const y=-40+row*9
        const w=Math.min(8.4, 4.8+row*1.55)
        const columns = row === 6 ? 1 : 2
        for(let col=-columns; col<=columns; col++) {
          const x=col*w
          const tint = col>0 ? '#ffbd3e' : '#ffdb5b'
          place(x,y+Math.abs(col)*1.6,0,1,()=>{
            const r=w*0.51
            shape(tint,'#be742b',0.85,[-r,2],[-r,-3,r,-3,r,1],[r,8,r-1,8,0,8],[-r,8,-r,7,-r,2])
            stroke('#fff1a0',1.65,[-r*0.65,2],[-r*0.4,0,1,0.6])
          })
        }
      }
      shape('#a2bb52','#626735',1.6,[0,39],[-23,32,-29,7,-30,-21],[-17,-1,-3,5,4,37])
      stroke('#d6dc75',2,[-24,-7],[-17,17,-5,25])
      shape(wash('#cfdb72','#769940',-19,40),'#546132',1.6,[-6,41],[-3,9,17,4,29,-24],[28,15,21,38,4,42])
      stroke('#f0eb9a',2,[1,32],[7,16,17,14,24,-7])
      stroke('#66913d',1,[6,37],[21,24,24,9])
      oval(0,41,7,3,'#ecd78b',brown)
    })
  }

  function chicken() {
    oval(50,57,45,28,'#9ab8a6','#695c45',1.7)
    oval(50,53,45,27,'#e5efe1','#6c7159',1.5)
    oval(50,53,38,21,'#c0d8c4','#94ac91',1.2)
    function fillet() {
      shape(wash('#ffddd0','#dc8179',-20,20),'#985546',1.7,[-32,0],[-30,-21,-10,-26,6,-14],
        [22,-4,27,3,36,5],[45,12,27,22,2,21],[-24,21,-34,12,-32,0])
      shape('#ec9e922e',null,0,[-31,0],[-22,15,19,18,36,5],[36,28,-33,25,-31,0])
      stroke('#fff1dc',2.6,[-26,-5],[-23,-11,-16,-15,-8,-14])
      stroke('#ffe4d2',1.6,[-30,4],[-13,-3,2,14,29,10])
      for(let i=0;i<8;i++) {
        const x=i*5-22
        stroke('#bb5f594f',0.95,[x,1+i*0.9],[x+4,6+i,x+10,8+i])
      }
    }
    place(44,38,-0.34,0.97,fillet)
    place(53,54,0.15,1,fillet)
    stroke('#80904b',1.65,[55,71],[69,71,84,58])
    for(let i=0;i<5;i++) {
      const x=62+i*5, y=71-i*i*0.7
      oval(x,y-4,2.2,5,'#79944a','#526535',0.8,-0.34)
      oval(x+3,y+1,5,2.1,'#9eb756','#526535',0.8,-0.2)
    }
  }

  function cheese() {
    shape(wash('#ffd66b','#efa031'),brown,1.8,[7,43],[56,16],[89,17,93,33],[93,65],[82,79,63,83],[7,75])
    shape('#e6932c',brown,1.4,[63,51],[92,32],[93,65],[81,79,63,83])
    shape('#ffe993',brown,1.6,[7,43],[56,16],[80,15,93,32],[82,45,63,51])
    stroke('#fff6bf',2,[12,42],[55,18],[76,17,87,28])
    stroke('#fff2a4',1.6,[10,46],[61,54],[61,78])
    for (const [x,y,r] of [[33,38,5],[55,26,6],[64,40,9],[17,62,6],[31,54,3],[45,65,8],[55,56,2],[73,57,5],[85,61,4]]) {
      const ry=y<45?r*0.55:r
      oval(x,y,r,ry,'#b76921','#f9cd62',0.9)
      oval(x+0.8,y+1,r*0.88,ry*0.74,y<45?'#e8a135':'#e58c27')
    }
    for (let i=0;i<7;i++) stroke('#c67c2b80',0.9,[10+i*7,71+i],[12+i*7,69+i])
  }

  function flour() {
    shape(wash('#eed4a3','#bd8049'),brown,1.8,[19,28],[10,21,23,17,47,17],[75,13,88,21,77,33],
      [76,55,94,71,82,82],[71,93,20,93,12,80],[2,76,21,46,19,28])
    shape('#ffeac4',brown,1.4,[15,25],[30,36,64,35,80,24],[86,34,80,42,75,42],[50,50,18,43,14,39],[11,33,15,25])
    shape('#fff7dd','#a07954',1.2,[17,26],[18,20,26,19,30,18],[41,4,55,9,61,15],[68,15,78,18,78,26],[65,34,31,36,17,26])
    stroke('#e7cd9f',1.6,[27,24],[37,24,43,12,49,15])
    stroke('#e7cd9f',1.3,[48,26],[59,20,69,26])
    for(const x of [19,24,68,73]) stroke('#ad693f80',1.4,[x,47],[x+3,59,x-3,70])
    stroke('#ffde99',1.8,[18,78],[31,86,66,88,78,80])
    oval(46,65,16,14,'#fff0c6','#9a6939')
    for(const [x,y,scale] of [[46,75,0.48],[74,86,0.88]]) {
      place(x,y,0.4,scale,()=>{
        stroke('#885221',1.8,[0,0],[0,-36])
        for(let i=0;i<3;i++) {
          for(const sign of [-1,1]) oval(5*sign,-9-i*10,3.6,7.5,'#f4b643',brown,1.25,sign*0.7)
        }
        oval(0,-39,3.8,7.6,'#ffcf65',brown,1.3)
      })
    }
  }

  // 盘中配菜以自身中心为原点，按各道菜的摆盘位置缩放。
  function eggHalf() {
    oval(0, 3, 17, 13, '#e8bf88', brown, 1.5)
    oval(0, 0, 17, 12, '#fffbed', brown, 1.4)
    oval(1, 0, 10, 8, '#ef9221', '#ce7926', 1)
    oval(0, -1, 9, 6.5, '#ffca38')
    stroke('#fff5ac', 2, [-6, -2], [-4, -6, 1, -5])
  }

  function greens() {
    shape(wash('#d5eb7c', '#69a14a', -18, 13), '#566f31', 1.5, [0, 16],
      [-13, 11, -22, 1, -15, -5], [-19, -14, -9, -17, -6, -12],
      [-3, -22, 8, -18, 8, -12], [17, -16, 22, -6, 15, -2], [20, 6, 9, 13, 0, 16])
    stroke('#f4f5b7', 1.6, [0, 13], [3, 2, 0, -9])
    stroke('#ebf4ab', 1.4, [-10, -5], [-8, 2, 1, 7], [10, 1, 10, -6])
  }

  function floret() {
    shape('#b7d566', '#55723c', 1.4, [-4, 15], [-5, 2], [-12, -5], [10, -5], [4, 4], [4, 15])
    for (const [x, y] of [[-8, -3], [8, -4], [0, -10], [0, -1]]) {
      oval(x, y, 8, 7, wash('#96cf58', '#377446', y - 6, y + 5), '#42653a', 1.2)
      for (let i = 0; i < 9; i++) oval(x + random() * 10 - 5, y + random() * 6 - 5, 1.2, 1, '#d9ea7aa8')
    }
  }

  function chickenSlice() {
    shape(wash('#fff4d0', '#e9a96d', -9, 12), brown, 1.4, [-17, 4],
      [-14, -13, 10, -14, 17, 1], [19, 11, 10, 12, -11, 11], [-16, 10, -18, 8, -17, 4])
    stroke('#fff7de', 2, [-13, 2], [-5, -10, 9, -7, 13, 1])
    for (const x of [-8, 0, 8]) stroke('#bc7241', 1.8, [x + 3, -4], [x, 0, x - 2, 5])
  }

  function kernels(points) {
    for (const [x, y] of points) {
      oval(x, y, 5.2, 4.7, '#ffb51e', '#bc6a24', 1, -0.4)
      oval(x - 1, y - 1.5, 3.3, 2.2, '#ffe978', null, 0, -0.4)
    }
  }

  function bowl(light, dark) {
    oval(50, 81, 19, 5, dark, brown, 1.5)
    shape(wash(light, dark, 58, 86), brown, 1.8, [7, 45], [10, 94, 90, 96, 93, 45])
    oval(50, 45, 43, 18, cream, brown, 1.6)
    oval(50, 45, 39, 15, dark, brown, 1)
    stroke('#fff8ddad', 2, [17, 61], [19, 65, 24, 68])
    stroke('#fff8ddaa', 1.4, [27, 72], [50, 83, 73, 72])
  }

  function plate(color) {
    oval(50, 57, 46, 28, color, brown, 1.6)
    oval(50, 53, 46, 28, '#fff9e8', brown, 1.5)
    oval(50, 53, 41, 24, color)
    oval(50, 53, 37, 21, '#fff4d9', '#ba9261', 1)
  }

  function eggSalad() {
    bowl('#c3e4c1', '#66a68b')
    place(29, 37, -0.7, 1.04, greens)
    place(56, 29, 0.1, 1.1, greens)
    place(76, 39, 0.55, 0.91, greens)
    place(37, 43, -0.45, 1.12, eggHalf)
    place(64, 40, 0.45, 1.05, eggHalf)
    place(52, 54, 0.65, 0.54, greens)
  }

  function cornCheese() {
    for (const x of [13, 87]) {
      oval(x, 45, 11, 7, '#d75e36', brown, 1.5)
      oval(x, 45, 6, 3, '#fff2c2', brown, 1)
    }
    shape(wash('#f6874f', '#bc4128', 50, 82), brown, 1.8, [12, 42], [16, 67],
      [21, 88, 79, 88, 84, 67], [88, 42])
    oval(50, 42, 38, 21, '#ffefd2', brown, 1.7)
    oval(50, 42, 34, 17, '#dc7d17', brown, 1.2)
    shape('#ffdd67', '#b86528', 1.3, [18, 45], [12, 24, 48, 20, 60, 26],
      [78, 26, 93, 47, 75, 53], [70, 55, 73, 68, 67, 68], [62, 68, 66, 55, 58, 58],
      [49, 61, 42, 54, 38, 59], [34, 68, 29, 63, 30, 56], [22, 52, 17, 50, 18, 45])
    kernels([[27, 39], [35, 33], [40, 43], [50, 35], [61, 32], [70, 40], [59, 45], [48, 49], [30, 49], [74, 48]])
    stroke(cream, 2.4, [23, 32], [30, 24, 43, 26])
    for (const x of [39, 50, 61]) oval(x, 71, 2, 2, cream)
  }

  function sweetPotatoCake() {
    function cake() {
      oval(0, 6, 24, 15, '#bb692d', brown, 1.5)
      oval(0, 2, 24, 16, '#e59539', brown, 1.5)
      oval(0, 0, 22, 14, wash('#ffda79', '#f4a32b', -14, 14), '#ffe3a0', 1)
      for (let i = 0; i < 17; i++) {
        const angle = i * 2.4
        const r = Math.sqrt((i + 1) / 18)
        oval(18 * r * Math.sin(angle), 11 * r * Math.cos(angle), 2.6, 1.15,
          i % 3 ? '#ffefb8' : '#cb6a23', '#cb802d', 0.5, angle)
      }
    }
    place(32, 60, 0.18, 1.03, cake)
    place(68, 59, -0.28, 1.05, cake)
    place(48, 35, -0.12, 1.16, cake)
  }

  function broccoliChicken() {
    plate('#9dc5c6')
    place(29, 42, -0.58, 1.15, floret)
    place(48, 32, 0.38, 1, floret)
    place(71, 41, 0.56, 1.04, chickenSlice)
    place(59, 51, 0.56, 1.13, chickenSlice)
    place(46, 60, 0.56, 1.11, chickenSlice)
  }

  function chickenCustard() {
    oval(50, 83, 26, 6, '#7e9d9b', brown, 1.5)
    shape(wash('#e6f7eb', '#80b3b5', 47, 84), brown, 1.8, [14, 35], [19, 72],
      [22, 90, 78, 90, 81, 72], [86, 35])
    for (const x of [26, 37, 50, 63, 74]) {
      const y = 65 - Math.abs(50 - x) * 0.2
      stroke('#5a939a', 2.5, [x, y], [x + (50 - x) * 0.1, y + 12])
      stroke('#e6f6dc', 2, [x - 3, y], [x - 3 + (50 - x) * 0.1, y + 9])
    }
    oval(50, 35, 36, 20, cream, brown, 1.7)
    oval(50, 36, 31, 15, wash('#ffdb67', '#ffef9e', 25, 49), '#cf882e', 1.1)
    stroke('#fffbee', 2.3, [24, 34], [26, 30, 33, 29])
    place(50, 30, -0.2, 0.76, chickenSlice)
    for (const [x, y] of [[36, 42], [59, 40], [68, 34]]) oval(x, y, 4, 2, '#8cb447', '#57743b', 0.9, -0.5)
  }

  function superVeggieSalad() {
    bowl('#e6ab67', '#ab5e31')
    place(48, 31, 0.32, 1.1, floret)
    place(27, 41, -0.48, 0.96, floret)
    place(74, 37, 0.5, 0.9, floret)
    for (const [x, y, angle] of [[38, 44, -0.25], [62, 35, 0.35], [69, 51, -0.22]]) {
      place(x, y, angle, 1, () => {
        shape('#a34852', brown, 1.2, [-9, -6], [9, -6], [9, 8], [-9, 8])
        oval(0, -3, 9.5, 7, '#ffb52e', brown, 1.1)
        stroke('#ffeb92', 1.5, [-6, -4], [-2, -9, 3, -6])
      })
    }
    kernels([[22, 49], [49, 40], [56, 47], [46, 52], [35, 55], [79, 45]])
  }

  function proteinBento() {
    shape('#a84731', '#76392a', 1.8, [6, 33], [94, 33], [94, 72], [94, 82, 84, 82],
      [16, 82], [6, 82, 6, 72])
    shape('#f08b5c', brown, 1.6, [20, 19], [80, 19], [89, 19, 90, 28], [94, 62],
      [95, 71, 85, 71], [15, 71], [5, 71, 6, 62], [10, 28], [11, 19, 20, 19])
    shape('#fff0c8', brown, 1.3, [16, 25], [84, 25], [88, 65], [12, 65])
    stroke('#a33c28', 4, [51, 24], [51, 66])
    stroke('#a33c28', 3, [52, 46], [85, 46])
    place(32, 32, 0.16, 1, chickenSlice)
    place(31, 45, 0.16, 1.03, chickenSlice)
    place(30, 54, 0.16, 1.02, chickenSlice)
    place(67, 32, 0.2, 0.94, floret)
    place(70, 53, -0.1, 0.87, eggHalf)
    stroke('#ffb673', 1.8, [14, 75], [85, 75])
  }

  function goldenCheeseBake() {
    place(50, 51, -0.25, 1, () => {
      shape(wash('#c45a65', '#80304c', -14, 33), '#723341', 1.9, [-45, -5],
        [-48, -28, 39, -34, 45, -7], [43, 17, 28, 30, -3, 30], [-32, 28, -44, 17, -45, -5])
      oval(0, -7, 44, 21, '#f9a329', brown, 1.5)
      oval(0, -7, 39, 17, '#ffe28b', '#ffefac', 1.4)
      shape('#ffda51', '#be7424', 1.3, [-39, -6], [-36, -31, 28, -32, 39, -10],
        [44, 5, 29, 3, 30, 13], [30, 19, 21, 20, 21, 12], [21, 3, 13, 13, 6, 9],
        [-5, 5, -5, 14, -6, 17], [-10, 28, -18, 22, -16, 12], [-16, 1, -37, 9, -39, -6])
      kernels([[-28, -7], [-18, -14], [-12, -4], [-3, -15], [3, -3], [12, -12], [22, -3], [27, -13]])
      stroke(cream, 2.4, [-34, -11], [-30, -18, -23, -19])
      stroke('#fff7b5', 2, [-15, 5], [-10, 7, -12, 15])
      for (const x of [-28, -21, 0, 6, 16]) stroke('#e99580', 1.6, [x, 17], [x + 3, 20])
    })
  }

  function deluxeRatFeast() {
    plate('#eab07e')
    for (const [x, y, angle] of [[22, 46, -0.75], [34, 32, -0.5], [54, 30, 0.3], [77, 43, 0.8]]) {
      place(x, y, angle, 0.92, greens)
    }
    place(32, 44, -0.4, 0.89, chickenSlice)
    place(30, 55, -0.35, 0.94, chickenSlice)
    place(65, 43, 0.45, 1, chickenSlice)
    place(69, 54, 0.35, 0.92, chickenSlice)
    place(50, 36, 0, 0.86, eggHalf)
    place(50, 57, 0, 1.05, eggHalf)
  }

  function homeMix() {
    bowl('#cfdff1', '#6988a7')
    place(32, 39, -0.5, 1.03, greens)
    place(69, 38, 0.32, 1.04, greens)
    for (const [x, y, angle] of [[47, 31, 0.4], [34, 46, -0.6], [65, 46, -0.28]]) {
      oval(x, y, 12, 8, '#f09548', brown, 1.3, angle)
      oval(x, y, 7, 4, '#ffc776', '#dc752d', 1, angle)
    }
    kernels([[53, 42], [46, 51], [58, 53]])
    for (const x of [27, 38, 50, 62, 73]) {
      oval(x, 70 - Math.abs(x - 50) * 0.25, 2, 2, '#fff9e4')
    }
  }

  const painters = {
    egg: eggs, lettuce, sweetPotato, broccoli, corn, chicken, cheese, oatFlour: flour,
    eggSalad, cornCheese, sweetPotatoCake, broccoliChicken, chickenCustard,
    superVeggieSalad, proteinBento, goldenCheeseBake, deluxeRatFeast, homeMix
  }

  // 在独立画布上叠一层固定的纸纹，保留图标的透明边缘。
  function grain() {
    ctx.globalCompositeOperation = 'source-atop'
    for (let i = 0; i < 4200; i++) {
      const x = random() * 100
      const y = random() * 100
      const light = random() > 0.5
      ctx.fillStyle = light ? 'rgba(255,250,213,0.15)' : 'rgba(115,55,20,0.09)'
      ctx.fillRect(x, y, random() * 1.3, random() * 1.3)
      if (i % 20 === 0) {
        const length = 0.6 + random() * 2
        stroke(light ? '#fffbdc50' : '#91532325', 0.55, [x, y], [x + length, y - length * 0.86])
      }
    }
  }

  function render(context, id, left, top, size) {
    ctx = context
    seed = 7419
    ctx.save()
    ctx.translate(left, top)
    ctx.scale(size/100, size/100)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    painters[id]()
    if (makeCanvas) grain()
    ctx.restore()
  }

  return function drawFood(id, x, y, size) {
    const left = x-size/2
    const top = y-size/2
    if (!makeCanvas) return render(target, id, left, top, size)
    if (!cache[id]) {
      const image = makeCanvas()
      image.width = image.height = 216
      render(image.getContext('2d'), id, 0, 0, image.width)
      cache[id] = image
    }
    target.drawImage(cache[id], left, top, size, size)
  }
}

if (typeof module !== 'undefined') module.exports = createFoodPainter
