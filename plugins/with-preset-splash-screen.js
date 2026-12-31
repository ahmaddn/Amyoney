const {
  withAndroidManifest,
  withAndroidStyles,
  withAndroidColors,
  withAndroidColorsNight,
  withDangerousMod,
  AndroidConfig,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Menyelaraskan Android System Splash Screen (Android 12+) dengan preset warna
 * yang dipilih pengguna. Plugin @bsky.app/expo-dynamic-app-icon membuat satu
 * activity-alias per ikon. Launcher meluncurkan alias yang aktif, jadi tema
 * splash per alias membuat latar dan logo sistem mengikuti ikon terakhir.
 *
 * Penting: pada Android 12+, splash sistem memakai tema activity TARGET
 * (bukan tema activity-alias). Karena itu setiap preset punya subclass
 * MainActivity sendiri (kecuali forest yang memakai MainActivity), dan setiap
 * alias menunjuk ke subclass dengan tema presetnya.
 *
 * Warna harus sama dengan `PalettePresets` di src/constants/theme.ts.
 */
const PRESETS = {
  forest: {
    style: null, // memakai Theme.App.SplashScreen yang sudah dibuat expo-splash-screen
    activityClass: null, // memakai MainActivity
    light: '#D8F3E5',
    dark: '#09231B',
  },
  sapphire: {
    style: 'Theme.App.SplashScreen.Sapphire',
    activityClass: 'MainActivitySapphire',
    light: '#E0F2FE',
    dark: '#0F1E36',
  },
  obsidian: {
    style: 'Theme.App.SplashScreen.Obsidian',
    activityClass: 'MainActivityObsidian',
    light: '#E2E8F0',
    dark: '#171D25',
  },
  terracotta: {
    style: 'Theme.App.SplashScreen.Terracotta',
    activityClass: 'MainActivityTerracotta',
    light: '#FFEDD5',
    dark: '#2D140C',
  },
};

const LOGO_NAME = (preset) => `splashscreen_logo_${preset}`;
const COLOR_NAME = (preset) => `splashscreen_background_${preset}`;
const LAUNCHER_THEME_FOREST = '@style/Theme.App.SplashScreen';
const IMAGE_WIDTH = 88; // samakan dengan imageWidth expo-splash-screen di app.json
const DENSITIES = [
  { folder: 'drawable-mdpi', multiplier: 1 },
  { folder: 'drawable-hdpi', multiplier: 1.5 },
  { folder: 'drawable-xhdpi', multiplier: 2 },
  { folder: 'drawable-xxhdpi', multiplier: 3 },
  { folder: 'drawable-xxxhdpi', multiplier: 4 },
];
// Atribut MainActivity yang wajib ikut di subclass agar perilaku React Native sama.
const INHERITED_ACTIVITY_ATTRS = [
  'android:configChanges',
  'android:launchMode',
  'android:windowSoftInputMode',
  'android:screenOrientation',
  'android:resizeableActivity',
  'android:uiOptions',
];

function addColor(colors, name, value) {
  return AndroidConfig.Colors.assignColorValue(colors, { name, value });
}

const withPresetSplashColors = (config) =>
  withAndroidColors(config, (config) => {
    for (const [preset, { light }] of Object.entries(PRESETS)) {
      const name = preset === 'forest' ? 'splashscreen_background' : COLOR_NAME(preset);
      config.modResults = addColor(config.modResults, name, light);
    }
    return config;
  });

const withPresetSplashColorsNight = (config) =>
  withAndroidColorsNight(config, (config) => {
    for (const [preset, { dark }] of Object.entries(PRESETS)) {
      const name = preset === 'forest' ? 'splashscreen_background' : COLOR_NAME(preset);
      config.modResults = addColor(config.modResults, name, dark);
    }
    return config;
  });

const withPresetSplashStyles = (config) =>
  withAndroidStyles(config, (config) => {
    let styles = config.modResults.resources.style ?? [];
    for (const [preset, { style }] of Object.entries(PRESETS)) {
      if (!style) continue;
      // Buang versi lama agar prebuild ulang tidak membuat entri ganda.
      styles = styles.filter((s) => s.$?.name !== style);
      styles.push({
        $: { name: style, parent: 'Theme.SplashScreen' },
        item: [
          {
            $: { name: 'windowSplashScreenBackground' },
            _: `@color/${COLOR_NAME(preset)}`,
          },
          {
            $: { name: 'windowSplashScreenAnimatedIcon' },
            _: `@drawable/${LOGO_NAME(preset)}`,
          },
          {
            $: { name: 'postSplashScreenTheme' },
            _: '@style/AppTheme',
          },
          {
            $: { name: 'android:windowSplashScreenBehavior' },
            _: 'icon_preferred',
          },
        ],
      });
    }
    config.modResults.resources.style = styles;
    return config;
  });

const withPresetSplashManifest = (config) =>
  withAndroidManifest(config, (config) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(config.modResults);
    const aliases = application['activity-alias'] ?? [];
    if (aliases.length === 0) {
      throw new Error(
        '[with-preset-splash-screen] activity-alias ikon dinamis belum ada. ' +
          'Pastikan plugin "@bsky.app/expo-dynamic-app-icon" aktif di app.json.'
      );
    }

    // 1. Daftarkan satu subclass activity per preset dengan tema splash masing-masing.
    const presetActivityNames = new Set(
      Object.values(PRESETS)
        .map((p) => p.activityClass)
        .filter(Boolean)
        .map((name) => `.${name}`)
    );
    const activities = (application.activity ?? []).filter(
      (activity) => !presetActivityNames.has(activity.$['android:name'])
    );
    for (const [preset, { style, activityClass }] of Object.entries(PRESETS)) {
      if (!style || !activityClass) continue;
      const attrs = {
        'android:name': `.${activityClass}`,
        'android:exported': 'false',
        'android:theme': `@style/${style}`,
      };
      for (const key of INHERITED_ACTIVITY_ATTRS) {
        if (mainActivity.$[key]) attrs[key] = mainActivity.$[key];
      }
      activities.push({ $: attrs });
    }
    application.activity = activities;

    // 2. Arahkan tiap alias ke subclass bertema presetnya; alias default tetap MainActivity.
    for (const alias of aliases) {
      const meta = alias['meta-data'] ?? [];
      const iconName = meta.find(
        (m) => m.$['android:name'] === 'expo.modules.dynamicappicon.ICON_NAME'
      )?.$['android:value'];
      const isDefault = meta.some(
        (m) => m.$['android:name'] === 'expo.modules.dynamicappicon.DEFAULT_ICON'
      );
      if (isDefault) {
        alias.$['android:targetActivity'] = mainActivity.$['android:name'];
        alias.$['android:theme'] = LAUNCHER_THEME_FOREST;
        continue;
      }
      const preset = iconName ? PRESETS[iconName.toLowerCase()] : undefined;
      if (!preset) continue;
      if (preset.activityClass) {
        alias.$['android:targetActivity'] = `.${preset.activityClass}`;
      }
      if (preset.style) {
        alias.$['android:theme'] = `@style/${preset.style}`;
      }
    }
    return config;
  });

const withPresetSplashActivities = (config) =>
  withDangerousMod(config, [
    'android',
    async (config) => {
      const packageName = config.android?.package;
      if (!packageName) {
        throw new Error('[with-preset-splash-screen] android.package wajib diisi.');
      }
      const mainSrcDir = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...packageName.split('.')
      );
      const mainActivityPath = path.join(mainSrcDir, 'MainActivity.kt');
      if (!fs.existsSync(mainActivityPath)) {
        throw new Error(`[with-preset-splash-screen] MainActivity.kt tidak ditemukan di ${mainActivityPath}`);
      }

      // Subclass membutuhkan MainActivity yang bisa diwarisi (open di Kotlin).
      let mainActivitySource = await fs.promises.readFile(mainActivityPath, 'utf8');
      if (/\bclass\s+MainActivity\b/.test(mainActivitySource)) {
        mainActivitySource = mainActivitySource.replace(
          /\bclass\s+MainActivity\b/,
          'open class MainActivity'
        );
        await fs.promises.writeFile(mainActivityPath, mainActivitySource);
      }

      for (const [preset, { activityClass }] of Object.entries(PRESETS)) {
        if (!activityClass) continue;
        const content = `package ${packageName}

// Dibuat oleh plugins/with-preset-splash-screen.js. Jangan edit manual.
// Subclass kosong agar splash sistem Android 12+ memakai tema preset "${preset}".
class ${activityClass} : MainActivity()
`;
        const dest = path.join(mainSrcDir, `${activityClass}.kt`);
        await fs.promises.writeFile(dest, content);
      }
      return config;
    },
  ]);

const withPresetSplashLogos = (config) =>
  withDangerousMod(config, [
    'android',
    async (config) => {
      const { generateImageAsync, generateImageBackgroundAsync, compositeImagesAsync } = require(
        '@expo/image-utils'
      );
      const resDir = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res'
      );

      for (const [preset, { style }] of Object.entries(PRESETS)) {
        if (!style) continue;
        const src = path.resolve(
          config.modRequest.projectRoot,
          `./assets/images/icon-${preset}.png`
        );
        for (const { folder, multiplier } of DENSITIES) {
          const size = IMAGE_WIDTH * multiplier;
          const canvasSize = 288 * multiplier;
          const background = await generateImageBackgroundAsync({
            width: canvasSize,
            height: canvasSize,
            backgroundColor: 'transparent',
            resizeMode: 'cover',
          });
          const { source: foreground } = await generateImageAsync(
            { projectRoot: config.modRequest.projectRoot, cacheType: `splash-android-${preset}` },
            {
              src,
              resizeMode: 'contain',
              width: size,
              height: size,
            }
          );
          const composed = await compositeImagesAsync({
            background,
            foreground,
            x: (canvasSize - size) / 2,
            y: (canvasSize - size) / 2,
          });
          const dest = path.join(resDir, folder, `${LOGO_NAME(preset)}.png`);
          await fs.promises.mkdir(path.dirname(dest), { recursive: true });
          await fs.promises.writeFile(dest, composed);
        }
      }
      return config;
    },
  ]);

module.exports = function withPresetSplashScreen(config) {
  config = withPresetSplashManifest(config);
  config = withPresetSplashStyles(config);
  config = withPresetSplashColors(config);
  config = withPresetSplashColorsNight(config);
  config = withPresetSplashActivities(config);
  config = withPresetSplashLogos(config);
  return config;
};
