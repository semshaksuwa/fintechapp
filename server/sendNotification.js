#!/usr/bin/env node

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// Path to service account key JSON. Prefer env var SERVICE_ACCOUNT_PATH or place the file at project root as serviceAccountKey.json
const SERVICE_ACCOUNT_PATH = process.env.SERVICE_ACCOUNT_PATH || path.join(process.cwd(), 'serviceAccountKey.json');

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error('\nService account key JSON not found.\n');
  console.error('Place your Firebase service account JSON at: ' + SERVICE_ACCOUNT_PATH);
  console.error('Or set the environment variable SERVICE_ACCOUNT_PATH to its path.');
  console.error('\nYou can generate this file from Firebase Console → Project Settings → Service accounts → Generate new private key.\n');
  process.exit(1);
}

const serviceAccount = require(SERVICE_ACCOUNT_PATH);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

function usage() {
  console.log('\nUsage: node server/sendNotification.js --token <FCM_TOKEN> [--title "Title"] [--body "Body"] [--data key=val,...] [--topic <topic>]');
  console.log('Example: node server/sendNotification.js --token ABC.. --title "Hello" --body "Test message"\n');
}

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--token' && argv[i+1]) { out.token = argv[++i]; continue; }
    if (a === '--title' && argv[i+1]) { out.title = argv[++i]; continue; }
    if (a === '--body' && argv[i+1]) { out.body = argv[++i]; continue; }
    if (a === '--data' && argv[i+1]) { out.data = argv[++i]; continue; }
    if (a === '--topic' && argv[i+1]) { out.topic = argv[++i]; continue; }
    if (a === '--help') { out.help = true; }
  }
  return out;
}

(async function main() {
  const args = parseArgs(process.argv);
  if (args.help || (!args.token && !args.topic)) {
    usage();
    process.exit(args.help ? 0 : 1);
  }

  const message = {};
  if (args.token) message.token = args.token;
  if (args.topic) message.topic = args.topic;

  if (args.title || args.body) {
    message.notification = {
      title: args.title || 'Notification',
      body: args.body || ''
    };
  }

  if (args.data) {
    // parse key=val,key2=val2
    const dataObj = {};
    args.data.split(',').forEach(pair => {
      const [k, v] = pair.split('=');
      if (k) dataObj[k] = v || '';
    });
    message.data = dataObj;
  }

  try {
    const resp = await admin.messaging().send(message);
    console.log('Message sent successfully:', resp);
  } catch (err) {
    console.error('Error sending message:', err);
    process.exit(2);
  }
})();
