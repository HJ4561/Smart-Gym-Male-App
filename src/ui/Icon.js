// src/ui/Icon.js — the portal uses Google "Material Symbols" names (fitness_center, storefront…).
// They map to Material Icons (fitness-center); a few newer symbols use their closest match.
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { C } from './theme';

const ALIAS = {
  nutrition: 'restaurant',
  exercise: 'fitness-center',
  sports_gymnastics: 'sports-gymnastics',
  shopping_bag: 'shopping-bag',
  id_card: 'badge',
  person_search: 'person-search',
  qr_code_scanner: 'qr-code-scanner',
  storefront: 'storefront',
  monitoring: 'insights',
  query_stats: 'query-stats',
  receipt_long: 'receipt-long',
  approval: 'approval',
  rule: 'rule',
  how_to_reg: 'how-to-reg',
  self_improvement: 'self-improvement',
  editor_choice: 'military-tech',
  stadia_controller: 'sports-esports',
  door_open: 'meeting-room',
  sensor_door: 'sensor-door',
  conversion_path: 'alt-route',
  bolt: 'bolt',
  local_fire_department: 'local-fire-department',
  social_leaderboard: 'leaderboard',
  family_restroom: 'family-restroom',
  move_item: 'drive-file-move',
  delete_forever: 'delete-forever',
  lock_reset: 'lock-reset',
  steps: 'directions-walk',
  scale: 'monitor-weight',
  body_system: 'accessibility-new',
  water_drop: 'water-drop',
  egg: 'egg',
  grocery: 'local-grocery-store',
  restaurant_menu: 'restaurant-menu',
  stethoscope: 'medical-services',
  ecg_heart: 'monitor-heart',
  timer: 'timer',
  manage_accounts: 'manage-accounts',
  admin_panel_settings: 'admin-panel-settings',
  translate: 'translate',
  language: 'language',
  web: 'web',
  article: 'article',
  inbox: 'inbox',
  forum: 'forum',
  rate_review: 'rate-review',
  star_rate: 'star-rate',
  history: 'history',
  calendar_month: 'calendar-month',
  event_available: 'event-available',
  event_busy: 'event-busy',
  schedule: 'schedule',
  play_circle: 'play-circle',
  video_library: 'video-library',
  school: 'school',
  groups: 'groups',
  group: 'group',
  sell: 'sell',
  inventory_2: 'inventory-2',
  category: 'category',
  local_offer: 'local-offer',
  point_of_sale: 'point-of-sale',
  account_balance_wallet: 'account-balance-wallet',
  payments: 'payments',
  credit_card: 'credit-card',
  apartment: 'apartment',
  pool: 'pool',
  spa: 'spa',
  hot_tub: 'hot-tub',
  sports_tennis: 'sports-tennis',
  sports_martial_arts: 'sports-martial-arts',
  lock: 'lock',
  key: 'vpn-key',
  alternate_email: 'alternate-email',
  verified_user: 'verified-user',
  phone_iphone: 'phone-iphone',
  logout: 'logout',
  login: 'login',
};

const MC_ALIAS = {
  dumbbell: 'dumbbell',
  locker: 'locker',
  whistle: 'whistle',
};

export default function Icon({ name, size = 20, color = C.onSurfaceVariant, style }) {
  const raw = String(name || 'circle');
  if (MC_ALIAS[raw]) return <MaterialCommunityIcons name={MC_ALIAS[raw]} size={size} color={color} style={style} />;
  let n = ALIAS[raw] || raw.replace(/_/g, '-');
  if (!MaterialIcons.glyphMap[n]) {
    if (MaterialCommunityIcons.glyphMap[n]) return <MaterialCommunityIcons name={n} size={size} color={color} style={style} />;
    n = 'circle';
  }
  return <MaterialIcons name={n} size={size} color={color} style={style} />;
}
