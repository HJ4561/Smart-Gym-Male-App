import { tl } from '../i18n';
export const LEVELS = [['beginner', tl('Beginner')], ['intermediate', tl('Intermediate')], ['advanced', tl('Advanced')], ['all_levels', tl('All levels')]];
export const LEVEL_LABEL = Object.fromEntries(LEVELS);
export const COURSE_CATEGORIES = ['Training', 'Strength', 'Hypertrophy', 'Fat Loss', 'Endurance', 'Mobility', 'Combat', 'Recovery', 'Nutrition', 'Biometrics'];
const CATEGORY_LABELS = { Biometrics: 'Body Composition / Biometrics' };
export const categoryLabel = (c) => tl(CATEGORY_LABELS[c] || c || '');
