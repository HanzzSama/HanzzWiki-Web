// Per-face normal rotation, Lambert diffuse shading, and Blinn specular highlight
const DEG2RAD = Math.PI / 180;

export function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

// Rotate local normal by rotateY then rotateX (matching CSS: rotateX(...) rotateY(...))
export function rotateNormal(n, rotXDeg, rotYDeg) {
  const ry = rotYDeg * DEG2RAD;
  const rx = rotXDeg * DEG2RAD;

  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  // CSS rotateY: x' = x*cos + z*sin, z' = -x*sin + z*cos
  const x1 = n[0] * cy + n[2] * sy;
  const y1 = n[1];
  const z1 = -n[0] * sy + n[2] * cy;

  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  // CSS rotateX: y' = y*cos - z*sin, z' = y*sin + z*cos
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  return [x1, y2, z2];
}

export function computeFaceLighting(localNormal, rotXDeg, rotYDeg, lightDir, isMetal) {
  const wn = rotateNormal(localNormal, rotXDeg, rotYDeg);
  const l = normalize(lightDir);

  // Lambert diffuse
  const diffuse = Math.max(0, wn[0] * l[0] + wn[1] * l[1] + wn[2] * l[2]);
  const shadeOpacity = Math.max(0, 0.78 - diffuse) * 0.6;

  // Blinn-Phong half vector with viewer at (0, 0, 1)
  const h = normalize([l[0], l[1], l[2] + 1]);
  const ndoth = Math.max(0, wn[0] * h[0] + wn[1] * h[1] + wn[2] * h[2]);
  const power = isMetal ? 22 : 9;
  const specScale = isMetal ? 0.55 : 0.28;
  const specOpacity = Math.pow(ndoth, power) * specScale;

  // Highlight slides across face as normal turns
  const specX = -wn[0] * 90;
  const specY = -wn[1] * 60;

  return {
    shadeOpacity: Math.round(shadeOpacity * 1000) / 1000,
    specOpacity: Math.round(specOpacity * 1000) / 1000,
    specX: Math.round(specX * 10) / 10,
    specY: Math.round(specY * 10) / 10,
  };
}
