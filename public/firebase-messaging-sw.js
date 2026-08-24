importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyDpeyMB0qPIbpflqE-8qPIbpflqE-8qKhwxjR9mcujwAU",
  authDomain: "suwadata-6d4f3.firebaseapp.com",
  projectId: "suwadata-6d4f3",
  storageBucket: "suwadata-6d4f3.firebasestorage.app",
  messagingSenderId: "975964553666",
  appId: "1:975964553666:web:c2c1e0897b645575ced65b"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  const title = (payload.notification && payload.notification.title) || 'Notification';
  const options = {
    body: (payload.notification && payload.notification.body) || payload.data?.message || '',
    icon: '/icon.png'
  };
  self.registration.showNotification(title, options);
});

// forward messages to open clients
self.addEventListener('push', function(event) {
  // let the firebase script handle showing notifications; also forward payload
  if (event.data) {
    const data = event.data.json();
    self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then(clients => {
      for (const client of clients) {
        client.postMessage({ type: 'FCM_PUSH', payload: data });
      }
    });
  }
});
