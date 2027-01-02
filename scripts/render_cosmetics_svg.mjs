#!/usr/bin/env node
/**
 * scripts/render_cosmetics_svg.mjs — V3.1
 * Generates 2 ultra-crisp 4x supersampled (1536x1920, 4 cols x 5 rows of 384x384 cells)
 * transparent watercolor illustration sheets matching ART_STYLE.md (#3E3138 brown outlines,
 * pastel cel-shading, champagne gold, ivory highlights), rendered via headless Chrome 158.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCRATCH = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/74bfe142-f2e5-4e20-854f-da7bf3308d8e/scratch';
fs.mkdirSync(SCRATCH, { recursive: true });

const INK = '#3E3138';

const SHARED_DEFS = `
<defs>
  <linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFF5C8"/>
    <stop offset="45%" stop-color="#E6C475"/>
    <stop offset="100%" stop-color="#B0812F"/>
  </linearGradient>
  <linearGradient id="gGoldSoft" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FFF8DC"/>
    <stop offset="60%" stop-color="#F0D28B"/>
    <stop offset="100%" stop-color="#C89B49"/>
  </linearGradient>
  <linearGradient id="gRoseGold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFEAE5"/>
    <stop offset="50%" stop-color="#E8B29F"/>
    <stop offset="100%" stop-color="#B47267"/>
  </linearGradient>
  <linearGradient id="gSilver" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="45%" stop-color="#DCE8F5"/>
    <stop offset="100%" stop-color="#8FA4BE"/>
  </linearGradient>
  <linearGradient id="gPearl" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="55%" stop-color="#FFF7EC"/>
    <stop offset="100%" stop-color="#E5DACB"/>
  </linearGradient>
  <linearGradient id="gIce" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="35%" stop-color="#C8F2FF"/>
    <stop offset="78%" stop-color="#76BDE8"/>
    <stop offset="100%" stop-color="#4D8FCC"/>
  </linearGradient>
  <linearGradient id="gSakura" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFF5F8"/>
    <stop offset="42%" stop-color="#FFD1E1"/>
    <stop offset="82%" stop-color="#F29DBB"/>
    <stop offset="100%" stop-color="#CF7497"/>
  </linearGradient>
  <linearGradient id="gEmerald" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#F2FFF8"/>
    <stop offset="42%" stop-color="#AEEFD0"/>
    <stop offset="82%" stop-color="#58C496"/>
    <stop offset="100%" stop-color="#358C6B"/>
  </linearGradient>
  <linearGradient id="gAqua" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#F0FFFF"/>
    <stop offset="40%" stop-color="#A2F2F5"/>
    <stop offset="85%" stop-color="#4AB8D4"/>
    <stop offset="100%" stop-color="#2D7E9E"/>
  </linearGradient>
  <linearGradient id="gCrimson" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFE0E5"/>
    <stop offset="40%" stop-color="#D96B7E"/>
    <stop offset="85%" stop-color="#9E3B50"/>
    <stop offset="100%" stop-color="#6B2435"/>
  </linearGradient>
  <linearGradient id="gNavy" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#607399"/>
    <stop offset="55%" stop-color="#384766"/>
    <stop offset="100%" stop-color="#242E45"/>
  </linearGradient>
  <linearGradient id="gLavender" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="40%" stop-color="#E2D6FF"/>
    <stop offset="82%" stop-color="#A996EB"/>
    <stop offset="100%" stop-color="#7663B8"/>
  </linearGradient>
  <linearGradient id="gStraw" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFF2CC"/>
    <stop offset="55%" stop-color="#E6C98C"/>
    <stop offset="100%" stop-color="#B08A4F"/>
  </linearGradient>
  <linearGradient id="gWood" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#C99E76"/>
    <stop offset="50%" stop-color="#9E714C"/>
    <stop offset="100%" stop-color="#6E4B33"/>
  </linearGradient>
  <linearGradient id="gWing" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="65%" stop-color="#F2F8FF"/>
    <stop offset="100%" stop-color="#CFE2F5"/>
  </linearGradient>
  <linearGradient id="gWingGold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="55%" stop-color="#FFF5D9"/>
    <stop offset="100%" stop-color="#EED492"/>
  </linearGradient>
  <linearGradient id="gBrass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFF0BF"/>
    <stop offset="45%" stop-color="#D9A857"/>
    <stop offset="100%" stop-color="#8C6024"/>
  </linearGradient>
  <linearGradient id="gGunDark" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#A69FB5"/>
    <stop offset="50%" stop-color="#6E657D"/>
    <stop offset="100%" stop-color="#4B4359"/>
  </linearGradient>
  <radialGradient id="gGlowGold" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFF8B8" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#FFE082" stop-opacity="0.35"/>
    <stop offset="100%" stop-color="#FFE082" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gGlowIce" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#E3FAFF" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#8CE0FF" stop-opacity="0.35"/>
    <stop offset="100%" stop-color="#8CE0FF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gGlowPink" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFF0F6" stop-opacity="0.95"/>
    <stop offset="55%" stop-color="#FFBDD6" stop-opacity="0.35"/>
    <stop offset="100%" stop-color="#FFBDD6" stop-opacity="0"/>
  </radialGradient>
</defs>`;

const wingPair = (cx, cy, s = 1, fill = 'url(#gWing)', strokeW = 4) => `
  <g transform="translate(${cx},${cy}) scale(${s})">
    <path d="M-6,4 C-22,-16 -52,-22 -64,-10 C-50,-2 -44,6 -36,8 C-50,8 -56,16 -44,20 C-30,22 -18,18 -6,12 Z" fill="${fill}" stroke="${INK}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <path d="M-12,6 C-26,-6 -40,-8 -48,-4 M-16,10 C-28,6 -36,8 -40,12" fill="none" stroke="#9EB7D4" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M6,4 C22,-16 52,-22 64,-10 C50,-2 44,6 36,8 C50,8 56,16 44,20 C30,22 18,18 6,12 Z" fill="${fill}" stroke="${INK}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <path d="M12,6 C26,-6 40,-8 48,-4 M16,10 C28,6 36,8 40,12" fill="none" stroke="#9EB7D4" stroke-width="2.4" stroke-linecap="round"/>
  </g>`;

const star4 = (cx, cy, r, fill = '#FFF9DE', stroke = '#B58932', sw = 2.4) =>
  `<path d="M${cx},${cy - r} Q${cx + r * 0.16},${cy - r * 0.16} ${cx + r},${cy} Q${cx + r * 0.16},${cy + r * 0.16} ${cx},${cy + r} Q${cx - r * 0.16},${cy + r * 0.16} ${cx - r},${cy} Q${cx - r * 0.16},${cy - r * 0.16} ${cx},${cy - r} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;

const ribbonBow = (cx, cy, s = 1, grad = 'url(#gSakura)', knot = 'url(#gGold)') => `
  <g transform="translate(${cx},${cy}) scale(${s})">
    <path d="M-6,4 C-22,22 -30,36 -26,46 C-16,44 -10,32 -2,12 Z" fill="${grad}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
    <path d="M6,4 C22,22 30,36 26,46 C16,44 10,32 2,12 Z" fill="${grad}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
    <path d="M-4,-2 C-26,-28 -56,-14 -48,10 C-42,26 -16,18 -4,4 Z" fill="${grad}" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
    <path d="M4,-2 C26,-28 56,-14 48,10 C42,26 16,18 4,4 Z" fill="${grad}" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
    <path d="M-34,-2 C-22,0 -16,4 -10,4 M34,-2 C22,0 16,4 10,4" fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="-11" y="-10" width="22" height="20" rx="8" fill="${knot}" stroke="${INK}" stroke-width="4.4"/>
    <ellipse cx="-3" cy="-4" rx="4" ry="2.6" fill="#FFFFFF" opacity="0.7"/>
  </g>`;

const blossom = (cx, cy, r = 16, pet = '#FFD6E5', center = '#F5C453') => {
  let out = `<g transform="translate(${cx},${cy})">`;
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * Math.PI / 180;
    const px = Math.cos(a) * r * 0.62;
    const py = Math.sin(a) * r * 0.62;
    out += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(r * 0.56).toFixed(1)}" ry="${(r * 0.39).toFixed(1)}" transform="rotate(${i * 72 - 90},${px.toFixed(1)},${py.toFixed(1)})" fill="${pet}" stroke="${INK}" stroke-width="3.2"/>`;
  }
  out += `<circle cx="0" cy="0" r="${(r * 0.28).toFixed(1)}" fill="${center}" stroke="${INK}" stroke-width="2.4"/>`;
  out += `</g>`;
  return out;
};

// ---------------- 20 WEAPONS (4 cols x 5 rows) ----------------
function maidBroom(theme) {
  const cfg = {
    classic: { shaft: 'url(#gSilver)', blade: 'url(#gIce)', bristle: 'url(#gStraw)', cuff: 'url(#gSilver)', bow: null, wing: 'url(#gWing)', glow: 'url(#gGlowIce)' },
    sakura: { shaft: 'url(#gRoseGold)', blade: 'url(#gSakura)', bristle: '#FFF0D9', cuff: 'url(#gSakura)', bow: 'url(#gSakura)', wing: 'url(#gWing)', glow: 'url(#gGlowPink)' },
    coral: { shaft: 'url(#gPearl)', blade: 'url(#gAqua)', bristle: '#F7E7C8', cuff: 'url(#gAqua)', bow: 'url(#gAqua)', wing: 'url(#gWing)', glow: 'url(#gGlowIce)' },
    seraph: { shaft: 'url(#gGold)', blade: 'url(#gGoldSoft)', bristle: '#FFFBF0', cuff: 'url(#gGold)', bow: 'url(#gGoldSoft)', wing: 'url(#gWingGold)', glow: 'url(#gGlowGold)' },
  }[theme];

  return `
    <g transform="translate(192,192) rotate(45)">
      <circle cx="0" cy="-120" r="64" fill="${cfg.glow}"/>
      <!-- Broom bristles (bottom) -->
      <path d="M-16,66 L16,66 L44,162 C26,174 -26,174 -44,162 Z" fill="${cfg.bristle}" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
      <path d="M-12,84 L-26,162 M-4,84 L-10,168 M6,84 L12,168 M14,84 L28,162" fill="none" stroke="#9C7A4D" stroke-width="3" stroke-linecap="round"/>
      <!-- Cuff -->
      <path d="M-24,62 L24,62 L30,86 C12,94 -12,94 -30,86 Z" fill="${cfg.cuff}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <ellipse cx="0" cy="76" rx="16" ry="4" fill="#FFFFFF" opacity="0.55"/>
      <!-- Long Shaft -->
      <rect x="-7.5" y="-82" width="15" height="148" rx="6" fill="${cfg.shaft}" stroke="${INK}" stroke-width="5"/>
      <rect x="-4" y="-76" width="4" height="136" rx="2" fill="#FFFFFF" opacity="0.65"/>
      <!-- Collar wings & filigree -->
      ${wingPair(0, -68, theme === 'seraph' ? 1.15 : 0.88, cfg.wing, 4.4)}
      <!-- Spear / Crystal Blade -->
      ${theme === 'coral'
        ? `<path d="M0,-168 C16,-142 22,-112 18,-80 L0,-72 L-18,-80 C-22,-112 -16,-142 0,-168 Z" fill="${cfg.blade}" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
           <path d="M-36,-116 C-40,-96 -28,-80 -14,-74 M36,-116 C40,-96 28,-80 14,-74" fill="none" stroke="url(#gGold)" stroke-width="6.5" stroke-linecap="round"/>
           <circle cx="0" cy="-118" r="10" fill="#FFE6F2" stroke="${INK}" stroke-width="3.6"/>`
        : `<path d="M0,-172 L24,-108 L0,-68 L-24,-108 Z" fill="${cfg.blade}" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
           <path d="M0,-166 L0,-74" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4.5" stroke-linecap="round"/>
           <path d="M0,-166 L18,-108 L0,-76 Z" fill="#3E3138" fill-opacity="0.14"/>`}
      <polygon points="0,-102 10,-86 0,-70 -10,-86" fill="${theme === 'sakura' ? '#FFF0F6' : theme === 'seraph' ? '#FFFAD6' : '#E3F8FF'}" stroke="${INK}" stroke-width="3.6"/>
      ${cfg.bow ? ribbonBow(0, 56, 0.72, cfg.bow, 'url(#gGold)') : ''}
      ${theme === 'sakura' ? blossom(0, -84, 15) : ''}
      ${star4(38, -138, 12)} ${star4(-36, -124, 9)}
    </g>`;
}

function butlerRapier(theme) {
  const cfg = {
    classic: { blade: 'url(#gSilver)', guard: 'url(#gGold)', gem: 'url(#gIce)', grip: '#434E6B', glow: null },
    rose: { blade: 'linear-gradient(135deg,#FFF5F8,#F0C8D4,#B58296)', guard: 'url(#gRoseGold)', gem: 'url(#gSakura)', grip: '#7D394C', glow: 'url(#gGlowPink)' },
    starlight: { blade: 'url(#gIce)', guard: 'url(#gGold)', gem: 'url(#gLavender)', grip: '#3A457A', glow: 'url(#gGlowIce)' },
    seraph: { blade: 'url(#gPearl)', guard: 'url(#gGoldSoft)', gem: 'url(#gIce)', grip: '#E8DAC2', glow: 'url(#gGlowGold)' },
  }[theme];

  return `
    <g transform="translate(192,192) rotate(225)">
      ${cfg.glow ? `<circle cx="0" cy="-90" r="64" fill="${cfg.glow}"/>` : ''}
      <!-- Slender blade pointing down-left after 225deg -->
      <path d="M0,-178 L11,-40 L0,-34 L-11,-40 Z" fill="${theme === 'rose' ? '#F7DAE3' : cfg.blade}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M0,-172 L0,-42" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M0,-172 L9,-42 L0,-38 Z" fill="#3E3138" fill-opacity="0.14"/>
      <!-- Cup / Winged Handguard -->
      ${theme === 'seraph' ? wingPair(0, -40, 1.0, 'url(#gWingGold)', 4.2) : ''}
      <path d="M-36,-34 C-32,-56 32,-56 36,-34 C26,-16 -26,-16 -36,-34 Z" fill="${cfg.guard}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <!-- Knuckle bow loop -->
      <path d="M30,-30 C48,0 44,44 8,54" fill="none" stroke="${cfg.guard}" stroke-width="11" stroke-linecap="round"/>
      <path d="M30,-30 C48,0 44,44 8,54" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <!-- Grip -->
      <rect x="-8" y="-22" width="16" height="72" rx="6" fill="${cfg.grip}" stroke="${INK}" stroke-width="5"/>
      <path d="M-7,-6 L7,2 M-7,12 L7,20 M-7,30 L7,38" stroke="url(#gGold)" stroke-width="3.6"/>
      <!-- Pommel -->
      <circle cx="0" cy="60" r="14" fill="${cfg.guard}" stroke="${INK}" stroke-width="5"/>
      <circle cx="0" cy="60" r="6" fill="${cfg.gem}" stroke="${INK}" stroke-width="2.6"/>
      <!-- Center Ornament -->
      ${theme === 'rose' ? blossom(-16, -24, 18, '#F5A2BC', '#FFE58A') : ''}
      ${theme === 'starlight' ? star4(0, -40, 22, '#FFF2B2', INK, 3.4) : ''}
      <circle cx="0" cy="-34" r="8" fill="${cfg.gem}" stroke="${INK}" stroke-width="3.2"/>
    </g>`;
}

function knightGreatsword(theme) {
  const cfg = {
    classic: { blade: 'url(#gSilver)', fuller: 'url(#gGold)', guard: 'url(#gGold)', gem: 'url(#gIce)', wing: 'url(#gWing)', grip: '#4F3C37', glow: null },
    emerald: { blade: 'url(#gSilver)', fuller: 'url(#gEmerald)', guard: 'url(#gSilver)', gem: 'url(#gEmerald)', wing: 'url(#gWing)', grip: '#2D6351', glow: 'url(#gGlowIce)' },
    dawn: { blade: 'url(#gPearl)', fuller: 'url(#gCrimson)', guard: 'url(#gGold)', gem: 'url(#gCrimson)', wing: 'url(#gWingGold)', grip: '#6E2B38', glow: 'url(#gGlowPink)' },
    seraph: { blade: 'url(#gPearl)', fuller: 'url(#gGoldSoft)', guard: 'url(#gGold)', gem: 'url(#gIce)', wing: 'url(#gWingGold)', grip: '#E8D9BF', glow: 'url(#gGlowGold)' },
  }[theme];

  return `
    <g transform="translate(192,192) rotate(45)">
      ${cfg.glow ? `<circle cx="0" cy="-70" r="78" fill="${cfg.glow}"/>` : ''}
      <!-- Broad heroic blade -->
      <path d="M0,-176 L30,-128 L25,38 L-25,38 L-30,-128 Z" fill="${cfg.blade}" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
      <!-- Bevel shadow -->
      <path d="M0,-170 L24,-128 L20,34 L0,34 Z" fill="#3E3138" fill-opacity="0.14"/>
      <path d="M-20,-124 L0,-164 L0,32 L-16,32 Z" fill="#FFFFFF" fill-opacity="0.45"/>
      <!-- Ornate Fuller -->
      <path d="M0,-124 L9,-96 L7,28 L-7,28 L-9,-96 Z" fill="${cfg.fuller}" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>
      <!-- Winged Crossguard -->
      ${wingPair(0, 36, theme === 'seraph' ? 1.18 : 0.92, cfg.wing, 4.4)}
      <path d="M-56,34 L-24,22 L24,22 L56,34 L48,54 L22,48 L0,62 L-22,48 L-48,54 Z" fill="${cfg.guard}" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
      <polygon points="0,20 14,38 0,56 -14,38" fill="${cfg.gem}" stroke="${INK}" stroke-width="3.8"/>
      <!-- Two-hand Hilt -->
      <rect x="-11" y="54" width="22" height="72" rx="6" fill="${cfg.grip}" stroke="${INK}" stroke-width="5.2"/>
      <path d="M-10,72 L10,80 M-10,92 L10,100 M-10,112 L10,120" stroke="url(#gGold)" stroke-width="3.8"/>
      <!-- Pommel -->
      <circle cx="0" cy="138" r="16" fill="${cfg.guard}" stroke="${INK}" stroke-width="5.2"/>
      <circle cx="0" cy="138" r="7" fill="${cfg.gem}" stroke="${INK}" stroke-width="3"/>
      ${theme === 'seraph' ? `<circle cx="0" cy="138" r="26" fill="none" stroke="url(#gGold)" stroke-width="4.2" stroke-dasharray="10 6"/>` : ''}
      ${star4(-36, -120, 12)} ${star4(38, -80, 10)}
    </g>`;
}

function mageStaff(theme) {
  const cfg = {
    classic: { shaft: 'url(#gSilver)', head: 'url(#gGold)', orb: 'url(#gIce)', wing: 'url(#gWing)', glow: 'url(#gGlowIce)' },
    sakura: { shaft: 'url(#gRoseGold)', head: 'url(#gGoldSoft)', orb: 'url(#gSakura)', wing: 'url(#gWing)', glow: 'url(#gGlowPink)' },
    forest: { shaft: 'url(#gWood)', head: 'url(#gGold)', orb: 'url(#gEmerald)', wing: null, glow: 'url(#gGlowIce)' },
    seraph: { shaft: 'url(#gGoldSoft)', head: 'url(#gGold)', orb: 'url(#gGoldSoft)', wing: 'url(#gWingGold)', glow: 'url(#gGlowGold)' },
  }[theme];

  return `
    <g transform="translate(192,192) rotate(-14)">
      <circle cx="0" cy="-104" r="72" fill="${cfg.glow}"/>
      <!-- Staff shaft -->
      <rect x="-8" y="-68" width="16" height="226" rx="8" fill="${cfg.shaft}" stroke="${INK}" stroke-width="5.2"/>
      <rect x="-4" y="-62" width="4.5" height="214" rx="2" fill="#FFFFFF" opacity="0.5"/>
      <!-- Ferrule bottom tip -->
      <path d="M-12,146 L12,146 L0,174 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="4.8" stroke-linejoin="round"/>
      <!-- Finial collar -->
      <path d="M-24,-64 L24,-64 L16,-40 L-16,-40 Z" fill="${cfg.head}" stroke="${INK}" stroke-width="4.8" stroke-linejoin="round"/>
      ${cfg.wing ? wingPair(0, -104, theme === 'seraph' ? 1.25 : 0.98, cfg.wing, 4.4) : `
        <path d="M-12,-96 C-42,-112 -52,-82 -26,-70 C-42,-58 -36,-42 -12,-56" fill="url(#gEmerald)" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M12,-96 C42,-112 52,-82 26,-70 C42,-58 36,-42 12,-56" fill="url(#gEmerald)" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>`}
      <!-- Cradle ring / crescent -->
      ${theme === 'sakura'
        ? `<path d="M0,-148 C48,-148 54,-66 0,-64 C-54,-66 -48,-148 0,-148 Z M0,-134 C-32,-134 -34,-80 0,-78 C34,-80 32,-134 0,-134 Z" fill="url(#gRoseGold)" stroke="${INK}" stroke-width="4.8" fill-rule="evenodd"/>
           ${blossom(-26, -70, 14)} ${blossom(28, -130, 12)}`
        : `<circle cx="0" cy="-104" r="42" fill="none" stroke="${cfg.head}" stroke-width="11"/>
           <circle cx="0" cy="-104" r="42" fill="none" stroke="${INK}" stroke-width="3.6"/>
           <circle cx="0" cy="-104" r="36" fill="none" stroke="${INK}" stroke-width="3"/>`}
      <!-- Core Crystal / Star -->
      ${theme === 'forest'
        ? `<circle cx="0" cy="-104" r="24" fill="${cfg.orb}" stroke="${INK}" stroke-width="5"/><ellipse cx="-7" cy="-112" rx="7" ry="5" fill="#FFFFFF" opacity="0.8"/>`
        : star4(0, -104, 34, cfg.orb, INK, 4.6)}
      ${star4(0, -156, 12)} ${star4(-38, -138, 9)} ${star4(38, -70, 10)}
      ${theme === 'sakura' ? `<line x1="20" y1="-58" x2="20" y2="-28" stroke="url(#gGold)" stroke-width="3.6"/>${star4(20, -24, 9, '#FFD1E1', INK, 2.8)}` : ''}
    </g>`;
}

function gunnerRevolver(theme) {
  const cfg = {
    classic: { metal: 'url(#gSilver)', trim: 'url(#gGold)', grip: 'url(#gPearl)', cyl: '#B9CCE0', gem: 'url(#gIce)' },
    brass: { metal: 'url(#gBrass)', trim: 'url(#gGoldSoft)', grip: 'url(#gWood)', cyl: 'url(#gIce)', gem: 'url(#gIce)' },
    crimson: { metal: 'url(#gGunDark)', trim: 'url(#gGold)', grip: 'url(#gCrimson)', cyl: 'url(#gGoldSoft)', gem: 'url(#gCrimson)' },
    seraph: { metal: 'url(#gPearl)', trim: 'url(#gGold)', grip: 'url(#gPearl)', cyl: 'url(#gGoldSoft)', gem: 'url(#gIce)' },
  }[theme];

  // Barrel points left-up (~14°), handle bottom-right
  return `
    <g transform="translate(192,196) rotate(12)">
      <!-- Handle grip -->
      <path d="M56,16 C88,16 112,56 122,102 L72,110 C62,72 48,46 30,34 Z" fill="${cfg.grip}" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
      <circle cx="88" cy="70" r="10" fill="${cfg.trim}" stroke="${INK}" stroke-width="3.8"/>
      <!-- Trigger guard -->
      <path d="M-2,22 C-2,58 34,62 50,30" fill="none" stroke="${cfg.trim}" stroke-width="9" stroke-linecap="round"/>
      <path d="M-2,22 C-2,58 34,62 50,30" fill="none" stroke="${INK}" stroke-width="3.4"/>
      <path d="M22,22 C20,38 28,44 34,38" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <!-- Frame & Hammer -->
      <path d="M-32,-26 L56,-26 L76,-4 L64,26 L-28,26 Z" fill="${cfg.metal}" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
      <path d="M44,-26 C56,-44 74,-44 78,-26 L62,-18 Z" fill="${cfg.trim}" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
      <!-- Long engraved barrel pointing left -->
      <rect x="-152" y="-26" width="124" height="28" rx="6" fill="${cfg.metal}" stroke="${INK}" stroke-width="5.6"/>
      <rect x="-138" y="-2" width="108" height="14" rx="5" fill="${cfg.trim}" stroke="${INK}" stroke-width="4.6"/>
      <path d="M-150,-26 L-134,-44 L-122,-26 Z" fill="${cfg.trim}" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
      <path d="M-142,-16 L-42,-16" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Cylinder -->
      <rect x="-18" y="-22" width="52" height="44" rx="10" fill="${cfg.cyl}" stroke="${INK}" stroke-width="5.2"/>
      <path d="M-4,-20 L-4,20 M16,-20 L16,20" stroke="${INK}" stroke-width="3.4" stroke-opacity="0.55"/>
      <circle cx="6" cy="0" r="9" fill="${cfg.gem}" stroke="${INK}" stroke-width="3.2"/>
      <!-- Mini angel wing sight for Seraph -->
      ${theme === 'seraph' ? `<path d="M-104,-26 C-92,-58 -58,-68 -40,-48 C-56,-40 -68,-34 -76,-26 Z" fill="url(#gWingGold)" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>` : ''}
      ${theme === 'crimson' ? star4(-90, -12, 10, '#FFE8A0', INK, 2.2) : ''}
    </g>`;
}

// ---------------- 20 HEADGEARS (4 cols x 5 rows) ----------------
const HEADGEARS = [
  // Row 0: Maid
  () => `<g transform="translate(192,202)">
    <path d="M-110,-10 C-94,-58 -50,-74 0,-74 C50,-74 94,-58 110,-10" fill="none" stroke="url(#gPearl)" stroke-width="26" stroke-linecap="round"/>
    <path d="M-110,-10 C-94,-58 -50,-74 0,-74 C50,-74 94,-58 110,-10" fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round"/>
    ${ribbonBow(0, -34, 1.85, 'url(#gSakura)', 'url(#gGold)')}
    <circle cx="-26" cy="18" r="14" fill="url(#gGold)" stroke="${INK}" stroke-width="4.4"/>
    <circle cx="26" cy="18" r="14" fill="url(#gGold)" stroke="${INK}" stroke-width="4.4"/>
    ${blossom(-62, -40, 18)} ${blossom(62, -40, 18)}
  </g>`,
  () => `<g transform="translate(192,216)">
    <!-- Lace headband -->
    <path d="M-104,16 C-82,-22 82,-22 104,16" fill="none" stroke="url(#gPearl)" stroke-width="22" stroke-linecap="round"/>
    <path d="M-104,16 C-82,-22 82,-22 104,16" fill="none" stroke="${INK}" stroke-width="5"/>
    <!-- Fluffy Bunny Ears -->
    <path d="M-54,-6 C-78,-84 -116,-142 -78,-154 C-44,-162 -20,-88 -18,-8 Z" fill="url(#gPearl)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    <path d="M-54,-18 C-70,-78 -92,-124 -72,-130 C-54,-136 -38,-82 -32,-20 Z" fill="url(#gSakura)" stroke="${INK}" stroke-width="3.4"/>
    <path d="M54,-6 C78,-84 116,-142 78,-154 C44,-162 20,-88 18,-8 Z" fill="url(#gPearl)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    <path d="M54,-18 C70,-78 92,-124 72,-130 C54,-136 38,-82 32,-20 Z" fill="url(#gSakura)" stroke="${INK}" stroke-width="3.4"/>
    ${ribbonBow(0, -14, 1.05, 'url(#gSakura)', 'url(#gGold)')}
  </g>`,
  () => `<g transform="translate(192,202)">
    <path d="M-112,18 C-102,-42 102,-42 112,18 C82,36 -82,36 -112,18 Z" fill="none" stroke="#6BB588" stroke-width="18"/>
    <path d="M-112,18 C-102,-42 102,-42 112,18 C82,36 -82,36 -112,18 Z" fill="none" stroke="${INK}" stroke-width="4.6"/>
    ${blossom(-82, 4, 24, '#FFD6E5')} ${blossom(-42, -22, 26, '#FFF7CC')}
    ${blossom(0, -28, 30, '#FFD6E5')} ${blossom(44, -22, 26, '#D6F5FF')}
    ${blossom(84, 4, 24, '#FFF7CC')}
    <path d="M-30,22 C-58,56 -44,82 -26,76" fill="none" stroke="url(#gPearl)" stroke-width="10" stroke-linecap="round"/>
    <path d="M30,22 C58,56 44,82 26,76" fill="none" stroke="url(#gPearl)" stroke-width="10" stroke-linecap="round"/>
  </g>`,
  () => `<g transform="translate(192,216)">
    ${wingPair(0, -32, 1.38, 'url(#gWingGold)', 4.6)}
    <path d="M-92,16 L-76,-48 L-34,-18 L0,-86 L34,-18 L76,-48 L92,16 C40,28 -40,28 -92,16 Z" fill="url(#gGoldSoft)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    <polygon points="0,-54 18,-18 0,16 -18,-18" fill="url(#gIce)" stroke="${INK}" stroke-width="4.4"/>
    <circle cx="-54" cy="-6" r="10" fill="url(#gPearl)" stroke="${INK}" stroke-width="3.6"/>
    <circle cx="54" cy="-6" r="10" fill="url(#gPearl)" stroke="${INK}" stroke-width="3.6"/>
    ${star4(0, -104, 18)}
  </g>`,

  // Row 1: Butler
  () => `<g transform="translate(192,214) rotate(-12)">
    <path d="M-58,-98 L58,-98 L68,26 L-68,26 Z" fill="url(#gNavy)" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
    <ellipse cx="0" cy="28" rx="112" ry="26" fill="url(#gNavy)" stroke="${INK}" stroke-width="5.2"/>
    <path d="M-67,-6 Q0,8 67,-6 L68,18 Q0,30 -68,18 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="4"/>
    <path d="M42,-4 C84,-44 124,-80 134,-116 C96,-106 66,-64 38,-18 Z" fill="url(#gWing)" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
    <path d="M44,-14 Q86,-62 126,-106" fill="none" stroke="#9EB7D4" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="44" cy="4" r="12" fill="url(#gIce)" stroke="${INK}" stroke-width="3.8"/>
    <circle cx="40" cy="0" r="3.5" fill="#FFFFFF" opacity="0.85"/>
  </g>`,
  () => `<g transform="translate(192,208)">
    <path d="M-98,18 C-110,-48 -42,-74 0,-74 C42,-74 110,-48 98,18" fill="none" stroke="url(#gGold)" stroke-width="10"/>
    ${[-86,-62,-32,0,32,62,86].map((x,i) => {
      const y = -58 + Math.abs(i-3)*16 + (i===3?-12:0);
      const rot = (i-3)*22;
      return `<ellipse cx="${x}" cy="${y}" rx="20" ry="9" transform="rotate(${rot},${x},${y})" fill="url(#gGoldSoft)" stroke="${INK}" stroke-width="3.6"/>`;
    }).join('')}
    <circle cx="-46" cy="-42" r="9" fill="url(#gPearl)" stroke="${INK}" stroke-width="3.2"/>
    <circle cx="46" cy="-42" r="9" fill="url(#gPearl)" stroke="${INK}" stroke-width="3.2"/>
    <circle cx="0" cy="-64" r="12" fill="url(#gIce)" stroke="${INK}" stroke-width="3.8"/>
  </g>`,
  () => `<g transform="translate(192,204) rotate(-8)">
    <path d="M-112,24 C-118,-56 118,-72 118,22 C84,48 -84,52 -112,24 Z" fill="url(#gNavy)" stroke="${INK}" stroke-width="5.6"/>
    <ellipse cx="0" cy="28" rx="98" ry="18" fill="url(#gGold)" stroke="${INK}" stroke-width="4.6"/>
    ${star4(-36, -12, 16, '#FFF5C8', INK, 3)}
    ${star4(38, -22, 12, '#C8F2FF', INK, 2.6)}
    <line x1="70" y1="8" x2="84" y2="54" stroke="url(#gGold)" stroke-width="4.2"/>
    ${star4(86, 62, 14, '#FFE58C', INK, 3.2)}
  </g>`,
  () => `<g transform="translate(192,196)">
    <circle cx="0" cy="0" r="88" fill="url(#gGlowGold)"/>
    ${wingPair(0, 6, 1.32, 'url(#gWingGold)', 4.4)}
    <ellipse cx="0" cy="0" rx="108" ry="30" fill="none" stroke="url(#gGold)" stroke-width="18"/>
    <ellipse cx="0" cy="0" rx="108" ry="30" fill="none" stroke="${INK}" stroke-width="5.2"/>
    <ellipse cx="0" cy="0" rx="92" ry="20" fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="4"/>
    ${star4(0, -32, 18)}
  </g>`,

  // Row 2: Knight
  () => `<g transform="translate(192,216)">
    ${wingPair(0, -24, 1.25, 'url(#gWing)', 4.6)}
    <path d="M-104,16 C-88,-16 88,-16 104,16 L84,26 C40,0 -40,0 -84,26 Z" fill="url(#gSilver)" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
    <path d="M-24,-10 L0,-56 L24,-10 L0,16 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
    <polygon points="0,-32 10,-10 0,8 -10,-10" fill="url(#gIce)" stroke="${INK}" stroke-width="3.6"/>
  </g>`,
  () => `<g transform="translate(192,226)">
    <!-- Sweeping Ivory Feather Plume -->
    <path d="M-10,-32 C-42,-120 48,-168 124,-118 C82,-112 58,-72 20,-24 Z" fill="url(#gWing)" stroke="${INK}" stroke-width="5.2" stroke-linejoin="round"/>
    <path d="M-92,16 L-76,-44 L-34,-12 L0,-66 L34,-12 L76,-44 L92,16 C40,28 -40,28 -92,16 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    <circle cx="0" cy="-16" r="14" fill="url(#gIce)" stroke="${INK}" stroke-width="4"/>
  </g>`,
  () => `<g transform="translate(192,218)">
    <path d="M-96,16 L-84,-52 L-38,-14 L0,-82 L38,-14 L84,-52 L96,16 C40,30 -40,30 -96,16 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    <polygon points="0,-54 20,-14 0,16 -20,-14" fill="url(#gCrimson)" stroke="${INK}" stroke-width="4.6"/>
    <circle cx="-54" cy="-6" r="10" fill="url(#gCrimson)" stroke="${INK}" stroke-width="3.6"/>
    <circle cx="54" cy="-6" r="10" fill="url(#gCrimson)" stroke="${INK}" stroke-width="3.6"/>
    ${star4(0, -96, 18, '#FFE394', INK, 3.2)}
  </g>`,
  () => `<g transform="translate(192,210)">
    <ellipse cx="0" cy="-58" rx="92" ry="22" fill="none" stroke="url(#gGold)" stroke-width="12"/>
    <ellipse cx="0" cy="-58" rx="92" ry="22" fill="none" stroke="${INK}" stroke-width="3.8"/>
    <path d="M-84,22 L-72,-44 L-34,-10 L0,-76 L34,-10 L72,-44 L84,22 C36,34 -36,34 -84,22 Z" fill="url(#gPearl)" stroke="${INK}" stroke-width="5.6" stroke-linejoin="round"/>
    ${star4(0, -14, 24, 'url(#gGoldSoft)', INK, 3.8)}
    <circle cx="-48" cy="0" r="9" fill="url(#gIce)" stroke="${INK}" stroke-width="3.4"/>
    <circle cx="48" cy="0" r="9" fill="url(#gIce)" stroke="${INK}" stroke-width="3.4"/>
  </g>`,

  // Row 3: Mage (ornaments decorating her witch hat!)
  () => `<g transform="translate(192,196)">
    <path d="M-28,-82 C-92,-68 -102,42 -26,64 C-68,26 -66,-44 -28,-82 Z" fill="url(#gGoldSoft)" stroke="${INK}" stroke-width="4.6" stroke-linejoin="round"/>
    <path d="M-40,-66 Q24,-34 86,-16" fill="none" stroke="url(#gGold)" stroke-width="5.2" stroke-linecap="round"/>
    <circle cx="-18" cy="-48" r="9" fill="url(#gIce)" stroke="${INK}" stroke-width="3.2"/>
    <line x1="22" y1="-34" x2="22" y2="50" stroke="url(#gGold)" stroke-width="4"/>
    ${star4(22, 60, 26, 'url(#gIce)', INK, 4)}
    <line x1="68" y1="-20" x2="68" y2="28" stroke="url(#gGold)" stroke-width="3.6"/>
    ${star4(68, 36, 17, '#FFF5C8', INK, 3.4)}
  </g>`,
  () => `<g transform="translate(192,202)">
    <path d="M-110,16 C-80,-34 80,-34 110,16" fill="none" stroke="#6BB588" stroke-width="16" stroke-linecap="round"/>
    <path d="M-110,16 C-80,-34 80,-34 110,16" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/>
    ${blossom(-76, -4, 28)} ${blossom(-26, -24, 30)} ${blossom(28, -24, 26)} ${blossom(78, -2, 26)}
    ${star4(0, -48, 12)}
  </g>`,
  () => `<g transform="translate(192,210)">
    <path d="M-96,12 C-64,-34 64,-34 96,12 C62,24 -62,24 -96,12 Z" fill="url(#gGold)" stroke="${INK}" stroke-width="5"/>
    <polygon points="-58,-4 -40,-58 -22,-4" fill="url(#gLavender)" stroke="${INK}" stroke-width="4.4"/>
    <polygon points="-24,0 0,-86 24,0" fill="url(#gLavender)" stroke="${INK}" stroke-width="5"/>
    <polygon points="22,-4 40,-58 58,-4" fill="url(#gLavender)" stroke="${INK}" stroke-width="4.4"/>
    <circle cx="0" cy="-22" r="10" fill="#FFFFFF" opacity="0.8"/>
  </g>`,
  () => `<g transform="translate(192,192)">
    <circle cx="0" cy="0" r="88" fill="url(#gGlowGold)"/>
    <ellipse cx="0" cy="0" rx="116" ry="38" transform="rotate(-18)" fill="none" stroke="url(#gGold)" stroke-width="12"/>
    <ellipse cx="0" cy="0" rx="116" ry="38" transform="rotate(18)" fill="none" stroke="url(#gGoldSoft)" stroke-width="10"/>
    <circle cx="0" cy="0" r="28" fill="url(#gIce)" stroke="${INK}" stroke-width="4.8"/>
    ${star4(-98, -26, 16)} ${star4(102, 28, 18)} ${star4(0, -68, 14)}
  </g>`,

  // Row 4: Gunner (decorations sitting cleanly on his beret!)
  () => `<g transform="translate(192,196)">
    <!-- Leather strap -->
    <rect x="-126" y="-14" width="252" height="28" rx="12" fill="url(#gWood)" stroke="${INK}" stroke-width="5.2"/>
    <!-- Left lens -->
    <circle cx="-54" cy="0" r="46" fill="url(#gBrass)" stroke="${INK}" stroke-width="5.6"/>
    <circle cx="-54" cy="0" r="32" fill="url(#gIce)" stroke="${INK}" stroke-width="4.4"/>
    <path d="M-74,-12 C-68,-26 -46,-28 -36,-18" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.85"/>
    <!-- Right lens -->
    <circle cx="54" cy="0" r="46" fill="url(#gBrass)" stroke="${INK}" stroke-width="5.6"/>
    <circle cx="54" cy="0" r="32" fill="url(#gIce)" stroke="${INK}" stroke-width="4.4"/>
    <path d="M34,-12 C40,-26 62,-28 72,-18" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.85"/>
    <!-- Nose bridge -->
    <rect x="-14" y="-8" width="28" height="16" rx="6" fill="url(#gBrass)" stroke="${INK}" stroke-width="4.2"/>
  </g>`,
  () => `<g transform="translate(192,216)">
    <!-- Gracefully arched twin feathers -->
    <path d="M-8,18 C-62,-28 -118,-76 -122,-136 C-78,-122 -34,-66 -2,12 Z" fill="url(#gCrimson)" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
    <path d="M-10,8 Q-68,-64 -114,-128" fill="none" stroke="#FFE3EA" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
    <path d="M8,18 C62,-28 118,-76 122,-136 C78,-122 34,-66 2,12 Z" fill="url(#gWingGold)" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
    <path d="M10,8 Q68,-64 114,-128" fill="none" stroke="#B58932" stroke-width="2.6" stroke-linecap="round" opacity="0.7"/>
    <polygon points="0,-24 30,12 0,48 -30,12" fill="url(#gGold)" stroke="${INK}" stroke-width="4.4"/>
    <circle cx="0" cy="12" r="12" fill="url(#gCrimson)" stroke="${INK}" stroke-width="3.6"/>
    <circle cx="-4" cy="8" r="3.4" fill="#FFFFFF" opacity="0.8"/>
  </g>`,
  () => `<g transform="translate(192,202)">
    <!-- Scallop coral seashell emblem -->
    <path d="M-76,12 C-76,-66 76,-66 76,12 L42,52 L-42,52 Z" fill="url(#gAqua)" stroke="${INK}" stroke-width="5.4" stroke-linejoin="round"/>
    <path d="M0,-44 L0,48 M-36,-30 L-18,48 M36,-30 L18,48" stroke="#FFFFFF" stroke-width="4.5" stroke-opacity="0.7" stroke-linecap="round"/>
    <circle cx="0" cy="16" r="18" fill="url(#gPearl)" stroke="${INK}" stroke-width="4.4"/>
    ${star4(-78, -28, 16, '#FFE88F', INK, 3.2)} ${star4(82, -24, 14, '#FFE88F', INK, 3)}
  </g>`,
  () => `<g transform="translate(192,196)">
    <circle cx="0" cy="0" r="82" fill="url(#gGlowIce)"/>
    ${wingPair(0, 6, 1.32, 'url(#gWing)', 4.6)}
    <ellipse cx="0" cy="0" rx="98" ry="26" fill="none" stroke="url(#gSilver)" stroke-width="16"/>
    <ellipse cx="0" cy="0" rx="98" ry="26" fill="none" stroke="${INK}" stroke-width="4.8"/>
    <polygon points="0,-42 18,-10 0,20 -18,-10" fill="url(#gIce)" stroke="${INK}" stroke-width="4.4"/>
  </g>`,
];

const WEAPONS = [
  maidBroom('classic'), maidBroom('sakura'), maidBroom('coral'), maidBroom('seraph'),
  butlerRapier('classic'), butlerRapier('rose'), butlerRapier('starlight'), butlerRapier('seraph'),
  knightGreatsword('classic'), knightGreatsword('emerald'), knightGreatsword('dawn'), knightGreatsword('seraph'),
  mageStaff('classic'), mageStaff('sakura'), mageStaff('forest'), mageStaff('seraph'),
  gunnerRevolver('classic'), gunnerRevolver('brass'), gunnerRevolver('crimson'), gunnerRevolver('seraph'),
];

function buildSheetHtml(items) {
  const cells = items.map((fn) => {
    const content = typeof fn === 'function' ? fn() : fn;
    return `<div class="cell"><svg viewBox="0 0 384 384" width="384" height="384" xmlns="http://www.w3.org/2000/svg">${SHARED_DEFS}${content}</svg></div>`;
  }).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 1536px; height: 1920px; background: transparent; overflow: hidden; }
    .grid { display: grid; grid-template-columns: repeat(4, 384px); grid-template-rows: repeat(5, 384px); width: 1536px; height: 1920px; background: transparent; }
    .cell { width: 384px; height: 384px; display: flex; align-items: center; justify-content: center; background: transparent; }
  </style></head><body><div class="grid">${cells}</div></body></html>`;
}

function renderSheet(htmlName, pngName, items) {
  const htmlPath = path.join(SCRATCH, htmlName);
  const pngPath = path.join(SCRATCH, pngName);
  fs.writeFileSync(htmlPath, buildSheetHtml(items), 'utf8');
  execFileSync('/usr/bin/google-chrome', [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    '--window-size=1536,1920',
    `--screenshot=${pngPath}`,
    `file://${htmlPath}`,
  ], { stdio: 'inherit' });
  const kb = (fs.statSync(pngPath).size / 1024).toFixed(1);
  console.log(`[CHROME] Rendered ${pngPath} (${kb} KB)`);
}

renderSheet('sheet_weapons.html', 'sheet_weapons_raw.png', WEAPONS);
renderSheet('sheet_headgears.html', 'sheet_headgears_raw.png', HEADGEARS);
