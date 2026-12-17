// THE COAT SEEN FROM FURTHER OFF (PETS 3). A pet's coat is laid out in its picture as hundreds of pieces packed a few
// texels apart. Seen from further off, the graphics card draws it from halved copies of the picture (its mipmaps), and in
// the quarter- and eighth-size copies a thin piece is less than a texel wide: it takes the colour of whatever lies next
// to it in the picture, often a pale piece from elsewhere on the body, and shows as a thin pale line along the back, the
// flank or the tail. So the coat is never drawn from a copy smaller than the half-size one: where the card would reach
// for a smaller copy, the pixel takes four samples of the half-size copy spread across what it covers instead. Pets are
// a small part of the screen, so the three extra samples cost little. WebGL 1 has no way to choose the copy: there the
// coat is drawn as before.
//   coatLook(material): once a material, before it is first drawn
export function coatLook(m) {
  if (!m || !m.map || m.userData.coatLook) return;
  m.userData.coatLook = true;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (before) before(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  #if __VERSION__ >= 300
    vec2 coatSize = vec2(textureSize(map, 0));
    vec2 cdx = dFdx(vMapUv), cdy = dFdy(vMapUv);
    float coatFar = max(dot(cdx * coatSize, cdx * coatSize), dot(cdy * coatSize, cdy * coatSize));
    vec4 sampledDiffuseColor;
    if (coatFar <= 4.0) sampledDiffuseColor = texture(map, vMapUv);
    else {
      float k = sqrt(4.0 / coatFar); vec2 gx = cdx * k, gy = cdy * k;
      sampledDiffuseColor = 0.25 * (textureGrad(map, vMapUv + 0.25 * (cdx + cdy), gx, gy) + textureGrad(map, vMapUv + 0.25 * (cdx - cdy), gx, gy)
        + textureGrad(map, vMapUv - 0.25 * (cdx - cdy), gx, gy) + textureGrad(map, vMapUv - 0.25 * (cdx + cdy), gx, gy));
    }
  #else
    vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  #endif
  diffuseColor *= sampledDiffuseColor;
#endif
`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => key() + '|coatLook';
  m.needsUpdate = true;
}
