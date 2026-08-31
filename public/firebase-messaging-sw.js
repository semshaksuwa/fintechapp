importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

// The service worker will be initialized by the main page posting the
// project's Firebase config via postMessage. This avoids duplicating API keys.
let messaging = null;
let firebaseInitialized = false;

function initFirebaseInSW(cfg) {
  try {
    if (!cfg || firebaseInitialized) return;
    firebase.initializeApp(cfg);
    messaging = firebase.messaging();
    firebaseInitialized = true;

    // set up background message handler
    messaging.onBackgroundMessage(function(payload) {
      const title = (payload.notification && payload.notification.title) || 'Notification';
      const options = {
        body: (payload.notification && payload.notification.body) || payload.data && payload.data.message || '',
        icon: '/icon.png'
      };
      self.registration.showNotification(title, options);
    });

    console.info('Firebase initialized in service worker');
  } catch (err) {
    console.error('Failed to initialize Firebase in SW:', err);
  }
}

// Listen for init message from client
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || !data.type) return;

  if (data.type === 'INIT_FIREBASE' && data.config) {
    initFirebaseInSW(data.config);
  }
});

// forward push messages to open clients even if firebase isn't initialized
self.addEventListener('push', function(event) {
  if (event.data) {
    let data;
    try { data = event.data.json(); } catch (e) { data = { message: event.data.text() }; }
    self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then(clients => {
      for (const client of clients) {
        client.postMessage({ type: 'FCM_PUSH', payload: data });
      }
    });
  }
});
