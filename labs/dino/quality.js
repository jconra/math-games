// QUALITY TIERS: potato, normal, gaming (a copy of Mathwood Valley's world/quality.js detection, without its governor's
// memory, so this lab takes nothing from the game). Picked once from what the browser says about the machine; ?q= in
// the address forces one; a choice in the View window is kept for this browser.
//   a software renderer -> potato; no WebGL2 -> potato (the game's maker's work computer); under 4 GB or 4 cores -> potato;
//   a phone or tablet -> normal; a known dedicated graphics card -> gaming; anything else -> normal
export const TIERS = ['potato', 'normal', 'gaming'];
const KEY = 'dinolab.quality';
export function gpuName(renderer) {
  try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)); } catch (e) { return ''; }
}
export function detectTier(renderer) {
  const name = gpuName(renderer), mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) return { tier: 'potato', why: 'software rendering, no graphics card in use' };
  if (!renderer.capabilities.isWebGL2) return { tier: 'potato', why: 'no WebGL2' + (name ? ' · ' + name : '') };
  if (mem < 4 || cores < 4) return { tier: 'potato', why: mem + ' GB, ' + cores + ' cores' };
  if (mobile) return { tier: 'normal', why: 'phone or tablet' };
  if (/GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Apple M\d|Arc\(TM\)|Arc A/i.test(name)) return { tier: 'gaming', why: name };
  return { tier: 'normal', why: name || 'unknown graphics' };
}
export function chooseTier(renderer) {
  const q = new URLSearchParams(location.search).get('q');
  if (TIERS.includes(q)) return { tier: q, why: 'from the address', source: 'forced' };
  try { const saved = localStorage.getItem(KEY); if (TIERS.includes(saved)) return { tier: saved, why: 'your choice', source: 'saved' }; } catch (e) { /* no storage */ }
  return { ...detectTier(renderer), source: 'detected' };
}
export function saveTier(tier) { try { if (tier) localStorage.setItem(KEY, tier); else localStorage.removeItem(KEY); } catch (e) { /* no storage */ } }
