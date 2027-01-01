// THE CAR PARK IN NUMBERS (lot.js draws it; tests/lot.test.mjs): how it is laid out, where the cars and the bushes stand, and its ground as the yard's shader
// has it (world.js). No three.js here.
// how it is laid out: two rows of bays along z with the lane between them. walk: the bay kept free where the path from the doors ends
export const LOT = { x: [32.4, 49.8], z: [-36, 21], bay: 2.7, deep: 5.2, walk: -8, bank: 4.6, yard: { x: [-27, 32.4], z: [-36, 24] } };
const [X0, X1] = LOT.x, [Z0, Z1] = LOT.z, NEAR = X0 + LOT.deep, AWAY = X1 - LOT.deep;
export const bayAt = (k) => LOT.walk + k * LOT.bay;       // (the middle of a bay, counted from the one the path ends at)
// row: 'near' or 'far'; bay; out: does it stand with its nose to the lane?; paint (the truck has its own)
export const CARS = [
  { row: 'far', bay: -1, out: true, paint: 0x9a1b1e }, { row: 'far', bay: 0, out: false, paint: 0xf2f2ee }, { row: 'far', bay: 2, out: true, paint: 0x23406b }, { row: 'far', bay: 5, out: false, paint: 0x8d9298 }, { row: 'far', bay: 6, out: true, paint: 0xf2f2ee },
  { row: 'near', bay: 1, out: false, paint: 0x2f4a3a }, { row: 'near', bay: 4, out: true, paint: 0xa9adb0 }, { row: 'near', bay: -3, out: false, paint: 0xf2f2ee }, { row: 'near', bay: -6, out: true, paint: 0x3a3d42 },
].map((c, i) => ({ ...c, kind: 'car', size: [1.9, 4.6, 1.8], x: (c.row === 'far' ? X1 - 2.55 : X0 + 2.55) + Math.sin(i * 7.3) * 0.14, z: bayAt(c.bay) + Math.sin(i * 4.1 + 1) * 0.12, turn: ((c.row === 'far') === c.out ? -1 : 1) * Math.PI / 2 + Math.sin(i * 2.7) * 0.025 }))
  .concat({ kind: 'truck', size: [2.7, 7.6, 4], x: X1 - 2.1, z: bayAt(-4), turn: Math.PI + 0.012 });             // (along the row, over three bays, its painted side to the doors)

// The ground of it: vec3 lotGround(p, c, far, w): c: the yard's own colour there; far: how far from the eye; w: how wide a pixel is. Needs world.js's noise
const f = (v) => v.toFixed(3), shades = CARS.map((c) => `s = max( s, lotShade( p, vec2( ${f(c.x)}, ${f(c.z)} ), ${Math.abs(Math.sin(c.turn)) > 0.7 ? `vec2( ${f(c.size[1] / 2)}, ${f(c.size[0] / 2)} )` : `vec2( ${f(c.size[0] / 2)}, ${f(c.size[1] / 2)} )`}, ${f(c.size[2])} ) );`).join(' ');
export const LOT_GLSL = `
float lotBox( vec2 p, vec2 c, vec2 h ) { vec2 d = abs( p - c ) - h; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ); }
// (a car's shadow: dark under it, and its sun's shadow, which falls away from the sun by its height)
float lotShade( vec2 p, vec2 c, vec2 h, float tall ) { vec2 away = -vec2( 0.61, 0.71 ) * tall * 0.85; float s = 1.0 - smoothstep( -0.30, 0.16, lotBox( p, c, h ) ); for ( int i = 1; i < 4; i ++ ) s = max( s, 0.86 * ( 1.0 - smoothstep( -0.12, 0.12, lotBox( p, c + away * float( i ) / 3.0, h * ( 1.0 - 0.06 * float( i ) ) ) ) ) ); return s; }
float lotLine( float d, float w ) { return ( 1.0 - smoothstep( 0.05 - 0.5 * w, 0.05 + 0.5 * w, abs( d ) ) ) * clamp( 0.1 / w, 0.0, 1.0 ); }
vec3 lotGround( vec2 p, vec3 c, float far, float w ) {
  float lane = step( ${f(NEAR)}, p.x ) * step( p.x, ${f(AWAY)} ) * step( ${f(Z1 - 0.01)}, p.y ), near = 1.0 - smoothstep( 6.0, 34.0, far );
  bool lot = p.x > ${f(X0)} && p.x < ${f(X1)} && p.y > ${f(Z0)} && p.y < ${f(Z1)};
  if ( lot || lane > 0.5 ) {
    float grit = n2( p * 31.0 ) * 0.6 + n2( p * 73.0 ) * 0.4, worn = f2( p * 0.21 + 4.0 ), patch1 = smoothstep( 0.60, 0.63, n2( floor( p * 0.16 ) + 5.0 ) ) * 0.10;
    c = vec3( 0.060, 0.061, 0.064 ) * ( 0.78 + 0.5 * worn - patch1 ) * mix( 1.0, 0.72 + 0.56 * grit, near );
    if ( lot ) {
      float k = ( p.y - ( ${f(LOT.walk)} ) ) / ${f(LOT.bay)}, n = floor( k + 0.5 ), side = ( abs( k - n ) - 0.5 ) * ${f(LOT.bay)}; bool low = p.x < ${f(NEAR)}, high = p.x > ${f(AWAY)}; float paint = 0.0;
      if ( low || high ) {
        paint = lotLine( side, w ); float mid = low ? p.x - ${f(X0 + LOT.deep / 2)} : p.x - ${f(X1 - LOT.deep / 2)};
        c *= 1.0 - 0.30 * smoothstep( 0.55, 0.9, n2( p * 2.3 ) ) * ( 1.0 - smoothstep( 0.2, 0.7, length( vec2( ( k - n ) * ${f(LOT.bay)}, mid ) ) ) );       // (oil, where engines stand)
        if ( low && abs( n ) < 0.5 ) { float h = ( p.x + p.y ) / 0.9; paint = max( paint, lotLine( ( abs( fract( h ) - 0.5 ) - 0.25 ) * 0.9 * 0.7071, w ) ); }        // (the bay the path ends at: hatched, kept free)
      }
      c = mix( c, vec3( 0.62, 0.62, 0.59 ), paint * ( 0.62 + 0.3 * n2( p * 9.0 ) ) );
      float s = 0.0; ${shades} c *= 1.0 - 0.74 * s;
    }
  } else if ( p.x < ${f(LOT.yard.x[0])} || p.x > ${f(LOT.yard.x[1])} || p.y < ${f(LOT.yard.z[0])} || p.y > ${f(LOT.yard.z[1])} ) {      // (mown grass all round)
    float broad = f2( p * 0.05 ), blade = n2( vec2( p.x * 46.0, p.y * 19.0 ) ); c = mix( vec3( 0.075, 0.125, 0.035 ), vec3( 0.13, 0.175, 0.055 ), broad ) * mix( 1.0, 0.6 + 0.8 * blade, near );
  }
  return c;
}`;

// the low banks the bushes stand on: along the far end and both sides, open where the lane drives out
export const BANK = 0.5, ROAD = [NEAR, AWAY]; const strip = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
export const BANKS = [strip(X1 + 0.16, X1 + LOT.bank, Z0 - LOT.bank, Z1 + LOT.bank), strip(X0, X1 + 0.16, Z0 - LOT.bank, Z0 - 0.16), strip(AWAY + 0.16, X1 + 0.16, Z1 + 0.16, Z1 + LOT.bank), strip(X0, NEAR - 0.16, Z1 + 0.16, Z1 + LOT.bank)];
// where the bushes stand: every 1.9 m along the banks, in two lines, no two alike in size
export function bushes() {
  const out = []; let n = 0; const rnd = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const put = (x, z, face) => { n++; const holly = n % 9 === 4; out.push({ x: x + (rnd(1) - 0.5) * 0.6, z: z + (rnd(2) - 0.5) * 0.7, y: BANK - 0.16, cell: holly ? 3 : Math.floor(rnd(3) * 3), wide: holly ? 2.3 + rnd(4) * 0.5 : 3.3 + rnd(4) * 1.1, high: holly ? 2.9 + rnd(5) * 0.6 : 1.75 + rnd(5) * 0.6, turn: face + (rnd(6) - 0.5) * 0.5, flip: rnd(7) > 0.5, shade: 0.82 + rnd(8) * 0.36 }); };
  for (const b of BANKS) { const along = b.x1 - b.x0 > b.z1 - b.z0 ? 'x' : 'z', L = along === 'x' ? b.x1 - b.x0 : b.z1 - b.z0, W = along === 'x' ? b.z1 - b.z0 : b.x1 - b.x0, N = Math.max(1, Math.round(L / 1.9)); for (let row = 0; row < 2; row++) for (let i = 0; i < N; i++) { const a = (i + 0.5 + row * 0.5) / (N + 0.5) * L, c = W * (row ? 0.68 : 0.34); put(...(along === 'x' ? [b.x0 + a, b.z0 + c, Math.PI / 2] : [b.x0 + c, b.z0 + a, 0])); } }
  return out;
}
