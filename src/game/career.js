// 生涯数据：赛程、兵种解锁、训练与装备、存档
const KEY = 'colosseum-gladiator-v1';
export const TYPES = { duel: { name: '角斗对决', latin: 'MVNVS', icon: '⚔' }, venatio: { name: '斗兽猎杀', latin: 'VENATIO', icon: '🜲' }, team: { name: '团队混战', latin: 'GREGATIM', icon: '⛨' }, naval: { name: '海战登船', latin: 'NAVMACHIA', icon: '⚓' }, race: { name: '战车竞逐', latin: 'ESSEDARII', icon: '☸' }, endless: { name: '百战无赦', latin: 'SINE MISSIONE', icon: '∞' } };
export const EVENTS = [
  { id: 'e1', ch: 'Ⅰ 新兵', type: 'duel', title: '初登沙场', time: 'morning', gold: 60, foes: [{ kind: 'novice', name: '普布利乌斯', level: 0, skill: 0.12, aggro: 0.25 }], text: '你被卖进大角斗士学校才三个月。今天是提图斯皇帝落成庆典的头一天，热身赛的对手和你一样手心出汗。', tip: '左键连击，右键举盾。先挡一下，再还手。' },
  { id: 'e2', ch: 'Ⅰ 新兵', type: 'venatio', title: '北非的豹', time: 'morning', gold: 90, waves: [['leopard'], ['leopard', 'leopard']], level: 0, ag: 0.35, text: '上午是斗兽。活板门会突然打开，从地下升上来的豹子已经饿了两天。', tip: '豹子伏低身子就是要扑过来，按空格向两侧翻滚。' },
  { id: 'e3', ch: 'Ⅰ 新兵', type: 'duel', title: '弯刀的把戏', time: 'noon', gold: 120, foes: [{ kind: 'thraex', name: '贝里图斯', level: 0, skill: 0.32, aggro: 0.5 }], text: '色雷斯斗士的弯刀能绕过盾牌边缘。单靠举盾撑不住。', tip: '在对手出手的瞬间举盾可以招架，对方会露出破绽。' },
  { id: 'e4', ch: 'Ⅱ 老兵', type: 'team', title: '三对三', time: 'noon', gold: 160, allies: ['murmillo', 'hoplomachus'], foes: [{ kind: 'thraex', level: 0, skill: 0.3 }, { kind: 'provocator', level: 0, skill: 0.3 }, { kind: 'retiarius', level: 0, skill: 0.3 }], text: '主办官今天要看热闹：两队人马一起上。跟紧你的同伴，别被围住。', tip: '按 Q 切换锁定目标。先合力打倒一个，场面就松了。' },
  { id: 'e5', ch: 'Ⅱ 老兵', type: 'duel', title: '渔网与三叉戟', time: 'gold', gold: 190, foes: [{ kind: 'retiarius', name: '卡伦迪奥', level: 1, skill: 0.45, aggro: 0.55 }], text: '鱼网斗士不穿盔甲，跑得比谁都快。被网罩住就只能任人宰割。', tip: '他抬起左臂要撒网时，向侧面翻滚。' },
  { id: 'e6', ch: 'Ⅱ 老兵', type: 'venatio', title: '群狮', time: 'noon', gold: 230, waves: [['lion'], ['lion', 'leopard'], ['lion', 'lion']], level: 1, ag: 0.5, text: '一百头狮子同日登场，罗马人记了几十年。留给你的只有五头。', tip: '别背对任何一头。重击能打断扑咬后的喘息。' },
  { id: 'e7', ch: 'Ⅲ 名角', type: 'race', title: '战车环场', time: 'gold', gold: 260, laps: 5, text: '不列颠式的双马战车绕场五圈。撞翻对手不犯规，观众还特别爱看。', tip: '左键挥鞭冲刺，右键收缰过弯，空格侧撞。' },
  { id: 'e8', ch: 'Ⅲ 名角', type: 'duel', title: '双刀风暴', time: 'gold', gold: 300, foes: [{ kind: 'dimachaerus', name: '伊西多罗斯', level: 2, skill: 0.6, aggro: 0.75 }], text: '他用两把弯刀，从不防守，也从没输过。', tip: '等他一整套打完再还手，盾击能打断连斩。' },
  { id: 'e9', ch: 'Ⅲ 名角', type: 'naval', title: '沙场成海', time: 'night', gold: 380, count: 9, text: '竞技场注满了水，两艘战船用跳板咬在一起。火把底下，看不清谁是谁的血。', tip: '用盾击和重击把敌人打下船，比砍倒更快。' },
  { id: 'e10', ch: 'Ⅳ 传奇', type: 'venatio', title: '猛虎与蛮牛', time: 'storm', gold: 420, waves: [['bull'], ['tiger'], ['bear', 'tiger']], level: 2, ag: 0.65, text: '乌云压顶。地下的绞盘一刻没停，这次升上来的东西更大。', tip: '引公牛撞墙，它会晕上一阵。' },
  { id: 'e11', ch: 'Ⅳ 传奇', type: 'duel', title: '以一敌二', time: 'gold', gold: 520, foes: [{ kind: 'secutor', name: '弗拉马', level: 2, skill: 0.6, aggro: 0.55 }, { kind: 'hoplomachus', name: '赫尔墨斯', level: 2, skill: 0.55, aggro: 0.5 }], text: '看台上开始有人喊你的名字。主办官觉得一个对手已经不够看了。', tip: '走位，让两人挡住彼此。' },
  { id: 'e12', ch: 'Ⅴ 自由', type: 'duel', title: '首席木桩', time: 'gold', gold: 1000, final: true, foes: [{ kind: 'champion', name: '普里斯库斯', level: 3, skill: 0.88, aggro: 0.7 }], text: '帝国排名第一的角斗士，戴着银面。赢下这一场，皇帝会亲手把木剑交给你。木剑意味着自由。', tip: '观众喜爱度越高，你越有底气。敬礼、招架、变着招打。' },
];
export const UNLOCK = { murmillo: 0, thraex: 2, hoplomachus: 3, provocator: 3, retiarius: 5, secutor: 6, dimachaerus: 8, champion: 12 };
export const TRAIN = { vigor: { name: '体魄', desc: '生命上限 +10', max: 6 }, force: { name: '臂力', desc: '伤害 +6%', max: 6 }, wind: { name: '耐力', desc: '体力与恢复 +8%', max: 6 }, craft: { name: '技艺', desc: '绝技冷却 −7%，出手 +2%', max: 6 } };
export const GEAR = { blade: { name: '兵刃', tiers: ['学校制式', '精锻铁刃', '诺里库姆钢', '行刑者之刃'], desc: '伤害 +8%', cost: [140, 320, 640] }, armor: { name: '护具', tiers: ['旧护甲', '青铜护具', '浮雕重甲', '鎏金战甲'], desc: '减伤 +5%', cost: [140, 320, 640] }, shield: { name: '盾牌', tiers: ['开裂的旧盾', '包铁木盾', '百夫长之盾', '雷霆之盾'], desc: '格挡省力 +12%', cost: [120, 280, 560] } };
const fresh = () => ({ name: '无名者', progress: 0, gold: 80, fame: 0, cls: 'murmillo', train: { vigor: 0, force: 0, wind: 0, craft: 0 }, gear: { blade: 0, armor: 0, shield: 0 }, wins: 0, losses: 0, kills: 0, spared: 0, best: 0, diff: 1, free: false, seen: {}, set: { sens: 1, vol: 0.7, q: 2, blood: 1 } });
export const save = Object.assign(fresh(), (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 隐私模式下忽略 */ } };
export function resetCareer() { const s = save.set; for (const k of Object.keys(save)) delete save[k]; Object.assign(save, fresh(), { set: s }); persist(); }
export const trainCost = (k) => 70 + save.train[k] * 85;
export const unlocked = (c) => save.progress >= UNLOCK[c];
export const rank = () => ['新兵 TIRO', '老兵 VETERANVS', '四号木桩 QVARTVS PALVS', '二号木桩 SECVNDVS PALVS', '首席木桩 PRIMVS PALVS', '自由人 RVDIARIVS'][save.free ? 5 : save.progress >= 11 ? 4 : save.progress >= 9 ? 3 : save.progress >= 6 ? 2 : save.progress >= 3 ? 1 : 0];
export function playerStats(K) { const t = save.train, g = save.gear, d = [1.3, 1, 0.82][save.diff]; return { hp: Math.round((K.hp + 8 + t.vigor * 10) * d), st: K.st * (1 + t.wind * 0.08), stRegen: 27 * (1 + t.wind * 0.08), pow: K.pow * (1 + t.force * 0.06 + g.blade * 0.08), arm: Math.min(0.55, K.arm + g.armor * 0.05), blk: K.blk * (1 + g.shield * 0.12), cdK: 1 - t.craft * 0.07, atk: 1.04 + t.craft * 0.02 }; }
