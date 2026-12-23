// app.json is the male gym app. With APP_VARIANT=female (the female-* profiles in eas.json, or set
// before `npx expo start`) the same code becomes the female gym app: its own name, package, icon,
// colours, website and EAS project. src/variant.js reads extra.variant at run time.
//
// Android push needs Firebase's google-services.json: google-services.json (male) and
// google-services.female.json (female) are added only once they're in the project.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname; // eslint-disable-line no-undef

// The female app's EAS project (expo.dev: @hamnajm/smart-gym-female).
const FEMALE_PROJECT_ID = process.env.FEMALE_EAS_PROJECT_ID || 'd84c42b6-1df1-465c-89a6-1394df12571d';
const FEMALE_SITE = 'https://smart-gym-female.vercel.app';

function female(config) {
  const A = './assets/female';
  const host = new URL(FEMALE_SITE).host;
  const plugins = (config.plugins || []).map((p) => {
    const [name, opts] = Array.isArray(p) ? p : [p, undefined];
    if (name === 'expo-splash-screen') return [name, { ...opts, image: `${A}/splash-icon.png`, backgroundColor: '#f8f2e4' }];
    if (name === 'expo-notifications') return [name, { ...opts, icon: `${A}/android-icon-monochrome.png`, color: '#d4a72c' }];
    return p;
  });
  const out = {
    ...config,
    name: 'SMARTGYM Women',
    slug: 'smart-gym-female',
    scheme: 'smartgymfemale',
    icon: `${A}/icon.png`,
    userInterfaceStyle: 'light',
    backgroundColor: '#f8f2e4',
    description: 'SMARTGYM (women-only gym): member, admin, coach, front desk, shop and nutrition portals.',
    ios: { ...config.ios, bundleIdentifier: 'com.smartgym.female', associatedDomains: [`applinks:${host}`] },
    android: {
      ...config.android,
      package: 'com.smartgym.female',
      adaptiveIcon: {
        backgroundColor: '#232323',
        foregroundImage: `${A}/android-icon-foreground.png`,
        backgroundImage: `${A}/android-icon-background.png`,
        monochromeImage: `${A}/android-icon-monochrome.png`,
      },
      // the password-reset email opens the app (the female site serves /.well-known/assetlinks.json)
      intentFilters: [{
        action: 'VIEW',
        autoVerify: true,
        data: ['/reset-password', '/admin/reset-password', '/member/reset-password'].map((p) => ({ scheme: 'https', host, pathPrefix: p })),
        category: ['BROWSABLE', 'DEFAULT'],
      }],
    },
    web: { ...config.web, favicon: `${A}/favicon.png` },
    plugins,
    extra: {
      ...config.extra,
      variant: 'female',
      publicSite: FEMALE_SITE,
      portalSite: FEMALE_SITE,
      eas: FEMALE_PROJECT_ID ? { projectId: FEMALE_PROJECT_ID } : {},
    },
  };
  if (FEMALE_PROJECT_ID) out.updates = { ...config.updates, url: `https://u.expo.dev/${FEMALE_PROJECT_ID}` };
  else delete out.updates;
  return withFirebase(out, 'google-services.female.json');
}

function withFirebase(config, file) {
  if (fs.existsSync(path.join(ROOT, file))) {
    config.android = { ...config.android, googleServicesFile: `./${file}` };
  }
  return config;
}

module.exports = ({ config }) => {
  if (process.env.APP_VARIANT === 'female') return female(config);
  return withFirebase({ ...config, extra: { ...config.extra, variant: 'male' } }, 'google-services.json');
};
