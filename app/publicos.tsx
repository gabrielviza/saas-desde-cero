"use client";
import { useState } from "react";
import { BellRing } from "lucide-react";
export function Consentimiento({ pixel }: { pixel: string }) {
  const [enabled, setEnabled] = useState(false);
  return (
    <label className="check">
      <input
        type="checkbox"
        name="medicion"
        onChange={(e) => setEnabled(e.target.checked)}
      />
      Acepto compartir la visita y, al registrarme, mi correo con hash y el
      evento de registro con Meta para medir campañas.
      {enabled && /^\d+$/.test(pixel) && (
        <img
          alt=""
          width="1"
          height="1"
          referrerPolicy="no-referrer"
          src={
            "https://www.facebook.com/tr?id=" +
            pixel +
            "&ev=PageView&noscript=1"
          }
        />
      )}
    </label>
  );
}
export function Push({ clave }: { clave: string }) {
  const [message, setMessage] = useState("");
  async function subscribe() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        throw Error();
      if ((await Notification.requestPermission()) !== "granted") throw Error();
      await navigator.serviceWorker.register("/sw.js");
      const worker = await navigator.serviceWorker.ready;
      const sub = await worker.pushManager.subscribe({
        applicationServerKey: clave,
        userVisibleOnly: true,
      });
      const r = await fetch("/api/avisos", {
        method: "POST",
        body: new URLSearchParams({ datos: JSON.stringify(sub) }),
      });
      if (!r.ok || !r.url.includes("mensaje=")) throw Error();
      setMessage("Avisos activados en este dispositivo.");
    } catch {
      setMessage("Revisa el permiso, el navegador y la conexión segura.");
    }
  }
  return (
    <div>
      <button className="minor" onClick={subscribe}>
        <BellRing />
        Activar avisos
      </button>
      <small aria-live="polite">{message}</small>
    </div>
  );
}
