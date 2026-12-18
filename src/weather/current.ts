import { mounts } from '../atlas.ts'

// The solid plate is off-centre inside the gate frame. Both rows must stay
// inside the steel so a high pool never exposes a vertical face of water.
export const sill = mounts.east_gate[0] - .20
export const halfJoint = .04

const ease = (a: number, b: number, x: number) => {
  const f = Math.max(0,Math.min(1,(x-a)/(b-a)))
  return f*f*(3-2*f)
}

/** Static rise in metres, including the west-side transition to the berth.
 * During the opening stroke, spread the outflow between the two gauges. */
export function lockLift(x: number, z: number, level: number, open: number) {
  const outlet = ease(.08,.206,open)
  const lip = ease(sill-halfJoint,sill+halfJoint,x)
  const bay = ease(23.35,37.2,x)
  const fraction = ease(-20.2,1.25,x) * (1-ease(7.96,11.35,Math.abs(z)))
  return level * fraction * (1 - (lip+(bay-lip)*outlet))
}

// Wave numbers in radians/metre. Deep-water dispersion keeps the longer
// oscillations moving faster than the short crests inside the walls.
const bands = [
  [.451,.123,.103,.005,1.23],
  [.227,-.744,.052,.007,3.08],
  [1.19,-.29,.026,.013,-.38],
  [-.31,1.97,.017,.012,1.56],
  [2.64,1.26,.009,.007,4.15],
].map(([kx,kz,ocean,lee,phase]) =>
  ({ kx,kz,ocean,lee,phase,omega: Math.sqrt(9.81*Math.hypot(kx,kz)) }))

function exposure(x: number,z: number) {
  const pontoon = 1 - ease(12,29,z) * (1-ease(76,96,x))
  const harbor = .35 * ease(71,151,-x) * (1-ease(25,89,Math.abs(z)))
  return harbor + ease(31,84,x) * (.22+.78*pontoon)
}

/** Shared by the launch, buoys and surface. The caller adds lockLift where
 * appropriate. All positions use display metres and time is the replay clock. */
export function swellAt(x: number, z: number, time: number) {
  const f = exposure(x,z)
  let h = 0
  for (const b of bands) {
    h += (b.lee+(b.ocean-b.lee)*f) * Math.sin(b.kx*x+b.kz*z+b.phase-time*b.omega)
  }
  return h
}

export const tideGLSL = /* glsl */ `
  float openSea(vec2 p) {
    float pontoon = 1. - smoothstep(12.,29.,p.y)*(1.-smoothstep(76.,96.,p.x));
    float harbor = .35*smoothstep(71.,151.,-p.x)*(1.-smoothstep(25.,89.,abs(p.y)));
    return harbor + smoothstep(31.,84.,p.x)*(.22+.78*pontoon);
  }
  float head(vec2 p, float level, float gate) {
    float lip = smoothstep(${(sill-halfJoint).toFixed(3)},${(sill+halfJoint).toFixed(3)},p.x);
    float fall = mix(lip,smoothstep(23.35,37.2,p.x),smoothstep(.08,.206,gate));
    return level * smoothstep(-20.2,1.25,p.x) * (1.-smoothstep(7.96,11.35,abs(p.y))) * (1.-fall);
  }
  float heightAt(vec2 p, float t) {
    float sea = openSea(p);
    float y = 0.;
    ${bands.map(b => `y += mix(${b.lee},${b.ocean},sea) * sin(dot(vec2(${b.kx},${b.kz}),p) + (${b.phase}) - t*${b.omega.toFixed(8)});`).join('\n    ')}
    return y;
  }
`
