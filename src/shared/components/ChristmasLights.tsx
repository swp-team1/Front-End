import type { CSSProperties } from 'react';
import { useThemeStore } from '@/shared/theme/themeStore';

const WIDTH = 288;
const COLORS = ['#f3bf5f', '#d42b2b', '#f3bf5f', '#f7ead2'];
const BULBS = [18, 54, 90, 126, 162, 198, 234, 270];

/** Dây võng xuống theo hình sin, hai nhịp trong một ô lặp. */
const wireY = (x: number) => 6 + 22 * Math.sin((Math.PI * (x % 144)) / 144);

const svgUrl = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="52">${body}</svg>`,
  )}")`;

const wirePath = Array.from({ length: 49 }, (_, i) => `${i * 6} ${wireY(i * 6).toFixed(1)}`).join(
  'L',
);

const bulb = (x: number, i: number, opacity: number) =>
  `<ellipse cx="${x}" cy="${wireY(x) + 9}" rx="3.6" ry="5.5" fill="${COLORS[i % 4]}" opacity="${opacity}"/>`;

const STYLE = {
  '--lights-wire': svgUrl(
    `<path d="M${wirePath}" fill="none" stroke="#5a4a44" stroke-width="1.5"/>` +
      BULBS.map((x, i) => bulb(x, i, 0.55)).join(''),
  ),
  '--lights-bulb': svgUrl(
    BULBS.map(
      (x, i) =>
        `<circle cx="${x}" cy="${wireY(x) + 9}" r="13" fill="${COLORS[i % 4]}" opacity=".14"/>` +
        bulb(x, i, 1),
    ).join(''),
  ),
} as CSSProperties;

/** Dây đèn trang trí, chỉ hiện khi bật Giáng sinh. Khối cha cần position: relative. */
export function ChristmasLights() {
  const christmas = useThemeStore((s) => s.christmas);
  return christmas ? <div className="christmas-lights" style={STYLE} aria-hidden="true" /> : null;
}
