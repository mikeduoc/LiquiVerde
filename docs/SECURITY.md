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

La separación del runtime reduce la exposición de las alertas observadas. La fase verifica una entrega local. Antes de autorizar alojamiento público quedan pendientes la revisión del sistema operativo de las imágenes, del proxy, del control de abuso y del servicio de alojamiento y su volumen.

En 010, el endpoint de comparación limita la selección a cuatro IDs locales y valida cantidad y unidad. El almacenamiento del navegador valida versión y estructura antes de usar datos y deja en el servidor la decisión sobre precios, scoring y optimización. Los registros locales son modificables y carecen de autenticación. La auditoría npm registró 18 entradas moderadas y tres altas relacionadas con la cadena ya documentada. [Planificación local](PLANNING.md)
