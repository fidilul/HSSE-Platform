# Radial HSSE iOS App

Expo-based iOS companion app for the Radial construction HSSE platform.

## Run

```bash
npm install
npm run mobile
```

Then open the project in Expo Go, or run:

```bash
npm run mobile:ios
```

## API

The app defaults to demo data and is ready to connect to the existing Express API. Set `extra.apiBaseUrl` in `mobile/app.json` to the LAN URL of the server when testing on a physical iPhone.

## iOS App Intents

The Swift templates in `mobile/ios/AppIntents` expose the first useful system actions:

- Open a project dashboard
- Report a safety violation
- Open permit center

After running `npx expo prebuild --platform ios`, add the Swift file to the generated iOS app target or move it into a dedicated intents target.
