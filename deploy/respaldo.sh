#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/.."
destino="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p backups
mkdir "$destino"
docker compose exec -T db pg_dump -U postgres -d plantilla -Fc --no-owner --no-acl > "$destino/base.dump"
docker compose exec -T db pg_restore --list < "$destino/base.dump" > "$destino/contenido.txt"
docker compose exec -T web tar -C /workspace/uploads -czf - . > "$destino/fotos.tar.gz"
tar -tzf "$destino/fotos.tar.gz" >/dev/null
cp config/producto.json "$destino/producto.json"
printf 'Respaldo local creado en %s. Si usas R2, copia también el bucket.\n' "$destino"
