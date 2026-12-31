import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/outfit/index.css";
import "./estilos.css";
import { cfg } from "@/lib/config";
import { Layers } from "lucide-react";
export const metadata = {
  icons: { icon: "/icon.svg" },
  title: cfg.nombre,
  description: "Catálogo y solicitudes en línea",
};
export const dynamic = "force-dynamic";
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header>
          <div className="wrap row">
            <a className="brand" href="/">
              <span>
                <Layers size={23} />
              </span>
              {cfg.nombre}
            </a>
            <a className="quiet" href="/panel">
              Mi panel ↗
            </a>
          </div>
        </header>
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
