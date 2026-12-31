self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Nueva solicitud", {
      body: "Abre tu panel para revisar los detalles.",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("/panel"));
});
