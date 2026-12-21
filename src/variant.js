// Which gym this build is for. One codebase makes two apps: the male gym (default) and the female gym
// (APP_VARIANT=female at build time → app.config.js puts it in extra.variant). Everything that differs —
// colours, fonts, website addresses, the X-Gym-Side header, names — reads it from here.
import Constants from 'expo-constants';

export const VARIANT = Constants.expoConfig?.extra?.variant === 'female' ? 'female' : 'male';
export const FEMALE = VARIANT === 'female';

/** The gym's name and tagline as each website writes them. */
export const BRAND = FEMALE ? 'SMARTGYM' : 'Smart Gym';
export const TAGLINE = FEMALE ? 'Strong. Private. Yours.' : 'Performance Core';
