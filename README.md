# LiquiVerde

LiquiVerde ayuda a planificar compras de alimentos en Chile con un presupuesto en CLP y preferencias de costo, ambiente y sociedad. Calcula cuántos envases hay que comprar para cubrir cada necesidad y muestra el ahorro simulado junto con la evidencia que respalda la comparación.

[Guía de demostración](docs/DEMO.md) · [Matriz de cumplimiento de Grupo Lagos](docs/INTEGRATION_REPORT.md#matriz-de-cumplimiento) · [Integración continua](#pruebas-e-integración-continua)

## Funcionalidades

- Busca y filtra 100 productos simulados. Consulta una ficha por código manual o con cámara. Los códigos comerciales válidos ausentes en SQLite se consultan en Open Food Facts.
- Revisa el scoring y la cobertura de una ficha, compara hasta cuatro productos locales y encuentra sustitutos compatibles con la cantidad solicitada.
- Optimiza una lista con presupuesto, cantidades, prioridades y pesos personalizados. Guarda el resultado en el historial y recupera su lista desde el dashboard.
- Instala la PWA desde un navegador compatible. Tras la precarga, el borrador y el historial siguen accesibles sin conexión. El catálogo, las consultas y los cálculos nuevos requieren la API.

## Stack y arquitectura

React, Vite y TypeScript en `apps/web`. Node.js 24, NestJS, Prisma con libSQL y SQLite en `apps/api`. Jest, Supertest y Vitest cubren lógica, contratos HTTP e interfaz. Nginx sirve la web compilada y reenvía `/api` al backend bajo el mismo origen. En desarrollo, Vite actúa como proxy. El backend valida las solicitudes, lee precios y evidencias de SQLite y consulta Open Food Facts solo cuando corresponde. El navegador guarda el borrador, el comparador y el historial por origen y perfil. [Arquitectura y contratos](docs/ARCHITECTURE.md) · [Persistencia y dashboard](docs/PLANNING.md)

## Ejecutar localmente

### Docker Compose

Se necesita Docker en modo Linux y el complemento Compose. La primera construcción requiere conexión a los registros de imágenes y dependencias. Ejecuta desde la raíz del repositorio.

```sh
docker compose up --build -d --wait --wait-timeout 120
docker compose ps -a
```

Abre [LiquiVerde](http://127.0.0.1:8080) y [Swagger local](http://127.0.0.1:8080/api/docs). El servicio `initialize` termina con código 0 al aplicar las migraciones y completar el catálogo. Para otro puerto, configura `WEB_PORT` antes de arrancar. `docker compose down` detiene la aplicación y conserva SQLite en el volumen del proyecto. [Guía de Compose](docs/DEPLOYMENT.md)

### Node.js y npm

Instala Node.js 24 con npm. Desde una copia nueva, ejecuta en PowerShell.

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run generate
npm.cmd run migrate
npm.cmd run seed
npm.cmd run dev
```

En Linux o macOS usa `cp .env.example .env` y `npm` en lugar de `npm.cmd`. Abre [Vite](http://127.0.0.1:5173). La API usa `127.0.0.1:3000` y [Swagger](http://127.0.0.1:3000/api/docs) está disponible en ese puerto. La consigna privada queda fuera de la instalación.

### Variables de entorno

| Variable | Uso y valor predeterminado |
|---|---|
| `DATABASE_URL` | `file:./liquiverde.db`. Admite `file:./nombre.db` bajo el directorio autorizado. |
| `SQLITE_STORAGE` | `local` usa `apps/api/prisma`. Compose fija `volume` y monta `/app/storage`. |
| `PORT` y `API_HOST` | API local en `127.0.0.1:3000`. `PORT` también configura el proxy de Vite. Compose escucha en `0.0.0.0:3000` en su red interna. |
| `WEB_PORT` | Puerto publicado por Compose en loopback. Predeterminado `8080`. |
| `SWAGGER_ENABLED` | `true` en npm local. El perfil público de Compose fija `false`. |
| `OFF_TIMEOUT_MS` | Espera de Open Food Facts en milisegundos. Predeterminado `4000`, rango 100–15000. |
| `OFF_CONTACT_EMAIL` | Correo público opcional del User-Agent en ejecución npm. La API de Open Food Facts es pública y la consulta prescinde de clave. |

[Plantilla de configuración](.env.example) · [Origen y atribución de datos externos](docs/DATA_SOURCES.md#productos-reportados-por-open-food-facts)

### Migraciones y dataset

Prisma registra `0001_catalog` y `0002_catalog_details` en SQLite. Después de actualizar el código, ejecuta la generación del cliente y las migraciones antes de reiniciar. El seed de desarrollo actualiza los IDs de demostración y conserva otros registros. El inicializador de Compose agrega solo los productos faltantes. `TEST-001` abre el arroz largo de 1 kg del dataset. Los precios y las señales locales se identifican como simulados. [Dataset](data/products.json) · [Fuentes y límites](docs/DATA_SOURCES.md)

## Algoritmos y fórmulas

- **Scoring de sostenibilidad.** El precio unitario se puntúa dentro de su escenario. Las señales simuladas de ambiente y sociedad se multiplican por 100. Con cobertura completa se suman las puntuaciones multiplicadas por sus pesos. Si faltan dimensiones, esa suma se divide por el peso disponible y se informa la cobertura.
- **Mochila multiobjetivo.** Dentro del presupuesto, maximiza primero la prioridad de las necesidades opcionales cubiertas y después la utilidad ponderada de costo, ambiente y sociedad. Los envases se redondean hacia arriba y el costo efectivo multiplica el número de envases por su precio.
- **Sustitución inteligente.** Ordena productos equivalentes para una cantidad concreta según costo efectivo y evidencia comparable. El ranking conserva el peso total como denominador y muestra la cobertura de cada alternativa.

El **ahorro simulado** es el costo original de las necesidades cubiertas menos el costo optimizado. El porcentaje divide ese ahorro por el costo original comparable positivo y multiplica por 100. El gasto evitado por omisiones se informa aparte. Ambiente y sociedad se comparan en puntos. [Fórmulas, ejemplos y pruebas](docs/ALGORITHMS.md) · [Agregados del dashboard](docs/PLANNING.md#historial-y-agregados)

## Pruebas e integración continua

Con las dependencias instaladas y Prisma generado, ejecuta los comandos desde la raíz. El smoke HTTP usa la instancia de Compose ya iniciada. Cambia la URL si configuraste otro puerto.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
node docker/smoke.cjs http://127.0.0.1:8080
```

La revisión de entrega pasó 110 pruebas Jest y 80 Vitest. La prueba de referencia de la mochila contrasta 300 escenarios con una enumeración independiente. GitHub Actions aprobó `e6b74a1`, la revisión publicada de 012. Los cambios documentales de 013 se verificaron en local y esperan publicación autorizada. [Ejecución de CI](https://github.com/mikeduoc/LiquiVerde/actions/runs/46597684420) · [Workflow](.github/workflows/ci.yml) · [Pruebas de navegador](docs/DEMO.md#verificación)

## Capturas reales

![Resultado de una optimización en Edge de escritorio](docs/screenshots/resultado-escritorio.png)

- [Catálogo móvil emulado](docs/screenshots/catalogo-movil.png)
- [Comparador de productos](docs/screenshots/010-comparador-escritorio.png)
- [Dashboard con historial en móvil emulado](docs/screenshots/010-dashboard-movil.png)

[Galería y criterios de interfaz](docs/UI_UX.md#capturas-reales)

## Limitaciones y despliegue

El catálogo de 100 referencias tiene precios y evidencias simulados. Los indicadores se expresan en puntos comparables. El historial y sus agregados representan simulaciones guardadas. La información externa se atribuye a Open Food Facts y su cobertura puede variar. La cámara requiere HTTPS o loopback, y su verificación en Edge usó vídeo sintético. Quedan por comprobar la cámara física y el lanzamiento desde el icono instalado.

La aplicación está verificada en local y preparada para preproducción. El perfil `compose.public.yaml` desactiva Swagger y `docker/Caddyfile` configura HTTPS. La apertura pública requiere revisar los avisos residuales, provisionar el alojamiento con almacenamiento persistente y validar el dominio real. [Despliegue y respaldo](docs/DEPLOYMENT.md#alojamiento-y-perfil-público) · [Auditoría de seguridad](docs/SECURITY.md#auditoría-final-de-012)

## Uso de IA

Codex asistió en la arquitectura, la implementación de los algoritmos y la interfaz, la generación del dataset ficticio, el diagnóstico de errores, las pruebas automatizadas y la preparación de Docker, CI y HTTPS. ImageGen generó la fotografía editorial de portada. Las capturas de esta documentación se tomaron de la aplicación ejecutada en Edge.

La validación incluye compilaciones, pruebas automatizadas, consultas HTTP y verificaciones funcionales de navegador. [Registro de asistencia y verificación por fase](docs/AI_USAGE.md)

## Futuras Mejoras

- Agregar imagenes a catalogos
- Optimizar mas la app
