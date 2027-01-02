// 分类透镜弹簧定版参数（用户对照 Apple 原动画调定，2027-01-01）
// 前缘/后缘双弹簧：240px 跳转约 1.33s 停稳、中心过冲约 1.1%、宽度无下冲回摆、
// 膨胀至约 1.19、收缩慢。慢速 + 近零反冲，落点减速贴住不回弹。
export const SPRING_STYLES = {
  E: { label: 'E 苹果', leadK: 0.011, leadDamp: 0.85, trailK: 0.012, trailDamp: 0.84, swell: 0.25 },
};
export function getSpringStyle() { return 'E'; }
