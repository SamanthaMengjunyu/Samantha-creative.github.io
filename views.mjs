// The two view cameras in 12 · 游园收景, in Blender ground-plane coordinates.
export const gardenViews = {
  windowView: {
    name: '西窗听竹', x: -4.28, north: 1.39, height: 1.55,
    heading: Math.atan2(-3.41,-.01), pitch: Math.atan2(-.04,3.41), fov: 42,
    marker: { x: -5.29, north: 1.40, y: 1.30, label: '听竹', placement: [0,0] },
  },
  gateView: {
    name: '月门寻幽', x: -3.81, north: 2.65, height: 1.54,
    heading: Math.atan2(.275,1.81), pitch: Math.atan2(-.378,Math.hypot(.275,1.81)), fov: 74,
    marker: { x: -3.52, north: 4.30, y: 1.30, label: '寻幽', placement: [0,0] },
  },
};

export function framing(view, aspect) {
  if (!view) return aspect < 1 ? 62 : 53;
  // Keep the edges of the lattice or moon gate in portrait as well.
  const half = view.fov * Math.PI / 360;
  return Math.min(108, Math.atan(Math.tan(half) / Math.min(1,aspect)) * 360 / Math.PI);
}

export function nearView(tag, position) {
  const { x, north } = position;
  return x <= -3.30 && north >= 1.26 &&
    (tag === 'windowView' ? north < 2.64 : north >= 1.47 && north < 3.82);
}
