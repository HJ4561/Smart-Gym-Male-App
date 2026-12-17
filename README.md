# Smart Gym — male gym Android app

The male gym's mobile app (Expo / React Native, Android). One sign-in opens the right portal for
each account, with the same dark red theme, the same backend and the same features as the web portal:

| Account | Portal | Tabs |
| --- | --- | --- |
| Member | `/member` | Home · Classes · Courses · Shop · More (Machine Guide, Player, Trainers, My Sessions, Attendance, Nutrition, Nutritionists, Profile & entry pass, Payments, Notifications) |
| Admin / manager | `/admin` | Dashboard · Members · Approvals · Finance · More (every admin page: trainers & courses, nutrition, staff, shop, orders, trainer hours, registrations, member lookup, walk-in, machines & QR, facilities, classes, ZATCA, reports, insights, reviews, staff activity, site content, lists, plans, inbox, missing Arabic, settings, security) |
| Trainer | `/coach` | Dashboard · Sessions · Students · Courses · More (hours, classes, machine videos, reviews, earnings, profile) |
| Receptionist | `/desk` | Today · Entrance (camera pass scanner) · Walk-in · Members · More — only the modules an admin ticked |
| Shop manager | `/shop` | Today · Orders · Products · More (categories, promo codes) |
| Nutritionist | `/nutrition` | Today · Clients · Notifications · Profile |

English and Arabic (right-to-left) — switch in the More menu or on the sign-in screen; the app restarts in the
other language. Every request says it is the male gym (`X-Gym-Side: male`).

Phone features: camera QR scanning (machines, member passes), camera / gallery photo uploads, card
payments on Moyasar's own form in a secure web view (3-D Secure handled, then verified by the backend),
CSV / XML / PDF downloads through the share sheet, printable QR labels and receipts, sign-in kept in the
phone's encrypted storage, 2-step verification.

## Run it on a phone (development)

```bash
npm install
npx expo start            # scan the QR with the Expo Go app (Android)
```

## Build the Android app

Builds run in the cloud with EAS (free account at expo.dev):

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview      # installable .apk
npx eas-cli@latest build -p android --profile production   # .aab for Google Play
```

Or locally with Android Studio + JDK 17: `npx expo run:android --variant release`.

## Settings

`app.json → expo.extra`: `apiUrl` (backend), `publicSite` (website, for "Get a membership"),
`portalSite` (used for payment callbacks and machine QR links). Each can be overridden with
`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SITE_URL`, `EXPO_PUBLIC_PORTAL_URL`.
Locker credit stays "coming soon" unless `EXPO_PUBLIC_LOCKER_CREDIT=on`.

## Checks

```bash
npx eslint src                                  # lint
npx expo export --platform android              # make sure it bundles
npx expo start --web                            # quick look in a browser (payments open on the phone only)
```

## Updates without reinstalling (EAS Update)

Screen, text and logic changes (anything in `src/`) reach installed apps without a new APK:

```bash
npx eas-cli@latest update --channel preview --message "What changed"      # phones with the preview APK
npx eas-cli@latest update --channel production --message "What changed"   # Play Store build
```

Phones download it the next time the app opens (or comes back to the front) and show
"A new version of the app is ready — Restart"; otherwise it's used on the next launch.

A **new build** is still needed after native changes: a new package in `package.json` that has native
code, permissions, plugins or other settings in `app.json`/`app.config.js`, icons or splash. The
runtime version is a fingerprint of the native side, so an update is never delivered to a build it
doesn't fit — if `eas update` reports a new runtime, make a new build first.
