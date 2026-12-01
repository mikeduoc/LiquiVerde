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
| initialize | Node 24.22.3 Debian Bookworm con OpenSSL, Prisma CLI y ts-node. Monta el volumen como el usuario node, ejecuta `prisma migrate deploy` y el seed inicial sin acceso a red | Nest espera una salida 0 |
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

El workflow ejecuta `npm ci`, generación de Prisma, migraciones, seed, ESLint, builds, Jest y Vitest en Ubuntu 24.04 con Node 24.22.3. Construye y arranca Compose, ejecuta las comprobaciones HTTP y limpia el proyecto y el volumen aislados de la ejecución. Se activa en push a main, pull requests hacia main o por ejecución manual. Usa `contents: read` y acciones fijadas por SHA. La validación local se registra en el informe, y el resultado de GitHub Actions depende de la primera ejecución publicada. [Workflow](../.github/workflows/ci.yml) · [Guía de seguridad de Actions](https://docs.github.com/en/actions/reference/security/secure-use)

En 010, la comprobación HTTP incluye el comparador y diez operaciones documentadas. El volumen conserva el catálogo de SQLite. La lista, las preferencias y el historial pertenecen al origen web del navegador. [Planificación local](PLANNING.md)

## Cámara y PWA

La cámara se activa mediante un botón y pide vídeo con preferencia por la cámara trasera. BarcodeDetector se utiliza cuando anuncia EAN-8, EAN-13, UPC-A e ITF. ZXing-WASM 3.1.8 carga su lector desde el mismo origen cuando la alternativa nativa falta o falla. El procesamiento sucede en memoria y al servidor solo se envía el código confirmado. HTTPS y loopback son contextos seguros. El acceso desde otro dispositivo por HTTP y una IP de red puede bloquear cámara e instalación. [BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector) · [Permiso de cámara](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [ZXing-WASM](https://github.com/Sec-ant/zxing-wasm)

El build de Vite genera el manifiesto, iconos propios y `sw.js`. Nginx sirve el manifiesto con su tipo específico y permite revalidar HTML y worker. El worker precarga HTML y recursos estáticos con integridad SHA-256. El WASM se descarga al usar el lector alternativo. La caché evita solicitudes dinámicas y los datos locales siguen perteneciendo al origen del navegador. Una actualización espera a que se cierren las vistas de la versión anterior. `npm run dev` conserva la cámara y la consulta manual. La instalación y la prueba sin conexión usan la compilación de producción. [Instalación PWA](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

Para repetir la prueba funcional con Edge, ejecuta `node apps/web/test/pwa-camera.cjs http://127.0.0.1:8080` después de iniciar Compose. Ajusta la URL si usas otro puerto. El ensayo genera un EAN-8 sintético, usa un perfil temporal y comprueba el lector alternativo y la recarga sin red.
