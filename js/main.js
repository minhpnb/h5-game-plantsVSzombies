/* by：弦云孤赫——David Yang
** github - https://github.com/yangyunhe369
**
** Fork mode (minhpnb): "1 cây vs 1000 zombie — đạn cấp số nhân"
** - Đúng 1 cây peashooter trồng sẵn ở lane giữa, đạn homing phủ cả 5 lane.
** - Mỗi loạt đạn gấp đôi loạt trước: 1, 2, 4, 8, ... tối đa 1024.
** - Tổng cộng 1000 zombie, sinh dần theo đợt, tối đa 200 con sống cùng lúc
**   (giữ FPS; đạn thật hiển thị tối đa 320 viên, phần vượt chuyển thành sát thương).
** Chỉnh các hằng số MODE_* dưới đây để tạo mode khác.
*/
const MODE_TOTAL_ZOMBIES = 1000   // tổng số zombie của mode
const MODE_MAX_ALIVE = 200        // tối đa zombie sống cùng lúc trên sân
const MODE_SPAWN_BATCH = 3        // số zombie sinh mỗi nhịp
const MODE_SPAWN_MS = 250         // nhịp sinh zombie (ms)
const MODE_VOLLEY_MS = 2500       // nhịp bắn một loạt đạn (ms)
const MODE_VOLLEY_MAX = 1024      // trần số đạn một loạt (1,2,4,...,1024)
const MODE_MAX_VISUAL_BULLETS = 320
const MODE_BULLET_DAMAGE = 5      // zombie có 10 máu: 2 viên thường là hạ

class Main {
  constructor () {
    let m = {
      allSunVal: 200,
      loading: null,
      sunnum: null,
      cars: [],
      cars_info: { x: 170, y: 102, position: [] },   // mode này không có xe cắt cỏ
      cards: [],
      cards_info: { x: 0, y: 0, position: [] },      // mode này không trồng thêm cây
      plants: [],
      zombies: [],
      plants_info: {
        type: 'plant',
        x: 250,
        y: 92,
        position: [
          {section: 'peashooter', row: 3, col: 2},   // cây duy nhất, lane giữa
        ]
      },
      zombies_info: { type: 'zombie', x: 170, y: 15, position: [] },
      zombies_iMax: MODE_TOTAL_ZOMBIES,
      // Trạng thái mode
      modeSpawned: 0,        // đã sinh bao nhiêu zombie
      modeKills: 0,          // đã hạ bao nhiêu zombie
      volleyCount: 1,        // số đạn của loạt sắp bắn (gấp đôi sau mỗi loạt)
      spawnTimer: null,
      volleyTimer: null,
      sunTimer: null,
      zombieTimer: null,
      game: null,
      fps: 60,
      _hudText: '',
    }
    Object.assign(this, m)
  }
  // Zombie sinh dần lúc chơi (không tạo sẵn 1000 con như bản gốc)
  setZombiesInfo () {}
  clearTiemr () {
    clearInterval(this.sunTimer)
    clearInterval(this.zombieTimer)
    clearInterval(this.spawnTimer)
    clearInterval(this.volleyTimer)
    this.spawnTimer = null
    this.volleyTimer = null
  }
  aliveZombies () {
    return this.zombies.filter(z => z.life > 0 && !z.isDel)
  }
  spawnBatch () {
    let self = this
    for (let i = 0; i < MODE_SPAWN_BATCH; i++) {
      if (self.modeSpawned >= MODE_TOTAL_ZOMBIES) return
      if (self.aliveZombies().length >= MODE_MAX_ALIVE) return
      let row = 1 + Math.floor(Math.random() * 5)
      let zombie = Zombie.new({
        type: 'zombie',
        section: 'zombie',
        x: 940 + Math.random() * 140,
        y: 15 + 100 * (row - 1),
        row: row,
        col: 11,
      })
      zombie.state = zombie.state_RUN
      self.zombies.push(zombie)
      self.modeSpawned++
    }
  }
  fireVolley () {
    let self = this,
        plant = self.plants[0]
    if (!plant) return
    // Ưu tiên zombie gần nhà nhất
    let targets = self.aliveZombies().sort((a, b) => a.x - b.x)
    if (targets.length === 0) return   // chưa có zombie thì chưa tiêu loạt đạn
    let count = self.volleyCount,
        visual = Math.min(count, targets.length, MODE_MAX_VISUAL_BULLETS),
        damage = MODE_BULLET_DAMAGE * Math.ceil(count / visual)
    for (let i = 0; i < visual; i++) {
      plant.bullets.push(Bullet.new(plant, targets[i % targets.length], damage))
    }
    self.volleyCount = Math.min(count * 2, MODE_VOLLEY_MAX)
    self.updateHud()
  }
  updateHud () {
    let el = document.getElementById('mode-hud')
    if (!el) return
    let text = 'Zombie đã ra: ' + this.modeSpawned + '/' + MODE_TOTAL_ZOMBIES +
      ' · Đã hạ: ' + this.modeKills +
      ' · Trên sân: ' + this.aliveZombies().length +
      ' · Loạt đạn tiếp theo: ' + this.volleyCount + ' viên'
    if (text !== this._hudText) {
      this._hudText = text
      el.textContent = text
    }
  }
  setTimer () {
    let self = this
    self.clearTiemr()
    self.spawnTimer = setInterval(function () {
      if (!self.game || self.game.state !== self.game.state_RUNNING) return
      self.spawnBatch()
      self.updateHud()
    }, MODE_SPAWN_MS)
    self.volleyTimer = setInterval(function () {
      if (!self.game || self.game.state !== self.game.state_RUNNING) return
      self.fireVolley()
    }, MODE_VOLLEY_MS)
  }
  setCars (cars_info) {
    let self = this
    for (let car of cars_info.position) {
      self.cars.push(Car.new({x: cars_info.x, y: cars_info.y + 100 * (car.row - 1), row: car.row}))
    }
  }
  setCards (cards_info) {
    let self = this
    for (let card of cards_info.position) {
      self.cards.push(Card.new({
        name: card.name, row: card.row, sun_val: card.sun_val,
        timer_spacing: card.timer_spacing, y: cards_info.y + 60 * (card.row - 1),
      }))
    }
  }
  setRoles (roles_info) {
    let self = this
    for (let role of roles_info.position) {
      let info = {
        type: roles_info.type,
        section: role.section,
        x: roles_info.x + 80 * (role.col - 1),
        y: roles_info.y + 100 * (role.row - 1),
        col: role.col,
        row: role.row,
      }
      if (roles_info.type === 'plant') self.plants.push(Plant.new(info))
      else if (roles_info.type === 'zombie') self.zombies.push(Zombie.new(info))
    }
  }
  start () {
    let self = this
    self.loading = Animation.new({type: 'loading'}, 'write', 55)
    self.sunnum = SunNum.new()
    self.setCars(self.cars_info)
    self.setCards(self.cards_info)
    self.setRoles(self.plants_info)
    // Cây duy nhất của mode: bắn cấp số nhân, không bị ăn mất
    if (self.plants[0]) {
      self.plants[0].isExponentialPlant = true
      self.plants[0].life = 999999
    }
    self.game = Game.new()
    self.updateHud()
  }
}
window._main = new Main()
window._main.start()
