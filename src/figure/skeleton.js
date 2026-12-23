// 人形骨架定义（烘焙脚本与运行时共用）。静止姿势 = 双臂自然下垂；绑定姿势（雕刻时）手臂外展 45°、双腿外展 8°。
// 面朝 +Z，左侧为 +X，身高约 1.82 m。
export const BIND_ARM = Math.PI / 4, BIND_LEG = (8 * Math.PI) / 180;
export const L = { upper: 0.29, fore: 0.265, thigh: 0.45, shin: 0.43, ankle: 0.06 };
// [名称, 父, 相对父关节的静止偏移]
export const BONES = [
  ['hips', -1, [0, 0.98, 0]],
  ['torso', 0, [0, 0.10, -0.01]],
  ['chest', 1, [0, 0.16, 0]],
  ['neck', 2, [0, 0.27, -0.012]],
  ['head', 3, [0, 0.10, 0.014]],
  ['clL', 2, [0.03, 0.22, 0]],
  ['shL', 5, [0.172, 0, 0]],
  ['elL', 6, [0, -L.upper, 0]],
  ['haL', 7, [0, -L.fore, 0]],
  ['clR', 2, [-0.03, 0.22, 0]],
  ['shR', 9, [-0.172, 0, 0]],
  ['elR', 10, [0, -L.upper, 0]],
  ['haR', 11, [0, -L.fore, 0]],
  ['hipL', 0, [0.1, -0.04, 0]],
  ['knL', 13, [0, -L.thigh, 0]],
  ['ftL', 14, [0, -L.shin, 0]],
  ['toL', 15, [0, -0.035, 0.115]],
  ['hipR', 0, [-0.1, -0.04, 0]],
  ['knR', 17, [0, -L.thigh, 0]],
  ['ftR', 18, [0, -L.shin, 0]],
  ['toR', 19, [0, -0.035, 0.115]],
];
export const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
/** 绑定姿势下各骨骼绕 Z 的局部旋转 */
export const BIND_Z = { shL: BIND_ARM, shR: -BIND_ARM, hipL: BIND_LEG, hipR: -BIND_LEG, ftL: -BIND_LEG, ftR: BIND_LEG };
/** 绑定姿势的关节世界坐标与绕 Z 的累计角 */
export function bindPose() {
  const out = [];
  BONES.forEach(([name, par, o], i) => {
    if (par < 0) { out[i] = { p: [...o], a: 0 }; return; }
    const q = out[par], c = Math.cos(q.a), s = Math.sin(q.a);
    out[i] = { p: [q.p[0] + o[0] * c - o[1] * s, q.p[1] + o[0] * s + o[1] * c, q.p[2] + o[2]], a: q.a + (BIND_Z[name] || 0) };
  });
  return out;
}
