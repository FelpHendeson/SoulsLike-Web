// Gera os ícones do aplicativo a partir de um SVG.
import sharp from 'sharp';
const spokes = Array.from({ length: 8 }, (_, i) => `<path d="M256 214V110" transform="rotate(${i * 45} 256 256)"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#17131F"/><g fill="none" stroke="#7b5a8f" stroke-width="22"><circle cx="256" cy="256" r="146"/><circle cx="256" cy="256" r="42"/>${spokes}</g><path d="M402 256C420 330 340 420 250 402S100 300 130 220" fill="none" stroke="#F7E3A1" stroke-width="14" stroke-linecap="round"/><circle cx="256" cy="256" r="18" fill="#F7E3A1"/></svg>`;
for (const s of [192, 512]) await sharp(Buffer.from(svg)).resize(s).png().toFile(`public/icon-${s}.png`);
