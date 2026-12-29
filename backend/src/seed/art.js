/**
 * Simple SVG illustrations used as placeholder photos for the sample data,
 * so a fresh install looks complete before real product photos are uploaded.
 */

const frame = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<rect width="400" height="400" fill="${bg}"/>
<circle cx="330" cy="70" r="90" fill="#fff" opacity=".35"/><circle cx="50" cy="350" r="110" fill="#fff" opacity=".28"/>
<ellipse cx="200" cy="330" rx="140" ry="14" fill="#000" opacity=".08"/>
${inner}</svg>`;

const cherries = (color = '#D6336C') =>
  [135, 200, 265].map((x) => `<circle cx="${x}" cy="166" r="13" fill="${color}"/><circle cx="${x - 4}" cy="162" r="4" fill="#fff" opacity=".6"/><path d="M${x} 154 q6 -14 16 -16" stroke="#5a7d3a" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('');

function cake({ bg = '#FCE4EC', sponge = '#6B3A2A', frosting = '#F8BBD0', filling = '#FFF3E0', topping = '#D6336C' } = {}) {
  return frame(
    bg,
    `<ellipse cx="200" cy="316" rx="135" ry="16" fill="#fff"/>
<rect x="92" y="190" width="216" height="122" rx="16" fill="${sponge}"/>
<rect x="92" y="246" width="216" height="12" fill="${filling}"/>
<path d="M92 208 Q92 176 122 176 H278 Q308 176 308 208 V226 Q293 248 278 226 Q263 206 248 226 Q233 252 218 226 Q203 206 188 226 Q173 252 158 226 Q143 206 128 226 Q113 248 92 226 Z" fill="${frosting}"/>
${cherries(topping)}`
  );
}

function cupcake({ bg = '#E3F2FD', wrapper = '#C98A4B', frosting = '#FFFFFF', topping = '#D6336C' } = {}) {
  return frame(
    bg,
    `<path d="M135 236 H265 L248 322 H152 Z" fill="${wrapper}"/>
${[155, 177, 200, 223, 245].map((x) => `<path d="M${x} 240 L${200 + (x - 200) * 0.82} 320" stroke="#000" opacity=".12" stroke-width="4"/>`).join('')}
<ellipse cx="200" cy="232" rx="78" ry="26" fill="${frosting}"/><ellipse cx="200" cy="204" rx="60" ry="24" fill="${frosting}"/><ellipse cx="200" cy="178" rx="40" ry="20" fill="${frosting}"/>
<ellipse cx="200" cy="232" rx="78" ry="26" fill="#000" opacity=".04"/>
<circle cx="200" cy="152" r="15" fill="${topping}"/><circle cx="195" cy="147" r="4" fill="#fff" opacity=".6"/>`
  );
}

const CHIPS = [[-38, -30], [22, -42], [48, 8], [-10, 6], [-48, 30], [14, 48], [40, -18], [-20, -52]];

function cookie({ bg = '#FFF3E0', dough = '#D9A066', chip = '#5D3A1A' } = {}) {
  const one = (cx, cy, r) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${dough}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#000" opacity=".1" stroke-width="5"/>${CHIPS.map(([dx, dy]) => `<circle cx="${cx + dx * (r / 80)}" cy="${cy + dy * (r / 80)}" r="${r / 9}" fill="${chip}"/>`).join('')}`;
  return frame(bg, `${one(150, 190, 78)}${one(255, 245, 72)}`);
}

function bread({ bg = '#F1F8E9', crust = '#C98A4B', light = '#F3D7A6' } = {}) {
  return frame(
    bg,
    `<path d="M88 252 Q88 168 200 168 Q312 168 312 252 V300 Q312 316 296 316 H104 Q88 316 88 300 Z" fill="${crust}"/>
<path d="M104 250 Q104 188 200 188 Q296 188 296 250" fill="none" stroke="${light}" stroke-width="10" opacity=".55" stroke-linecap="round"/>
${[140, 185, 230].map((x) => `<path d="M${x} 205 q22 22 30 52" stroke="${light}" stroke-width="9" fill="none" stroke-linecap="round"/>`).join('')}`
  );
}

const BITS = [[130, 214], [158, 196], [190, 186], [222, 192], [252, 204], [276, 218], [145, 226], [175, 212], [208, 206], [238, 216], [262, 228], [160, 232], [195, 226], [228, 232], [120, 228], [286, 230], [205, 170], [176, 180], [236, 178]];

function namkeen({ bg = '#FFF8E1', bowl = '#D6336C', a = '#F4B400', b = '#E07B00', c = '#7CB342' } = {}) {
  const colors = [a, b, a, c, a, b];
  return frame(
    bg,
    `${BITS.map(([x, y], i) => (i % 3 === 0 ? `<rect x="${x - 12}" y="${y - 5}" width="26" height="9" rx="4" fill="${colors[i % 6]}" transform="rotate(${(i * 37) % 90 - 45} ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${7 + (i % 3)}" fill="${colors[i % 6]}"/>`)).join('')}
<path d="M88 232 H312 Q302 322 200 322 Q98 322 88 232 Z" fill="${bowl}"/>
<path d="M88 232 H312" stroke="#fff" stroke-width="6" opacity=".5"/>`
  );
}

function candles({ bg = '#F3E5F5', colors = ['#D6336C', '#E9A23B', '#4FC3F7', '#81C784'] } = {}) {
  return frame(
    bg,
    colors
      .map((col, i) => {
        const x = 118 + i * 55;
        return `<rect x="${x}" y="170" width="22" height="140" rx="6" fill="${col}"/><path d="M${x} 200 l22 -14 M${x} 240 l22 -14 M${x} 280 l22 -14" stroke="#fff" stroke-width="5" opacity=".6"/><path d="M${x + 11} 168 v-12" stroke="#555" stroke-width="3"/><path d="M${x + 11} 128 q12 16 0 28 q-12 -12 0 -28" fill="#FFB300"/>`;
      })
      .join('')
  );
}

module.exports = { cake, cupcake, cookie, bread, namkeen, candles };
