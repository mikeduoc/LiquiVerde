# Arquitectura de LiquiVerde

npm workspaces mantiene dos aplicaciones y un solo lockfile. React y Vite sirven el frontend en español. Un cliente fetch consulta la API bajo el mismo origen, mediante Vite en desarrollo y Nginx en Compose. NestJS compone los módulos de catálogo, base de datos, análisis, Open Food Facts, optimización, sustitución y comparador. GET /api/health verifica la respuesta del proceso. GET /api/products consulta productos y sus relaciones mediante Prisma. Swagger describe las diez operaciones en /api/docs en el perfil local.

Product identifica el envase. PriceObservation conserva precio en CLP y procedencia. SustainabilityEvidence conserva dimensión, valor nullable y procedencia. Las relaciones son de uno a muchos. SQLite simplifica la reproducción local y el seed usa una transacción.

Se eligió Prisma 7 con cliente y adaptador libSQL de idéntica versión para utilizar SQLite local con Nest CommonJS y decoradores TypeScript. Jest ejecuta el backend compilado y Supertest comprueba HTTP con base temporal. El frontend usa ESM y Vitest. Los manifiestos fijan versiones exactas y package-lock.json fija las transitivas. El directorio references es privado y prescindible para ejecutar la aplicación.

La demostración escucha en loopback. El proyecto se verificó con npm en Windows y con Compose sobre Linux. El perfil de preproducción incorpora Caddy y desactiva Swagger. Su validación de HTTPS se realizó en loopback con una CA de ensayo. [Despliegue y límites](DEPLOYMENT.md#alojamiento-y-perfil-público)

## Versiones directas verificadas

- liquiverde — @types/node 24.10.1, concurrently 9.2.5, eslint 10.16.0, typescript 5.9.3, typescript-eslint 8.74.0
- @liquiverde/api — @nestjs/common 11.2.12, @nestjs/core 11.2.12, @nestjs/platform-express 11.2.12, @nestjs/swagger 11.4.8, @prisma/adapter-libsql 7.10.1, @prisma/client 7.10.1, dotenv 17.2.3, reflect-metadata 0.2.2, rxjs 7.8.2, jest 30.5.2, prisma 7.10.1, supertest 7.3.2, ts-node 10.9.2
- @liquiverde/web — react 19.3.1, react-dom 19.3.1, zxing-wasm 3.1.8, @types/react 19.2.7, @types/react-dom 19.2.3, vite 7.3.8, vitest 4.1.12

## Seguridad y verificación en Windows

Vite sirve el frontend y las dependencias compartidas con fs.strict, escucha en loopback, desactiva CORS y el directorio público, y excluye referencias, archivos de entorno, claves, archivos SQLite y auxiliares. Vitest verifica cinco archivos ficticios y la carga de React DOM. El cliente comprueba la estructura de salud, productos, precios y evidencia antes de renderizar.

La configuración de SQLite se comparte entre Prisma CLI, el adaptador y la preparación del archivo. La CLI recibe una ruta de archivo absoluta derivada del contrato indicado en el README. La preparación abre en modo de adición. Jest crea un directorio propio, cierra Nest y Prisma, restaura el entorno y elimina el directorio después de terminar el proceso de pruebas, lo que permite liberar los handles nativos de Windows.

En la auditoría 002.2, la versión máxima publicada de Prisma 6 fijaba deepmerge-ts 7.1.5 y effect 3.21.0. Se verificó 7.10.1 en copia temporal con Node 24, CommonJS y Nest. deepmerge-ts pasa a 8.0.2. @prisma/config sigue fijando effect 3.20.0, anterior a la corrección 3.22.1. El riesgo identificado afecta validación de esquemas de la herramienta de configuración. Ningún controlador recibe dichos esquemas.

Jest 30.5.2 era la última versión estable consultada. La cadena de cobertura mantiene test-exclude 7 y copias afectadas de glob y minimatch. test-exclude 8 tampoco resuelve por sí solo minimatch y está fuera del rango que solicita babel-plugin-istanbul. Se conserva Jest sin degradación ni overrides. Revisar los paquetes padres antes de incorporar CI con entradas externas.

En 002.2 npm audit pasó de 22 a 21 entradas (18 moderadas y 3 altas) y se aprobaron 17 pruebas Jest y 10 Vitest. Los avisos originales son GHSA-ggr8-5vv4-36mx, GHSA-7589-6fvf-x4pw, GHSA-3g3m-2fjr-6pw4 y GHSA-g3hv-75wg-m249. La revisión posterior distingue las dependencias de desarrollo, inicialización y runtime. [Auditoría y riesgos residuales](SECURITY.md#auditoría-final-de-012)

## Catálogo local

La migración 0002 añade categoría, descripción, código opcional único y claves de búsqueda a Product. PriceObservation gana la fecha ISO del precio. Las columnas nuevas permiten null para conservar filas anteriores a la migración. El seed carga la nueva metadata de los seis identificadores originales y los 94 adicionales. La categoría es una clave de una taxonomía fija. El grupo conserva las equivalencias según tipo de producto y dimensión de medida.

| Ruta | Contrato |
|---|---|
| GET /api/products | Responde con items, page, pageSize y total. q busca una subcadena en nombre o marca. category usa un ID del catálogo. page admite 1–10000 y pageSize 1–50, con valores predeterminados 1 y 20. sort acepta name-asc o name-desc. SQLite ordena por nombre y desempata por ID ascendente. |
| GET /api/products/:id | Devuelve envase, grupo, descripción, observaciones de precio y evidencias con clasificación y procedencia. |
| GET /api/products/barcode/:code | Busca un código local, admite códigos de prueba TEST-NNN y formatos numéricos de 8, 12, 13 o 14 dígitos. |
| GET /api/categories | Devuelve los diez pares id y name de la taxonomía. |
| GET /api/health | Informa del estado del proceso. |

La búsqueda admite hasta 80 caracteres y preserva los acentos. El seed guarda claves NFC en minúsculas para comparar el catálogo sin distinguir mayúsculas. En las filas antiguas sin claves se usa la comparación de SQLite, que distingue el caso fuera de ASCII. Se rechazan caracteres de control, porcentajes, guiones bajos y barras invertidas en q. Una página fuera del resultado devuelve items vacío y el total. Las entradas inválidas reciben 400 y los detalles o códigos válidos ausentes reciben 404. Swagger documenta estos contratos en /api/docs.

Jest cubre consulta SQLite, validación, idempotencia y endpoints con bases aisladas. Vitest conserva los controles de acceso de Vite y valida los contratos consumidos por React. Las alertas npm de la fase anterior permanecen en el árbol de Prisma y en las dependencias de desarrollo de Jest.

## Análisis y Open Food Facts

AnalysisModule consulta SQLite mediante DatabaseModule y, para códigos comerciales ausentes, llama al cliente de OpenFoodFactsModule. El análisis vive en rutas nuevas para preservar las formas de respuesta del catálogo. El contrato devuelve origin, classification, product y analysis. Un producto externo se identifica por su código y conserva sus atributos, origen común, fecha y método de consulta, campo de origen y disponibilidad por atributo. Los resultados externos quedan en memoria y separados del catálogo.

- GET /api/products/:id/analysis consulta un identificador de SQLite.
- GET /api/products/barcode/:code/analysis consulta primero en SQLite. TEST-NNN solo se resuelve localmente. Para códigos comerciales se admiten GTIN-8, 12, 13 y 14 con dígito de control. Se recortan espacios externos, se conservan ceros iniciales al enviar y se usa relleno a 14 dígitos al comparar representaciones equivalentes.
- Ambas rutas admiten economic, environmental y social como decimales entre 0 y 1 si se envían los tres. Los parámetros inválidos reciben 400 y los productos inexistentes, 404. La cuota local o HTTP 429 externo se traduce a 429. HTTP 503 externo, otros fallos de proveedor, datos inválidos, timeout y fallos de red se traducen a 503.

El cliente fija el host HTTPS y solicita solo los campos utilizados. Rechaza redirecciones y cuerpos mayores a 64 KiB. Envía un User-Agent con contacto configurable. Se limita a 12 lecturas por minuto por proceso frente a las 15 por minuto y por IP que documenta el proveedor. Si varias instancias comparten una IP necesitarán coordinación. La caché LRU contiene hasta 128 entradas. Los aciertos expiran en 10 minutos y los 404 en 1 minuto. Las solicitudes simultáneas del mismo GTIN comparten una Promesa. No hay reintentos automáticos. Ante 429 o 503 se usa Retry-After hasta 5 minutos o 60 segundos si falta o es inválido.

Se eligió v3.6 para la lectura por código. El endpoint de búsqueda v2 consultado documenta filtros. La búsqueda textual permanece local. Las pruebas Jest simulan el transporte y los estados del proveedor. Vitest conserva la prueba de protección de Vite y valida los contratos HTTP. [Documentación de API](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) · [Lectura de producto](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v3/products/get-api-v3-product-code/) · [Búsqueda v2](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v2/search/get-search/)

## Optimización de listas

ShoppingModule valida la solicitud y carga los productos originales y sus equivalentes en una transacción Prisma de lectura. La consulta por equivalentes se agrupa en una segunda lectura. ShoppingModel construye las alternativas y reconstruye los indicadores a partir de las compras que devuelve Knapsack. El motor opera con estructuras en memoria y funciones puras. El flujo usa SQLite y funciona sin Open Food Facts.

POST /api/shopping-lists/optimize recibe budget, needs y weights opcionales. Cada necesidad incluye productId, quantity, unit, required, allowAlternatives y priority opcional entre 1 y 1000. Si se envían pesos deben indicarse los tres. La respuesta lines conserva la solicitud, la compra original y la seleccionada sin guardar listas en la base. Una respuesta factible incluye IDs cubiertos y omitidos, objetivos, costos, ahorro, cobertura y diagnósticos. Una respuesta inviable incluye motivos, IDs sin alternativa y mínimo obligatorio si puede calcularse. Las dos usan HTTP 200. HTTP 400 indica entrada inválida, HTTP 404 indica producto original ausente y HTTP 422 que se excede un límite de alternativas o cómputo exacto. El límite global de cuerpo JSON del parser Express es 100 KiB y el contrato limita el contenido a 30 líneas y propiedades explícitas. Swagger expone los contratos en /api/docs.

React construye la solicitud con cantidades, preferencias y permiso de alternativas. Valida la respuesta antes de mostrar el resultado. El flujo se comprobó con Jest y Vitest sin internet y con Edge local sobre NestJS, Vite y la SQLite de demostración.

## Sustitución individual

SubstitutionModule lee el producto y sus pares de SQLite en una transacción. Reutiliza la proyección de catálogo, el cálculo de compra y las reglas de escenario y evidencia de la mochila. La validación de pesos por consulta se comparte con el análisis. El motor puro calcula la clasificación completa y las menciones destacadas. Después, el controlador devuelve hasta limit alternativas y las distribuye entre recommended e insufficient. Los destacados abarcan el conjunto completo y pueden referir a una alternativa fuera del límite visible.

GET /api/products/:id/substitutes acepta quantity y unit juntos. Si se omiten se toma un envase original. economic, environmental y social se pueden omitir o enviar juntos. limit admite enteros entre 1 y 50 y por defecto es 10. Una entrada inválida devuelve 400, un ID local ausente devuelve 404 y una evaluación sin referencia o sin candidatos devuelve 200 con listas vacías y reason. Swagger documenta los parámetros y la respuesta.

La respuesta conserva el original, la solicitud, pesos, metodología, rango de costos, cobertura y explicaciones. React valida la respuesta antes de mostrarla. Al elegir un sustituto, la lista conserva la cantidad solicitada, no el excedente. Un reemplazo conserva el carácter obligatorio, la prioridad y el permiso previo de alternativas. Si cambió la cantidad o unidad, o hay un segundo producto del mismo grupo, se devuelve un error en la interfaz y la lista permanece intacta.

La verificación en Windows obtuvo 95 pruebas Jest y 42 Vitest. Incluyó las 112 anteriores, las 25 nuevas y la prueba que contrasta 300 instancias de la mochila. Edge verificó el perfil Sostenible, la separación por cobertura, el rechazo de un reemplazo con cantidad obsoleta y el reemplazo explícito seguido de optimización.

## Frontend en la fase 007

main.tsx mantiene el borrador e integra el estado de categorías y navegación. routes.ts interpreta el fragmento. layout.tsx define la navegación y el enlace de salto. home.tsx, catalog-view.tsx y product-view.tsx separan portada, catálogo y ficha/consulta. shopping.tsx y substitution.tsx conservan los clientes validados y presentan sus resultados. ui.tsx define iconos, formatos, etiquetas y avisos, y Preferences se comparte entre ambos formularios.

Catálogo y lista conservan estado al navegar. Los cambios de filtro y de ficha abortan consultas anteriores e ignoran respuestas obsoletas. Las consultas de productos en la vista conservan la validación HTTP y acceden directamente al catálogo. Los indicadores de portada leen el total del catálogo y las categorías de la API. La ruta con fragmento permite recargar fichas sin exigir un fallback del servidor estático.

El rediseño usa CSS nativo e iconos propios sin paquetes adicionales. El frontend sigue comunicándose con la API por el mismo proxy local. La prueba browser.cjs usa Edge mediante CDP, el catálogo y los algoritmos en SQLite y respuestas controladas para los estados externos.

En 008, la mochila y la sustitución comparten el filtro de declaraciones explícitas de ausencia de lactosa en shopping-model.ts. Swagger distingue los dos resultados de optimización usando oneOf y documenta la respuesta de salud. La vista de catálogo limpia el error previo cuando una nueva carga tiene éxito. La verificación y las limitaciones constan en [el informe de integración](INTEGRATION_REPORT.md).

En 009, Nginx sirve el build estático y reenvía /api al servicio Nest de la red Compose. El servicio initialize aplica las migraciones y carga únicamente productos del dataset que falten. Nest arranca tras la salida correcta de initialize. Su healthcheck consulta SQLite por el catálogo y Nginx arranca tras esa comprobación. Ambos servicios de SQLite usan un volumen nombrado en /app/storage. El esquema y las migraciones pertenecen a la imagen de inicialización y quedan fuera del montaje. [Guía de entrega](DEPLOYMENT.md)

En 010, Comparador reúne la cotización de un GET acotado y el análisis existente por ID. Nest resuelve equivalencia, compra en envases enteros y destacados usando las reglas de los motores de compra. El módulo de almacenamiento de React valida borrador, selección e historial por separado. Dashboard agrega las instantáneas guardadas y Mi lista contrasta el borrador con la solicitud del último cálculo. La API y SQLite conservan el control de los precios y el catálogo. [Contratos y persistencia](PLANNING.md)

Desde 011, la consulta por código activa la cámara a petición del usuario. BarcodeDetector y ZXing-WASM decodifican en el navegador. La API recibe el código al confirmar la consulta. El service worker precarga recursos estáticos versionados y la PWA usa el borrador y el historial del navegador sin conexión. El catálogo y los cálculos nuevos siguen dependiendo de la API. [Cámara y PWA](DEPLOYMENT.md#cámara-y-pwa)
