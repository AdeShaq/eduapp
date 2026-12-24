# Running Attenda on a real phone

Push notifications don't work in Expo Go on Android, so testing them needs a **development build**: Attenda's own app, installed on the phone, loading its code from your computer.

You need [Node.js](https://nodejs.org) (LTS), Git and a free [Expo account](https://expo.dev/signup).

- **Android:** also a free [Firebase](https://console.firebase.google.com) project. Google delivers Android push through it.
- **iPhone:** also a paid [Apple Developer](https://developer.apple.com/programs/) membership. Apple requires it for push.

## 1. Get the project running

```bash
git clone https://github.com/AdeShaq/attenda.git
cd attenda
npm ci
```

Copy `.env.example` to `.env` and fill in the project URL and anon (or publishable) key from Supabase, under Project Settings → API.

## 2. Link it to Expo

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

Accept creating the project. This adds `extra.eas.projectId` to `app.json`. The ID isn't secret. Commit it.

## 3. Set up push credentials

### Android

1. In the [Firebase console](https://console.firebase.google.com), create a project. Analytics isn't needed.
2. Add an **Android app** with the package name `app.eduapp.mobile`, exactly.
3. Download `google-services.json` into the root of this project, next to `app.json`. The build fails without it. Commit it.
4. In Firebase, open **Project settings → Service accounts → Generate new private key**. A second JSON file downloads. **This one is secret: keep it outside this folder and never commit it.**
5. Upload that key to Expo:

   ```bash
   npx eas-cli@latest credentials
   ```

   Choose Android → production → Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1) → Set up a Google Service Account Key for Push Notifications (FCM V1) → Upload a new service account key, then give the path to the file.

### iPhone

1. Register the phone: `npx eas-cli@latest device:create`, then open the link it gives you on the iPhone.
2. During the build in step 4, sign in to Apple when asked, and answer **yes** to setting up push notifications and to generating a new Apple Push Notifications key.

## 4. Build and install

```bash
npx eas-cli@latest build --profile development --platform android
```

Use `--platform ios` for iPhone. On Android, let Expo generate the keystore. The build runs on Expo's servers. When it finishes, scan the QR code with the phone and install. Android warns about installing from outside the Play Store; allow it. On iPhone, turn on Settings → Privacy & Security → Developer Mode.

Then, with the phone and computer on the same Wi-Fi:

```bash
npx expo start
```

Open Attenda on the phone and pick your computer from the list, or scan the QR code in the terminal. If they can't find each other, use `npx expo start --tunnel`.

You only need a new build after changing native packages or `app.json`. Other code changes load straight from your computer.

### A standalone app

The development build needs your computer. For an app that runs by itself, like one from the Play Store, build the `preview` profile and install the APK it produces:

```bash
npx eas-cli@latest build --profile preview --platform android
```

Its Supabase address and publishable key come from `eas.json`, because `.env` isn't uploaded. Both are public: they ship inside every copy of the app. Code changes need a new build.

## 5. Test

Use two accounts: a **student enrolled in a course** on the phone, and that course's **lecturer, or an admin**, in the browser on the computer (press `w` in the `expo start` terminal).

On the phone, allow notifications when asked. Then open **Profile → Enable push on this device**. It should say "This device will get push notifications." If it doesn't, the message says why.

1. **Cancelled class.** Lock the phone. In the browser, open an upcoming class and press **Cancel this class**. The phone should show "… cancelled" within a few seconds, and tapping it should open that class.
2. **Class reminder.** Set the student's reminder to 15 min in Profile and keep the app open on the phone. In the browser, open another class, choose **This class only**, and change its date and times so that it starts 20 minutes from now. Save. Once the "moved" alert arrives, wait 10 seconds and lock the phone. "… in 15 min" should arrive about 5 minutes later. Android may deliver it a few minutes late to save battery.
3. **QR check-in.** In the browser, open the class you just moved and press **Start check-in**. On the phone, open the same class, press **Check in to this class → Scan QR code**, allow the camera and scan the screen. The phone should say "You're checked in", and the student should appear in the browser's attendance list.

## Results

| Phone | Test | Model and OS version | Date | Result |
| --- | --- | --- | --- | --- |
| Android | Cancelled-class push | To be added | 23 Dec 2026 | Passed: the alert arrived on the phone |
| Android | Class reminder | | | Not tried yet |
| Android | QR check-in | | | Not tried yet |

iPhone testing is on hold until there is an Apple Developer membership.
