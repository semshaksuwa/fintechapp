# Fintechapp — Server helper for sending FCM messages

This project contains a small Node.js helper that uses the Firebase Admin SDK to send push notifications to FCM registration tokens or topics.

Prerequisites
- Node.js (16+ recommended)
- A Firebase project and a service account JSON key (generate from Firebase Console → Project Settings → Service accounts → Generate new private key)

Setup
1. Install dependencies:

```bash
npm install
```

2. Place your service account JSON in the project root as `serviceAccountKey.json`, or set the environment variable `SERVICE_ACCOUNT_PATH` pointing to the file.

Usage

Send a message to a single registration token:

```bash
node server/sendNotification.js --token <FCM_TOKEN> --title "Hello" --body "Test message"
```

Send to a topic:

```bash
node server/sendNotification.js --topic myTopic --title "Update" --body "Broadcast message"
```

Add key/value data pairs:

```bash
node server/sendNotification.js --token <FCM_TOKEN> --data "foo=bar,hello=world"
```

Notes
- Do not commit your `serviceAccountKey.json` to source control. Use environment variables or secret management in production.
- Alternatively, set `GOOGLE_APPLICATION_CREDENTIALS` or `SERVICE_ACCOUNT_PATH` before running the script.

Example

```bash
SERVICE_ACCOUNT_PATH=~/keys/my-firebase-key.json npm run send -- --token ABC... --title "Hi" --body "Testing"
```
