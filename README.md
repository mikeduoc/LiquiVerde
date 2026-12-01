# LiquiVerde

Catálogo local de 100 alimentos simulados para Chile, consultado desde SQLite. La web permite buscar por nombre o marca, filtrar por categoría, paginar y consultar detalles por identificador o por código leído con la cámara o ingresado manualmente. La ficha muestra puntuaciones de sostenibilidad y cobertura. Los códigos comerciales válidos ausentes en SQLite se consultan bajo demanda en Open Food Facts. La lista de compras optimiza envases enteros bajo un presupuesto y compara el gasto y la evidencia de las necesidades cubiertas.

## Ejecutar LiquiVerde

### Opción con Docker Compose

Con Docker funcionando en modo Linux y el complemento Compose, ejecuta desde la raíz:

```text
docker compose up --build -d
docker compose ps -a
```

Abre http://127.0.0.1:8080 cuando web y API figuren saludables y `initialize` haya terminado con código 0. Swagger está en http://127.0.0.1:8080/api/docs. Si Docker Desktop rechaza 8080, ejecuta `$env:WEB_PORT = '18092'` en PowerShell, repite el arranque y abre http://127.0.0.1:18092. Para detener los servicios y conservar SQLite, ejecuta `docker compose down`. La primera construcción descarga las imágenes y las dependencias. [Guía de Docker y CI](docs/DEPLOYMENT.md)

### Opción con Node.js y npm en PowerShell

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

DATABASE_URL selecciona un nombre de archivo SQLite bajo el directorio autorizado. `SQLITE_STORAGE=local` usa apps/api/prisma y Compose fija `volume` para usar /app/storage. `PORT` configura la API y el proxy de desarrollo. `API_HOST` acepta 127.0.0.1, valor local predeterminado, o 0.0.0.0, usado expresamente por Compose en su red de servicios. El catálogo y las pruebas funcionan con datos locales. La consulta externa solo requiere conexión a internet y no usa claves. `OFF_TIMEOUT_MS` configura el timeout (4000 ms por defecto, 100–15000). `OFF_CONTACT_EMAIL` admite un correo público de contacto opcional para la ejecución con npm.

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

Durante el desarrollo de LiquiVerde se utilizo
Codex como herramienta de asistencia técnica
para la arquitectura, implementación,
depuración y pruebas automatizadas.

Los resultados fueron comprobados mediante compilaciones,
pruebas automatizadas y verificaciones funcionales.

## Análisis y consulta externa

En instalaciones existentes basta reiniciar API y web con el código nuevo. El análisis reutiliza el catálogo migrado en la fase anterior. Usa `TEST-001` para comprobar la ficha local sin internet.

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/products/demo-01/analysis
Invoke-RestMethod 'http://127.0.0.1:3000/api/products/barcode/TEST-001/analysis?economic=0.5&environmental=0.35&social=0.15'
```

Los resultados de Open Food Facts se atribuyen y muestran como reportados. En [Fuentes de datos](docs/DATA_SOURCES.md) consta su licencia y en [Algoritmos](docs/ALGORITHMS.md) se describe el cálculo y el significado de la cobertura.

## Cámara e instalación

En **Consultar código**, pulsa **Activar cámara** y centra el código del envase. Al leerlo se cierra la cámara, se conserva el código como texto y puedes confirmarlo con **Consultar código**. La consulta manual sigue disponible. La cámara requiere HTTPS o un contexto local seguro como `localhost` o `127.0.0.1`. Una IP de red local por HTTP en otro dispositivo generalmente requiere HTTPS para usar la cámara.

En la compilación de producción, usa la opción de instalación del navegador cuando esté disponible. Tras una primera visita en línea y con la precarga completa, puedes reabrir la aplicación para consultar el borrador y el historial guardado sin conexión. El catálogo, análisis y nuevas optimizaciones necesitan el servidor. El historial conserva sus resultados como simulaciones guardadas. [Cámara y PWA en Docker](docs/DEPLOYMENT.md#cámara-y-pwa)

## Optimizar una lista

Desde el catálogo, agrega productos y ajusta las cantidades, prioridades opcionales y permisos de sustitución. Indica el presupuesto y elige Ahorro, Equilibrado o Sostenible. También puedes editar los tres pesos. Consolida las cantidades de productos de un mismo grupo de equivalencia. El navegador conserva el borrador, el presupuesto y las preferencias por origen. La API usa precios de SQLite.

```powershell
$body = @{
  budget = 1500
  needs = @(@{
    productId = 'demo-01'
    quantity = 1
    unit = 'kg'
    required = $true
    allowAlternatives = $true
  })
} | ConvertTo-Json -Depth 4
Invoke-RestMethod http://127.0.0.1:3000/api/shopping-lists/optimize -Method Post -ContentType 'application/json' -Body $body
```

El ejemplo usa precios simulados. Consulta [Algoritmos](docs/ALGORITHMS.md) para las reglas de exactitud, ahorro y cobertura y [Arquitectura](docs/ARCHITECTURE.md) para los límites de la API.

## Buscar sustitutos

Abre un producto local para consultar alternativas en su ficha. Indica cantidad, unidad y preferencias y pulsa «Buscar alternativas». La ficha distingue las opciones con evidencia suficiente de las que solo pueden evaluarse parcialmente. Puedes agregar una alternativa o reemplazar explícitamente la necesidad original. La lista conserva la cantidad solicitada.

```powershell
Invoke-RestMethod 'http://127.0.0.1:3000/api/products/demo-01/substitutes?quantity=1&unit=kg&limit=1'
```

Los costos y las señales son simulados. Consulta las reglas en [Algoritmos](docs/ALGORITHMS.md).

## Navegación y verificación visual

La navegación usa rutas con fragmento, como `/#/catalogo`, `/#/producto/demo-01`, `/#/codigo` y `/#/lista`. Se pueden recargar directamente sin reglas especiales de reescritura. El borrador, las preferencias de optimización y el último cálculo se conservan al navegar durante la sesión de la pestaña. Al recargar se inicia un borrador nuevo.

Para repetir el flujo y generar las capturas, usa Edge y la base de demostración cargada. El script arranca servidores propios en puertos libres y los cierra al terminar. Puedes configurar `LIQUIVERDE_EDGE` si el ejecutable está en otra ruta.

```powershell
npm.cmd run build -w @liquiverde/api
node apps/web/test/browser.cjs
```

Consulta [decisiones de interfaz y capturas](docs/UI_UX.md).

## Estado de integración

Usa **Comparador** para revisar hasta cuatro productos locales y distinguir el precio por envase, el unitario y el costo efectivo. Después de optimizar, usa **Guardar optimización** para que el resultado aparezca en **Dashboard**. El historial y los indicadores corresponden a simulaciones guardadas en el navegador. [Comparador y planificación local](docs/PLANNING.md)

La [matriz y el informe de integración](docs/INTEGRATION_REPORT.md) reúnen requisitos oficiales, regresiones, seguridad y prioridades de entrega. Para ejecutar el flujo de navegador sin regenerar capturas, usa `$env:LIQUIVERDE_SKIP_SCREENSHOTS='1'` antes del comando de Edge. La instalación inicial requiere acceso al registro npm. Las pruebas de las funciones existentes usan SQLite local y respuestas externas simuladas.
