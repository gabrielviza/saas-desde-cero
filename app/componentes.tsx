import { cfg, mod } from "@/lib/config";
import { Plus, Save } from "lucide-react";
export type Params = Promise<{
  error?: string;
  mensaje?: string;
  recibo?: string;
  entrar?: string;
}>;
export function Mensaje({ q }: { q: Awaited<Params> }) {
  return q.error ? (
    <p role="alert" className="error">
      {q.error}
    </p>
  ) : q.mensaje ? (
    <p role="status" className="ok">
      {q.mensaje}
    </p>
  ) : null;
}
export type Oferta = {
  id: string;
  nombre: string;
  detalle: string;
  disponibles: number | null;
  centavos: number;
  foto?: string;
};
export function Editor({ item }: { item?: Oferta }) {
  return (
    <form
      className="stack"
      method="post"
      action="/api/oferta"
      encType="multipart/form-data"
    >
      {item && <input type="hidden" name="id" value={item.id} />}
      <label>
        {cfg.unidad}
        <input
          name="nombre"
          required
          minLength={2}
          maxLength={80}
          defaultValue={item?.nombre}
        />
      </label>
      <label>
        Descripción
        <textarea
          name="detalle"
          maxLength={300}
          defaultValue={item?.detalle}
          rows={2}
        />
      </label>
      <div className="fields">
        <label>
          Precio ({cfg.moneda})
          <input
            type="number"
            name="precio"
            required
            min="0"
            max="999999"
            step="0.01"
            defaultValue={item ? item.centavos / 100 : 0}
          />
        </label>
        {mod("stock") && (
          <label>
            Unidades o cupos
            <input
              type="number"
              name="stock"
              min="0"
              max="1000000"
              defaultValue={item?.disponibles ?? ""}
              placeholder="Sin límite"
            />
          </label>
        )}
      </div>
      {mod("fotos") && (
        <label>
          Foto · hasta 4 MB
          <input
            type="file"
            name="foto"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
      )}
      <button>
        {item ? <Save /> : <Plus />}
        {item ? "Guardar cambios" : "Agregar a la página"}
      </button>
    </form>
  );
}
