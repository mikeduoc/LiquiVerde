# Ejecutar LiquiVerde con Docker Compose

Instala Docker Desktop en modo Linux o Docker Engine con el complemento Compose. La primera construcción necesita acceso a los registros de imágenes, npm y los binarios de Prisma. Los datos de demostración están en el repositorio.

```text
docker version
docker compose version
docker compose config --quiet
docker compose up --build -d
docker compose ps -a
```

La aplicación queda en http://127.0.0.1:8080. Swagger está en http://127.0.0.1:8080/api/docs y el documento JSON en http://127.0.0.1:8080/api/docs-json. Espera a que `initialize` termine con código 0 y los servicios `api` y `web` estén saludables. Para esperar desde la terminal, usa `docker compose up --build -d --wait --wait-timeout 120`.

## Puertos, detención y recuperación

Si 8080 está en uso o Docker Desktop rechaza el bind, selecciona otro puerto de host. En PowerShell ejecuta `$env:WEB_PORT = '18092'` antes del arranque. En Bash puedes usar `WEB_PORT=18092 docker compose up --build -d`. Abre http://127.0.0.1:18092. Compose publica solo Nginx en loopback y deja los puertos 3000 y 5173 del host fuera de la configuración.

```text
docker compose logs initialize
docker compose logs api web
docker compose stop
docker compose down
```

`stop` detiene los servicios. `down` elimina sus contenedores y su red y conserva el volumen SQLite. Mantén el mismo nombre de proyecto Compose para volver a usar ese volumen. Si Compose muestra un error de permisos, verifica que el motor Linux esté en ejecución y que la terminal tenga acceso. Si falla la inicialización, consulta sus logs y conserva el volumen para diagnosticar el error. `docker compose down --volumes` elimina los datos del proyecto y se reserva para pruebas desechables.

## Construcción y servicios

| Servicio | Construcción y ejecución | Disponibilidad |
|---|---|---|
| initialize | Node 24.22.3 Debian Bookworm slim con OpenSSL, Prisma CLI y ts-node. Monta el volumen como el usuario node, ejecuta `prisma migrate deploy` y el seed inicial sin acceso a red | Nest espera una salida 0 |
| api | Node 24.22.3 Debian Bookworm slim. Contiene Nest compilado, Prisma Client generado y el binario GNU de libSQL instalado en Linux | `GET /api/health` informa del proceso. El healthcheck consulta el catálogo con página de tamaño 1 y exige al menos 100 productos |
| web | Vite compila en Node 24.22.3 slim. Nginx Alpine sirve los artefactos estáticos como usuario nginx y reenvía /api por la red Compose | El healthcheck solicita la portada a Nginx. El arranque espera a que Nest esté saludable |

Las tres imágenes base están fijadas por digest en los dos Dockerfiles bajo docker/. Alpine se usa solo para Nginx. Los fragmentos de la aplicación se resuelven en el navegador y se carga la misma portada al recargar una ficha. Nginx conserva la ruta de /api y vuelve a resolver el nombre del servicio Nest tras recrearlo. La red de servicios permite que la API consulte Open Food Facts y la web utilice el mismo origen.

`SQLITE_STORAGE=volume` selecciona el directorio fijo /app/storage y `DATABASE_URL` conserva el formato `file:./liquiverde.db`. El volumen `sqlite` está separado del esquema y las migraciones. El inicializador comprueba que el dataset tiene 100 filas y verifica los 100 IDs en SQLite. Si vuelve a ejecutarse, agrega los productos faltantes y conserva los registros ya presentes, incluido cualquier producto adicional. `npm run seed` sigue siendo el comando explícito para actualizar los registros de demostración en desarrollo. [Orden de inicio en Compose](https://docs.docker.com/compose/how-tos/startup-order/) · [Volúmenes](https://docs.docker.com/engine/storage/volumes/) · [Prisma](https://www.prisma.io/docs)

## Verificación y GitHub Actions

Con Node 24 disponible de forma opcional, ejecuta la comprobación HTTP contra la instancia en marcha.

```text
node docker/smoke.cjs http://127.0.0.1:8080
```

La prueba de Edge admite `LIQUIVERDE_TEST_BASE_URL` con la URL de Compose. Ese modo prueba el backend y los archivos estáticos reales y omite las consultas externas. La ejecución de navegador sin esa variable arranca Nest y Vite locales y simula Open Food Facts. Usa `LIQUIVERDE_SKIP_SCREENSHOTS=1` y `LIQUIVERDE_CAPTURE_010=1` para regenerar solo las capturas del comparador y la planificación.

El workflow ejecuta `npm ci`, generación de Prisma, migraciones, seed, ESLint, builds, Jest y Vitest en Ubuntu 24.04 con Node 24.22.3. Construye y arranca Compose, ejecuta las comprobaciones HTTP y limpia el proyecto y el volumen aislados de la ejecución. Se activa en push a main, pull requests hacia main o por ejecución manual. Usa `contents: read` y acciones fijadas por SHA. GitHub Actions aprobó la revisión publicada `a41c907`. La validación de 012 se ejecutó localmente y espera la ejecución remota sobre su propia revisión. [Workflow](../.github/workflows/ci.yml) · [Ejecución publicada](https://github.com/mikeduoc/LiquiVerde/actions/runs/46592761347)

En 010, la comprobación HTTP incluye el comparador y diez operaciones documentadas. El volumen conserva el catálogo de SQLite. La lista, las preferencias y el historial pertenecen al origen web del navegador. [Planificación local](PLANNING.md)

## Cámara y PWA

La cámara se activa mediante un botón y pide vídeo con preferencia por la cámara trasera. BarcodeDetector se utiliza cuando anuncia EAN-8, EAN-13, UPC-A e ITF. ZXing-WASM 3.1.8 carga su lector desde el mismo origen cuando la alternativa nativa falta o falla. El procesamiento sucede en memoria y al servidor solo se envía el código confirmado. HTTPS y loopback son contextos seguros. El acceso desde otro dispositivo por HTTP y una IP de red puede bloquear cámara e instalación. [BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector) · [Permiso de cámara](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [ZXing-WASM](https://github.com/Sec-ant/zxing-wasm)

El build de Vite genera el manifiesto, iconos propios y `sw.js`. Nginx sirve el manifiesto con su tipo específico y permite revalidar HTML y worker. El worker precarga HTML y recursos estáticos con integridad SHA-256. El WASM se descarga al usar el lector alternativo. La caché evita solicitudes dinámicas y los datos locales siguen perteneciendo al origen del navegador. Una actualización espera a que se cierren las vistas de la versión anterior. `npm run dev` conserva la cámara y la consulta manual. La instalación y la prueba sin conexión usan la compilación de producción. [Instalación PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

Para repetir la prueba funcional con Edge, ejecuta `node apps/web/test/pwa-camera.cjs http://127.0.0.1:8080` después de iniciar Compose. Ajusta la URL si usas otro puerto. El ensayo genera un EAN-8 sintético, usa un perfil temporal y comprueba el lector alternativo y la recarga sin red.

## Alojamiento y perfil público

Precios de lista consultados el 1 de diciembre de 2026. Confirma el total con impuestos, dominio y respaldo antes de contratar.

| Proveedor | Costo mensual | HTTPS y SQLite | Trabajo operativo |
|---|---|---|---|
| DigitalOcean Basic Regular | US$12 para 1 vCPU, 2 GiB de RAM y 50 GiB SSD. Respaldo semanal del VPS opcional, US$2,40 adicionales. Impuestos y dominio aparte | Caddy emite y renueva TLS para el dominio. Compose conserva SQLite en el SSD del VPS | Recomendado para la demo. Reutiliza las imágenes Linux amd64 y Nginx bajo un único origen. Requiere administrar firewall, actualizaciones y copias de SQLite. [Tarifas](https://www.digitalocean.com/pricing/droplets) · [Respaldos](https://docs.digitalocean.com/products/backups/details/pricing/) |
| Hetzner Cloud CX23, Alemania o Finlandia | €5,49 más €0,50 de IPv4, €5,99 antes de impuestos. Dominio y respaldo aparte | Mismo perfil VPS con Caddy y SQLite en SSD local de 40 GB. 2 vCPU y 4 GB de RAM | La ficha oficial mostraba el CX23 como no disponible al consultar. Confirma stock regional antes de elegirlo. [Ficha y disponibilidad](https://www.hetzner.com/cloud/cost-optimized/) · [Servidor](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) · [IPv4](https://docs.hetzner.com/general/infrastructure-and-availability/ipv4-pricing/) |
| Railway Hobby | Desde US$5, incluye US$5 de uso. Volumen US$0,15/GB-mes dentro del consumo medido. CPU, memoria y egreso pueden elevar el total | TLS y subdominio gestionados. Volumen persistente de hasta 5 GB en Hobby | Requiere adaptar el DNS privado de Nginx y ejecutar migración y seed desde el servicio que monta `/app/storage`. La API debe quedar en la red privada y el proxy servir todo bajo el mismo origen. Compatibilidad del arranque y permisos del volumen pendiente de probar allí. [Precios](https://docs.railway.com/pricing/plans) · [Facturación](https://docs.railway.com/pricing/understanding-your-bill) · [TLS](https://docs.railway.com/networking/public-networking) · [Volúmenes](https://docs.railway.com/volumes) |

### Publicación en un VPS

1. Revisa la sección de seguridad de la fase 012 y resuelve los bloqueos allí descritos. Con autorización, publica la revisión y confirma que CI pasa sobre su SHA. Autoriza por separado VPS, dominio y respaldo.
2. Provisión recomendada con Ubuntu LTS x86-64, IP pública y acceso SSH por llave. Limita SSH a la red de administración y habilita 80 y 443 TCP para el público. Configura el registro DNS A y agrega AAAA solo si IPv6 responde. Instala Docker Engine con el complemento Compose y Caddy como servicio del sistema. [Docker en Ubuntu](https://docs.docker.com/engine/install/ubuntu/) · [Instalación de Caddy](https://caddyserver.com/docs/install)
3. Desde la copia de la revisión aprobada, ejecuta estos comandos. Mantén el mismo nombre de proyecto en redepliegues. Comprueba que Nginx publica solo en `127.0.0.1:8080`, que la API 3000 no tiene puerto en el host y que la salida HTTPS de la API llega a Open Food Facts.

```sh
export WEB_PORT=8080
docker compose -p liquiverde -f compose.yaml -f compose.public.yaml config --quiet
docker compose -p liquiverde -f compose.yaml -f compose.public.yaml build --pull --no-cache
docker compose -p liquiverde -f compose.yaml -f compose.public.yaml up --no-build -d --wait --wait-timeout 120
docker compose -p liquiverde -f compose.yaml -f compose.public.yaml ps -a
```

4. Sustituye `liquiverde.ejemplo.cl` por el nombre del DNS. En un VPS dedicado, instala el archivo del repositorio y configura `LV_SITE` para el servicio. Caddy redirige HTTP a HTTPS y renueva el certificado. Conserva el directorio de datos del servicio Caddy al actualizar el host. [HTTPS automático](https://caddyserver.com/docs/automatic-https)

```sh
DOMAIN=liquiverde.ejemplo.cl
sudo install -m 0644 docker/Caddyfile /etc/caddy/Caddyfile
sudo install -d /etc/systemd/system/caddy.service.d
printf '[Service]\nEnvironment=LV_SITE=%s\n' "$DOMAIN" | sudo tee /etc/systemd/system/caddy.service.d/liquiverde.conf >/dev/null
sudo env LV_SITE="$DOMAIN" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl daemon-reload
sudo systemctl enable caddy
sudo systemctl restart caddy
```

5. Desde un equipo externo con Node 24, ejecuta `node docker/smoke.cjs https://liquiverde.ejemplo.cl --public` y comprueba la redirección HTTP y la cadena TLS. Verifica una consulta que identifique su origen como Open Food Facts, una lectura con cámara física, instalación de la PWA y recarga sin red.
6. Antes de actualizar, guarda un respaldo consistente y verifica una restauración en un entorno separado. Conserva el volumen `liquiverde_sqlite`. Si necesitas cambiar de VPS, conserva el respaldo fuera del host y prueba las migraciones sobre una copia antes de cambiar el DNS.

### Respaldo de SQLite

Con el perfil en marcha en Linux, desde una shell del servidor crea una copia consistente con la API de respaldo de SQLite y prueba su integridad. Conserva el directorio con permisos de usuario y copia el archivo a un destino protegido fuera del VPS.

```sh
install -d -m 0700 "$HOME/liquiverde-backups"
umask 077
backup="$HOME/liquiverde-backups/liquiverde-$(date -u +%Y%m%dT%H%M%SZ).db"
docker compose -p liquiverde -f compose.yaml -f compose.public.yaml exec -T api node -e '
const { DatabaseSync, backup } = require("node:sqlite");
const source = new DatabaseSync("/app/storage/liquiverde.db", { readOnly: true });
const target = "/tmp/liquiverde-backup-" + process.pid + ".db";
backup(source, target).then(() => {
  source.close();
  const copy = new DatabaseSync(target, { readOnly: true });
  if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw new Error("Respaldo inválido");
  copy.close();
  process.stdout.write(require("node:fs").readFileSync(target));
}).catch(error => { console.error(error); process.exitCode = 1; });
' > "$backup" && test -s "$backup"
```

Comprueba el código de salida y conserva solo como respaldo válido un archivo que pase la comprobación. Para ensayar una recuperación, coloca una copia en un volumen separado como `/app/storage/liquiverde.db` con propietario UID 1000 y permisos `0640`. Arranca Compose con su propio nombre de proyecto y verifica migraciones, catálogo e integridad antes de considerar la copia apta. [API de respaldo de SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html#sqlitebackupsource-db-path-options)
