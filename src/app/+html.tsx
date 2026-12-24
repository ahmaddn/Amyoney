import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import { type PropsWithChildren } from 'react';

import { PalettePresets } from '@/constants/theme';

const THEME_KEY = 'amyoney_theme_mode';
const PRESET_KEY = 'amyoney_color_preset';

const presetBackgrounds = Object.fromEntries(
  Object.entries(PalettePresets).map(([key, preset]) => [
    key,
    { light: preset.lightHeroBg, dark: preset.darkHeroBg },
  ]),
);

/**
 * Dijalankan di browser sebelum frame pertama dilukis. Tanpa ini, halaman web
 * sempat tampil putih (lalu hijau bawaan) sebelum JavaScript membaca tema pilihan
 * pengguna dari localStorage.
 */
const bootThemeScript = `(function () {
  try {
    var backgrounds = ${JSON.stringify(presetBackgrounds)};
    var preset = localStorage.getItem('${PRESET_KEY}') || 'forest';
    var mode = localStorage.getItem('${THEME_KEY}') || 'system';
    var palette = backgrounds[preset] || backgrounds.forest;
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var background = mode === 'dark' || (mode === 'system' && prefersDark) ? palette.dark : palette.light;

    var style = document.createElement('style');
    style.id = 'amyoney-boot-theme';
    style.textContent =
      'html, body, #root { background-color: ' + background + ' !important; }' +
      '#amyoney-boot-splash { background-color: ' + background + ' !important; }';
    document.head.appendChild(style);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = background;

    document.documentElement.style.colorScheme = mode === 'system' ? 'light dark' : mode;
  } catch (error) {}
})();`;

const bootSplashCss = `#amyoney-boot-splash {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000000;
  background-color: ${PalettePresets.forest.lightHeroBg};
}
@media (prefers-color-scheme: dark) {
  #amyoney-boot-splash { background-color: ${PalettePresets.forest.darkHeroBg}; }
}`;

const fallbackBackgroundCss = [
  `html, body, #root { background-color: ${PalettePresets.forest.lightHeroBg}; }`,
  `@media (prefers-color-scheme: dark) { html, body, #root { background-color: ${PalettePresets.forest.darkHeroBg}; } }`,
  bootSplashCss,
].join('\n');

export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: fallbackBackgroundCss }} />
        <script dangerouslySetInnerHTML={{ __html: bootThemeScript }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {/* Menutupi HTML pratinjau (yang selalu memakai tema bawaan) sampai JavaScript
            memasang splash bertema, supaya tidak ada kedipan warna tema yang salah. */}
        <div id="amyoney-boot-splash" aria-hidden="true" />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: '#amyoney-boot-splash { display: none; }' }} />
        </noscript>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
