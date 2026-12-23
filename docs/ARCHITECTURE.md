# 角斗士 · 罗马斗兽场 — 架构与约定

## 坐标与单位
- 1 单位 = 1 米。X 沿长轴向东，Y 向上，Z 沿短轴向南。原点在竞技场中心，竞技场地面 y = 0，广场地面 y = −0.5（外墙下有两级台阶）。
- 西门（凯旋之门）在 −X，东门（死亡之门）在 +X，皇帝包厢在 +Z（南），主办官包厢在 −Z（北）。

## 椭圆族与“弯曲贴合”（src/core/ellipse.js）
- `ring(s, θ)`：进深 s 处（外墙外皮 s = 0，竞技场护墙 s = 53）的点。半轴 `A(s) = 94 − s·KA`，`B(s) = 78 − s·KB`；同一 θ 的点在同一条放射直线上，可直接用作放射墙。
- 开间按外墙外皮的**弧长**等分为 80 份，`bayArc(k) = k·L/80`。k = 0 在东端，k = 20 在南端（皇帝），k = 40 在西端，k = 60 在北端。
- **局部立面坐标**：x 向右（从外面看），y 向上，z 向外（外墙外皮 z = 0，墙内为负，z = −s）。每个开间先在这个平直坐标里建模，再用 `bend(geo, bayArc(k))` 弯曲贴合到椭圆上。弯曲后位置沿放射线、法线沿椭圆法向，UV 自动换成世界尺度（米）的盒式投影。开间越往内越窄，墩柱自然呈楔形。
- 重复构件（柱子、雕像、托座、桅杆、界石）走 InstancedMesh，用 `placeMatrix(s, θ, y)` 摆放：+z 朝外，+x 向右。
- `widthFactor(s)`：进深 s 处 1 米世界长度对应多少局部 x 长度。出入口、楼梯这类需要固定世界宽度的构件要乘这个系数。

## 看台截面（src/model/cavea.js）
- `TIERS` 用 (s, y) 描述各区：前方走道、矮墙高度，以及每排的升高（rise）和进深（run）。截面折线经 `sweepX(..., flip=true)` 扫掠，所以法线朝向竞技场。
- `seatRows()` 输出每排座位的位置，`hasVom` / `hasAisle` 决定哪些开间开出入口、设楼梯。观众摆放与建模共用这些函数，所以座位、出入口和人群不会互相穿插。

## 角色雕刻与动画（scripts/bake、src/figure）
- `sdf.mjs`：基本体、平滑布尔、稀疏求值 + Surface Nets、二次误差减面、法线/遮蔽/颜色/权重烘焙、量化打包。`human.mjs` / `beasts.mjs` / `props.mjs` 是雕刻定义，每个部件在独立线程里烘焙，结果缓存在 `node_modules/.cache/bake`。
- 绑定姿势：双臂外展 45°、双腿外展 8°（`skeleton.js`，烘焙与运行时共用）；骨骼静止旋转为零时双臂下垂，因此旧节目的 `POSES` 可以直接驱动新模型。
- `rig.js`：动画只控制骨盆、脊柱、头、双手握把（胸腔空间）和双脚落点，四肢用两段 IK 求解。脚在世界空间锁定，由步态调度迈步。
- `moves.js`：动作是关键帧 + 判定窗口 `hits` + 位移 `mv` + 可取消时刻 `can`。坐标 x+ 为左、y+ 为上、z+ 为前。
- `gladiator.js`：把身体、服饰、盔甲合并成一个蒙皮网格；`material.js` 是统一材质，用顶点属性 `aMat`（金属度、粗糙度、类型）区分皮肤、布、皮革、金属、毛发。
- `beast.js`：四足骨架与三段腿 IK、皮毛壳层（实例化 14 层）。虎纹、豹斑在着色器里按绑定坐标计算。

## 渲染（src/core）
- `pbr.js`：每种石材、砖、木、沙是一段 GLSL，启动时在 GPU 上烘成反照率、法线、粗糙度贴图。
- `env.js`：天空、时段预设和两级阴影。第一盏平行光只投射角色等动态物体；第二盏强度为 0，提供全场静态阴影，仅在太阳或天篷变化时重烘，通过改写 `lights_fragment_begin` 乘进主光。新增建筑网格要登记到 `env.addStatics`。
- `post.js`：MSAA HDR → 半分辨率 AO → 泛光 → 光束 → ACES 与调色。
- `model/sand.js`：沙地带两张可写入的痕迹图（高度、血迹），脚印、车辙、血滴用实例化四边形盖印；活板门处按 `uTrap` 挖洞。

## 游戏（src/game）
- `game.js` 状态机：title → hub → intro → fight → end → result，`guide` 为导览模式。
- `battle.js`：`Fighter` / `BeastFighter` 实体、判定结算 `resolve()`、观众喜爱度、慢动作与顿帧。
- `ai.js`：角斗士（circle / press / back）与猛兽（stalk / leap / rush / after，公牛为 turn / aim / charge）。`Tokens` 限制同时进攻的人数。
- `modes.js`：六种竞技，各自实现 `start / update / dispose`，用 `win() / lose()` 结束。新增赛程在 `career.js` 的 `EVENTS` 里加一条。

## 演员与节目（src/actors）
- `human.js`：旧节目的人物接口，外观来自 `src/figure`，关节名保持不变。正面朝 +Z，用 `animate(h, poseName, dt, speed, walk)` 平滑过渡到 `POSES` 里的姿势，并叠加步态。各兵种装备按 kind 装配。
- `animals.js`：狮虎豹熊牛马转接到 `figure/beast.js`，保留 speed / rear / roar 接口；大象和鸵鸟仍是原来的几何体模型。
- `crowd.js`：观众是 InstancedMesh，顶点属性标出手臂、皮肤和头发；着色器根据 `uExcite`（全场情绪）和 `uFocus`（事件方向）计算起身与举手。前六排用高模，其余用低模，按 16 个扇区分块剔除。
- `show.js`：每个节目是一段可取消的 async 脚本，由 `wait()` / `until()` 按模拟时间推进，`stop()` 时抛出 Cancel。演员每帧朝目标点移动并播放姿势。节目通过 `onEvent` 通知界面更新横幅（stage）和自动讲解（guide）。

## 自检
```bash
node scripts/shot.mjs --page "index.html?view=arena" --out shots/x.png
node scripts/shot.mjs --page "index.html?show=venatio&ui=0" --cam 0,26,10 --tgt 0,0,0 --wait 25000 --out shots/v.png
node scripts/shot.mjs --shots shots/plan1.json        # 多视角
```
`--eval "<js>"` 会在截图前执行页面脚本，例如把镜头对准场上的演员。控制台错误与异常栈会打印到 stdout。

## 性能
- 场内每帧约 600–800 万三角面、200 余次绘制调用；场外约 1500 万。相机在场内时整个城市不参与渲染。
- RTX 5080 笔记本，1600×900 精细画质，场内外单独运行均稳定在 60 fps（垂直同步上限）。
