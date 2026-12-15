// Ray intersections with two fixed planes beyond the north wall. Compositing
// here keeps depth, fog, reflections of real geometry and the rest of the sky intact.
export const gateSky = /* glsl */ `
  uniform sampler2D gateTrees, gateWillow;
  float margin(vec2 uv, vec2 width) {
    vec2 q = smoothstep(vec2(0.),width,min(uv,1.-uv));
    return q.x*q.y;
  }
  vec3 throughGate(vec3 dir, vec3 base) {
    vec2 slope = dir.xy / max(.05,-dir.z);
    vec2 farPoint = cameraPosition.xy + slope * (17.5 + cameraPosition.z);
    vec2 closePoint = cameraPosition.xy + slope * (12.25 + cameraPosition.z);
    vec2 grove = (farPoint - vec2(-14.0, 1.45)) / vec2(21.3,7.10);
    vec2 branch = (closePoint - vec2(-1.28, .42)) / vec2(6.60,4.40);
    float sway = sin(1.12*windClock+branch.x*6.)+.34*sin(2.37*windClock+branch.x*17.);
    branch.x += .009*horizonWind*(.68*sway-.44*gardenFlow.x)*pow(clamp(1.-branch.y,0.,1.),2.);
    vec2 dx=dFdx(grove), dy=dFdy(grove), bx=dFdx(branch), by=dFdy(branch);
    float mask = margin(grove,vec2(.175,.16))*(1.-smoothstep(.80,.99,grove.y));
    // Only replace the upland view. Keep the willow root behind the wall cap.
    mask *= smoothstep(.47,.71,-dir.z)*smoothstep(1.64,2.25,closePoint.y);
    if (mask < .0001) return base;
    vec3 trees = textureGrad(gateTrees,grove,dx,dy).rgb;
    vec4 willow = textureGrad(gateWillow,branch,bx,by);
    trees = mix(trees,willow.rgb*1.18,willow.a*margin(branch,vec2(.07)));
    return mix(base,trees*vec3(.86,.91,.90),mask);
  }
`;

export async function gateTextures(loader, root) {
  const load = async name => {
    const image = await loader.loadAsync(root + 'gate/' + name + '.webp');
    image.colorSpace = 'srgb';
    return { value: image };
  };
  const [trees, willow] = await Promise.allSettled([load('treetops'),load('willow')]);
  if (!trees.value || !willow.value) {
    trees.value?.value.dispose();
    willow.value?.value.dispose();
    console.warn('Gate scenery unavailable, retaining panorama', trees.reason || willow.reason);
    return null;
  }
  return { gateTrees: trees.value, gateWillow: willow.value };
}
