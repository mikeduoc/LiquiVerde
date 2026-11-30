# LiquiVerde

Catálogo local de 100 alimentos simulados para Chile, consultado desde SQLite. La web permite buscar por nombre o marca, filtrar por categoría, paginar y consultar detalles por identificador o por código ingresado manualmente. Los cálculos de ahorro, los algoritmos de negocio y las integraciones externas corresponden a fases futuras.

## Ejecutar en Windows con PowerShell

Instala Node.js 24 con npm. Desde la raíz de una copia nueva ejecuta:

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run generate
npm.cmd run migrate
npm.cmd run seed
npm.cmd run dev
```

Abre http://127.0.0.1:5173. La API escucha en http://127.0.0.1:3000/api y Swagger en http://127.0.0.1:3000/api/docs. La consola que ejecuta dev mantiene ambos servidores activos. Ctrl+C detiene la sesión. También se pueden iniciar por separado con dev:api y dev:web.

## Configuración y comprobaciones

DATABASE_URL indica un archivo SQLite local con prefijo file: y ruta relativa a apps/api/prisma/. PORT configura el puerto del backend y el destino del proxy de desarrollo. La fase actual funciona con datos locales y no requiere claves de API.

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
Invoke-RestMethod http://127.0.0.1:3000/api/health
Invoke-RestMethod 'http://127.0.0.1:5173/api/products?q=arroz&category=arroz&page=1&pageSize=5'
Invoke-RestMethod http://127.0.0.1:5173/api/products/barcode/TEST-001
Invoke-RestMethod http://127.0.0.1:5173/api/categories
```

La migración se registra en SQLite. El seed se puede repetir. Las compilaciones quedan en apps/api/dist y apps/web/dist. Para servir los artefactos desde la raíz, inicia el backend con `node apps/api/dist/main.js`, sirve apps/web/dist como contenido estático y dirige /api al backend en el mismo origen. Conserva la base en disco persistente. El despliegue público queda para una fase posterior.

Consulta [arquitectura](docs/ARCHITECTURE.md), [alcance](docs/REQUIREMENTS.md), [datos](docs/DATA_SOURCES.md) y [diseño de algoritmos](docs/ALGORITHMS.md).


## Ubicación de SQLite y pruebas

DATABASE_URL admite file:./nombre.db bajo apps/api/prisma. Si se omite, se usa file:./liquiverde.db. El nombre admite letras ASCII, números, espacios internos, guion y guion bajo, y comienza por letra o número. Las rutas absolutas, los segmentos ascendentes, los nombres de dispositivo reservados y los archivos enlazados se rechazan. En NODE_ENV=test se admite además un subdirectorio test- seguido de seis caracteres alfanuméricos que crea el ejecutor de pruebas. El directorio padre debe ser de confianza.

Después de actualizar desde la base inicial, detén los procesos locales que usen los binarios del proyecto, ejecuta npm.cmd ci y npm.cmd run generate y vuelve a iniciar los servicios. La migración inicial conserva su historial. npm.cmd test gestiona sus bases temporales sin cargar el seed en la base de trabajo.

## Actualizar el catálogo

En una instalación existente, ejecuta `npm.cmd run generate`, `npm.cmd run migrate` y `npm.cmd run seed` antes de reiniciar los servicios. La migración `0002_catalog_details` añade columnas y conserva los registros. El seed actualiza los identificadores de demostración y conserva los demás. `TEST-001` es un código de prueba del arroz de demostración. La búsqueda, paginación y formatos de respuesta se describen en [Arquitectura](docs/ARCHITECTURE.md).

## Uso de IA

Durante el desarrollo de LiquiVerde se utilizaron ChatGPT
y OpenAI Codex como herramientas de asistencia técnica
para la planificación, arquitectura, implementación,
depuración, documentación y pruebas automatizadas.

Los resultados fueron comprobados mediante compilaciones,
pruebas automatizadas y verificaciones funcionales.

El registro detallado de la asistencia recibida se
encuentra en [docs/AI_USAGE.md](docs/AI_USAGE.md).