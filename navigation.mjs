// Coordinates use Blender's ground plane (x, north), in meters.
const rectangle = (left, bottom, right, top) => [[left, bottom], [right, bottom], [right, top], [left, top]];
const gateEdge = 4.46 - .43 / 2; // Courtyard side of the moon gate threshold.
// Use the paved edge itself for the inner route beside the pond.
export const eastShore=[[1.45,-.44],[2.48,-1.34],[3.21,-2.15],[3.88,-3.07],
  [4.11,-3.48],[4.11,-4.21],[4.46,-4.32],[4.43,-4.93],[4.18,-5.95]];
const zones = [
  [[4.53,-5.76],[5.88,-5.76],[5.87,.54],[5.3,.76],[3.19,.76],[3.19,.47],
    [1.49,.47],[1.49,-.4],...eastShore.slice(1,5),[4.38,-4.1],[4.56,-4.34]],
  rectangle(3.16, .30, 4.55, 1.28), // east stairs overlap the corridor
  rectangle(1.28, .90, 5.40, 2.70), // covered corridor
  rectangle(-2.96, -.39, 1.48, 3.96), // pavilion deck
  rectangle(-3.78, 1.10, -2.60, 2.51), // west stairs
  [[-4.57, 1.12], [-3.42, 1.05], [-2.95, 2.18], [-2.68, 3.42],
    [-2.97, 3.58], [-2.97, gateEdge], // Stay clear of the pavilion post when backing away.
    [-4.404, gateEdge], [-4.48, 3.93], [-4.61, 2.61]],
];
// The stone rims define the same boundary for planting and foot traffic.
export const eastBed=[[3.56,-1.42],[3.81,-1.79],[4.34,-1.89],[4.7,-1.64],
  [4.91,-1.22],[4.91,-.83],[4.65,-.4],[4.04,-.36],[3.58,-.67],[3.46,-1.1]];
export const westBed=[[-5.34,1.32],[-4.88,1.32],[-4.56,1.58],[-4.45,2.41],
  [-4.46,3.04],[-4.65,3.28],[-5.34,3.28]];
const blockers = [
  eastBed, westBed,
  rectangle(-1.60, 1.35, .10, 2.04), // table
  rectangle(-.67, 2.28, -.14, 2.77), // chair
  rectangle(-2.97, -.42, -2.53, .02), rectangle(1.03, -.42, 1.47, .02),
  rectangle(-2.97, 3.58, -2.53, 4.02), rectangle(1.03, 3.58, 1.47, 4.02),
  rectangle(1.91, .91, 2.13, 1.13), rectangle(1.91, 2.46, 2.13, 2.69),
  rectangle(4.91, .91, 5.13, 1.13), rectangle(4.91, 2.46, 5.13, 2.69),
  rectangle(2.77, .47, 3.08, .75),
  rectangle(3.078,.552,3.173,.90), rectangle(4.527,.554,4.622,.90),
];
const radius = .19;
const offsets = [[0, 0], ...Array.from({ length: 12 }, (_, index) => {
  const angle = index * Math.PI / 6;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
})];

function inside(x, north, points) {
  let enclosed = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], [bx, by] = points[j];
    if ((ay > north) !== (by > north) && x < (bx - ax) * (north - ay) / (by - ay) + ax) {
      enclosed = !enclosed;
    }
  }
  return enclosed;
}

export function canStand(x, north) {
  // The low path and raised platform are only 1 cm apart here. Sampling
  // the perimeter alone can skip the gap. Keep access via the east stairs.
  if (north < .47 && north > -.40 && x + radius >= 1.48 && x - radius <= 1.49) return false;
  return offsets.every(([dx, dn]) => {
    const px = x + dx, pn = north + dn;
    return zones.some(zone => inside(px, pn, zone)) && !blockers.some(zone => inside(px, pn, zone));
  });
}

// On contact, keep the part of the requested step parallel to the actual
// paving or obstacle. A free step still needs only one footprint test.
const edges = [...zones,...blockers].flatMap(poly=>poly.map(([x,y],i)=>{
  const [bx,by]=poly[(i+1)%poly.length];
  const length=Math.hypot(bx-x,by-y);
  return {x,y,tx:(bx-x)/length,ty:(by-y)/length,length};
}));

function step(p, dx, dn) {
  if (canStand(p.x+dx,p.north+dn)) {
    p.x+=dx; p.north+=dn;
    return;
  }
  const reach=radius+Math.hypot(dx,dn);
  let sx=0,sn=0,best=0;
  for(const {x,y,tx,ty,length} of edges){
    const u=p.x-x,v=p.north-y;
    const along=u*tx+v*ty;
    if(along < -reach || along > length+reach || Math.abs(u*ty-v*tx)>reach) continue;
    const slide=dx*tx+dn*ty;
    if(Math.abs(slide)<=best)continue;
    const a=slide*tx,b=slide*ty;
    if(canStand(p.x+a,p.north+b)){
      sx=a;sn=b;best=Math.abs(slide);
    }
  }
  p.x+=sx; p.north+=sn;
}

export function advance(position, dx, dn) {
  const x=position.x,n=position.north;
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dn)/.035));
  for(let i=0;i<count;i++)step(position,dx/count,dn/count);
  return position.x!==x || position.north!==n;
}

export const courtGrade=north=>.022+.021*Math.max(0,Math.min(1,(north-2.5)/1.74));

export function groundHeight({ x, north }) {
  if (x > -2.94 && x < 1.50 && north > -.41 && north < 4.01) return .333;
  if (x > 1.47 && x < 5.42 && north > .90 && north < 2.70) return .333;
  if (x > 3.16 && x < 4.54 && north > .60 && north <= .90) return .17;
  if (x > -3.28 && x <= -2.94 && north > 1.10 && north < 2.52) return .165;
  return courtGrade(north);
}

export const entry = Object.freeze({ x: 5.34, north: -5.35, heading: -.78, pitch: .045 });
export const stand = Object.freeze({ x: -.40, north: 3.16 });
export const seating = Object.freeze({ x: -.74, north: 2.50, eye: 1.56, heading: Math.PI, pitch: -.042 });
