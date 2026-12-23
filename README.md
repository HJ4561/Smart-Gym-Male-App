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

## The female gym app (same code)

This project builds two apps. Without settings it is the **male** app (`com.smartgym.male`, red/dark).
With `APP_VARIANT=female` it is the **female** app: SMARTGYM Women (`com.smartgym.female`), the female
website's gold/cream look and Times-style font, the female site's links, and only female-side data
(every request says `X-Gym-Side: female`). `src/variant.js` and `app.config.js` hold the differences.

Preview locally (PowerShell): `$env:APP_VARIANT='female'; npx expo start`

**One-time setup** — its own Expo project:
1. PowerShell: `$env:APP_VARIANT='female'; npx eas-cli init` → create `@hamnajm/smart-gym-female`.
   Done: its project ID is in `FEMALE_PROJECT_ID` in `app.config.js`.
2. Build: `npx eas-cli build -p android --profile female-preview` (APK) or `female-production` (Play Store).
3. Updates: `$env:APP_VARIANT='female'; npx eas-cli update --channel preview --message "..."`
   (an update is per app: run it once without APP_VARIANT for the male app, once with it for the female).
4. Reset-password links open the app once the female website serves `/.well-known/assetlinks.json`
   with the female app's SHA-256 fingerprint (`npx eas-cli credentials -p android`, female profile).
5. Push: Firebase Android app `com.smartgym.female` → save its file as `google-services.female.json`.

## iPhone (iOS)

Both apps build for iPhone from the same code (`com.smartgym.male`, `com.smartgym.female`); no Mac is
needed — EAS builds in the cloud. You need an **Apple Developer Program** membership ($99/year).

Easiest way to get it on iPhones — **TestFlight**:
```powershell
npx.cmd eas-cli build -p ios --profile production          # male;   female: --profile female-production
npx.cmd eas-cli submit -p ios --latest                     # uploads to App Store Connect → TestFlight
```
EAS asks for your Apple ID once and creates the certificates, the push key and the App Store Connect
app itself. Testers install the free TestFlight app and accept the invite. (The `preview` profiles also
work on iPhone, but only on phones registered first with `npx.cmd eas-cli device:create`.)

Password-reset links open the iPhone app once each website serves `/.well-known/apple-app-site-association`
with your Apple **Team ID** (shown on developer.apple.com → Membership) — send it and it's added.
