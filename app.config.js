// app.json plus the Firebase file Android push needs (google-services.json from the Firebase console),
// added only once it's in the project, so builds keep working without it.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname; // eslint-disable-line no-undef

module.exports = ({ config }) => {
  if (fs.existsSync(path.join(ROOT, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
