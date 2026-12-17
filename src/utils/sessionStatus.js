import { tl } from '../i18n';
/** 1-on-1 session status → [label, badge tone]. */
export const SESSION = { scheduled: [tl('Scheduled'), 'info'], completed: [tl('Completed'), 'good'], no_show: [tl('No-show'), 'warn'], cancelled: [tl('Cancelled'), 'bad'] };
