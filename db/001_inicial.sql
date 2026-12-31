CREATE TABLE negocios(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 correo text UNIQUE NOT NULL,
 clave text NOT NULL,
 nombre text NOT NULL,
 slug text UNIQUE NOT NULL CHECK(slug ~ '^[a-z0-9-]{3,40}$'),
 telefono text NOT NULL DEFAULT '',
 publicado boolean NOT NULL DEFAULT false,
 verificado boolean NOT NULL DEFAULT false,
 vence timestamptz NOT NULL,
 stripe_cliente text UNIQUE,
 stripe_contrato text UNIQUE,
 creado timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sesiones(
 token text PRIMARY KEY,
 negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 vence timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE TABLE codigos(
 negocio uuid PRIMARY KEY REFERENCES negocios ON DELETE CASCADE,
 huella text NOT NULL, intentos integer NOT NULL DEFAULT 0,
 vence timestamptz NOT NULL DEFAULT now()+interval '15 minutes'
);
CREATE TABLE ofertas(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 nombre text NOT NULL,
 detalle text NOT NULL DEFAULT '',
 centavos integer NOT NULL CHECK(centavos >= 0),
 disponibles integer CHECK(disponibles >= 0),
 foto text, activa boolean NOT NULL DEFAULT true,
 creado timestamptz NOT NULL DEFAULT now(),
 UNIQUE(negocio,id)
);
CREATE TABLE solicitudes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 contacto text NOT NULL, nota text NOT NULL DEFAULT '',
 estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','confirmada','cancelada')),
 datos jsonb NOT NULL, total bigint NOT NULL CHECK(total >= 0),
 recurso uuid, turno timestamp,
 creado timestamptz NOT NULL DEFAULT now(),
 CHECK ((recurso IS NULL) = (turno IS NULL)),
 FOREIGN KEY(negocio,recurso) REFERENCES ofertas(negocio,id)
);
CREATE UNIQUE INDEX turno_exclusivo ON solicitudes(negocio,recurso,turno) WHERE estado='confirmada';
CREATE INDEX por_fecha ON solicitudes(negocio,creado DESC);
CREATE TABLE pagos(
 referencia text PRIMARY KEY, negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 creado timestamptz NOT NULL DEFAULT now(), hasta timestamptz NOT NULL
);
CREATE TABLE avisos(
 negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 destino text NOT NULL, datos jsonb NOT NULL, PRIMARY KEY(negocio,destino)
);
CREATE TABLE trabajos(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tipo text NOT NULL,
 negocio uuid NOT NULL REFERENCES negocios ON DELETE CASCADE,
 datos jsonb NOT NULL DEFAULT '{}', intentos integer NOT NULL DEFAULT 0,
 proximo timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX por_ejecutar ON trabajos(proximo) WHERE intentos<5;
CREATE TABLE limites(
 clave text PRIMARY KEY, usos integer NOT NULL, vence timestamptz NOT NULL
);
