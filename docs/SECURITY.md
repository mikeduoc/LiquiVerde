# Seguridad de entrega

## Alcance

Compose publica Nginx en loopback y conecta la API por una red bridge del proyecto. El inicializador se ejecuta con la red deshabilitada. Los tres servicios usan usuarios sin privilegios, sistema de archivos raíz de solo lectura, `no-new-privileges`, capacidades Linux eliminadas y un `/tmp` temporal. La escritura de SQLite se limita al volumen. El contexto de build usa una lista de inclusión de archivos y excluye las referencias, credenciales, entornos, bases locales, resultados y compilaciones previas. El frontend compilado usa rutas /api del mismo origen. [Contexto de build](https://docs.docker.com/build/concepts/context/#dockerignore-files)

## Auditoría de npm

| Entorno | Resultado |
|---|---|
| Árbol de trabajo con `npm audit` | 21 entradas, 18 moderadas, 3 altas y 0 críticas |
| Lockfile de trabajo con `npm audit --omit=dev` | 3 entradas altas sobre una alerta de Effect, propagada a @prisma/config y Prisma CLI |
| Imagen de inicialización | Conserva Prisma CLI y Effect para migración y configuración en modo local, y herramientas de desarrollo del workspace para construir e inicializar |
| Imagen final de la API | El build comprueba que Prisma Client y libSQL cargan y que Prisma CLI, @prisma/config y Effect están ausentes |
| Imagen final de Nginx | Contiene los recursos compilados y Nginx. Las herramientas de Node del build se quedan en la etapa de construcción |

Prisma 7.10.1 usa @prisma/config 7.10.1, que fija Effect 3.20.0. La alerta GHSA-7589-6fvf-x4pw afecta Effect hasta 3.22.0 y se corrigió en 3.22.1. Afecta a aplicaciones que decodifican entradas no confiables con determinados esquemas `Schema.TemplateLiteral`. Las peticiones de Nest pasan por sus propios controladores. El inicializador solo procesa el esquema, las migraciones y el dataset del repositorio, y termina antes de que Nest acepte tráfico. La versión vulnerable sigue instalada en herramientas de desarrollo e inicialización. [Aviso de Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

El registro npm presenta 7.10.1 como la última versión estable de Prisma 7 y ofrece una candidata de la rama 8. Se conservaron el lockfile y el pin de Prisma. La instalación de prueba con `--omit=dev --omit=peer` seguía incluyendo la CLI por su relación de peer opcional. La imagen final omite también los paquetes opcionales y restaura el binario GNU de libSQL desde la instalación Linux verificada del mismo lockfile. El inventario físico de /app/node_modules de la API contenía 122 nombres de paquetes distintos. El registro de npm devolvió cero avisos directos para esas versiones. Esta consulta cubre las dependencias de la aplicación y se complementó con una prueba real de acceso a SQLite. [Comportamiento de npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci)

Las 18 entradas moderadas se relacionan con glob y minimatch de Jest. Son relevantes al ejecutar pruebas con configuración o patrones no confiables. El workflow usa permisos de lectura, evita persistir credenciales y usa `pull_request` para verificar el código propuesto. [Aviso de glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) · [Aviso de minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249)

En 009 se verificó la separación del runtime. El escaneo del sistema operativo, el proxy, el control de abuso y el alojamiento se documentan en la auditoría de 012.

En 010, el endpoint de comparación limita la selección a cuatro IDs locales y valida cantidad y unidad. El almacenamiento del navegador valida versión y estructura antes de usar datos y deja en el servidor la decisión sobre precios, scoring y optimización. Los registros locales son modificables y carecen de autenticación. La auditoría npm registró 18 entradas moderadas y tres altas relacionadas con la cadena ya documentada. [Planificación local](PLANNING.md)

## Auditoría final de 012

Al 1 de diciembre de 2026, npm audit conserva 18 entradas moderadas de desarrollo y tres altas derivadas del aviso de Effect. El runtime de la API excluye la CLI de Prisma y Effect. Se mantuvo el pin exacto de Prisma 7.10.1 mientras su actualización está abierta. El inicializador conserva Effect y procesa archivos del repositorio con la red deshabilitada. Ejecuta el CI solo con dependencias y código revisados. [Aviso de Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw) · [Seguimiento de Prisma](https://github.com/prisma/orm/issues/31125)

### Imágenes Docker

Trivy 0.76.2 escaneó archivos locales de las imágenes Linux amd64 con la base de avisos del 1 de diciembre de 2026. Se usaron archivos de imagen en modo offline porque Docker Scout solicitó autenticación. El recuento usa pares CVE y paquete, por lo que un aviso puede aparecer en varias bibliotecas del mismo origen.

| Imagen | Altas y críticas antes | Altas y críticas después |
|---|---|---|
| Nginx 1.30.8 sobre Alpine | 6 altas del sistema operativo | 0 altas y 0 críticas. Quedan 4 medias del sistema. |
| API Node 24.22.3 sobre Debian | 38 altas y 1 crítica del sistema. 6 altas de npm incluido en la imagen base. | 32 altas y 1 crítica del sistema. Trivy informó cero avisos en el inventario npm de la imagen. |
| Inicializador Node 24.22.3 sobre Debian | 469 altas y 20 críticas del sistema. 7 altas en componentes npm. | 32 altas y 1 crítica del sistema. 7 altas en componentes npm, seis del CLI de npm y una de Effect. |

Se actualizó `libxml2` en Alpine a 2.13.9-r5. El runtime y el inicializador aplican los parches de Debian para PAM, zstd y zlib. El runtime prescinde de npm y npx. El Node ejecutado incluye Undici 7.30.2, diferente del 6.28.0 señalado dentro de npm. El inicializador usa ahora Bookworm slim con OpenSSL y los archivos de migración y seed, lo que elimina las herramientas del sistema de la imagen completa de construcción. [Aviso de Alpine](https://security.alpinelinux.org/vuln/CVE-2026-11979) · [zlib](https://security-tracker.debian.org/tracker/CVE-2026-85091) · [Node 24.22.3](https://nodejs.org/en/blog/release/v24.22.3/)

- La alerta crítica CVE-2023-45853 corresponde a MiniZip. Debian documenta que el componente vulnerable no se compila en el paquete `zlib1g` de Bookworm. Se comprobó la ausencia de archivos MiniZip en ambas imágenes finales. [Aviso de Debian](https://security-tracker.debian.org/tracker/CVE-2023-45853)
- Las 32 altas restantes del sistema en cada imagen Debian corresponden a ocho CVE de util-linux, gzip, ACL, systemd, ncurses y Perl, sin parche de Bookworm en la base consultada. En el perfil auditado los contenedores carecen de privilegios para montar dispositivos, `systemd-homed` no se ejecuta y la API carece de rutas que invoquen utilidades de terminal o descompriman archivos con esos binarios. El inicializador opera solo sobre archivos controlados y un volumen local. Estas medidas limitan la exposición y los avisos siguen pendientes del proveedor. [util-linux](https://security-tracker.debian.org/tracker/CVE-2026-53613) · [gzip](https://security-tracker.debian.org/tracker/CVE-2026-41992) · [ACL](https://security-tracker.debian.org/tracker/CVE-2026-54369) · [systemd](https://security-tracker.debian.org/tracker/CVE-2026-16742) · [ncurses](https://security-tracker.debian.org/tracker/CVE-2025-69720) · [Perl](https://security-tracker.debian.org/tracker/CVE-2026-9538)

Antes de abrir el sitio al público, repite el análisis sobre las imágenes que se ejecutarán. Instala los parches disponibles y registra la aplicabilidad y la aceptación de cualquier riesgo residual. El sistema anfitrión, Docker y Caddy instalados en el VPS se revisan por separado. El perfil se comprobó en loopback con una CA de ensayo. [Pasos de publicación](DEPLOYMENT.md#publicación-en-un-vps)

### Exposición pública

- El perfil `compose.public.yaml` desactiva Swagger, sus assets y los formatos JSON y YAML. Nginx queda en loopback y Caddy es el único servicio HTTP público del perfil documentado. En el smoke se comprueban las rutas privadas, la ausencia de Swagger y las cabeceras del perfil.
- Nginx admite cuerpos de hasta 100 KiB, aplica plazos de lectura y de conexión y devuelve 429 al agotar la cuota. La API dispone de 20 solicitudes por segundo con ráfaga de 40 y el optimizador de 2 por segundo con ráfaga de 8. Las cuotas son globales por instancia y pueden afectar a usuarios legítimos durante abuso. Nginx limpia `Forwarded` y `X-Forwarded-For`. Nest sigue validando entradas y la mochila limita a 30 necesidades, presupuesto de 500.000 CLP, 3 millones de transiciones y 250.000 estados retenidos. Open Food Facts conserva un tope propio de 12 consultas por minuto y proceso.
- Caddy aplica HSTS, CSP, una política de referencia y permisos que limitan la cámara al origen y desactivan geolocalización y micrófono. WASM se carga bajo el mismo origen con permiso explícito de compilación en CSP. El código de barras se decodifica en memoria y el lector alternativo se distribuye con el build de Vite. El worker verifica la integridad de los recursos precargados, revalida sus propios recursos de entrada y espera el cierre de las vistas antiguas para actualizar. La caché se limita a recursos estáticos y el WASM se carga bajo demanda.
- Los nombres SQLite se validan y el arranque rechaza archivos y directorios redirigidos o enlaces duros. Las referencias privadas, SQLite y `.env` quedan fuera de los artefactos públicos. El workflow mantiene `contents: read`, credenciales del checkout sin persistir y acciones fijadas por SHA. [Perfil HTTPS y respaldo](DEPLOYMENT.md#alojamiento-y-perfil-público)
