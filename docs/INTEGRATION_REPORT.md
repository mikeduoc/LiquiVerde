# Integración del núcleo de LiquiVerde

Base da5f7520031b9d4e6ab573f3130c616e1e937af2 en main. La consulta de la rama remota con git ls-remote confirmó el mismo SHA. El documento de Grupo Lagos de seis páginas es la fuente oficial. Los umbrales, la moneda, las reglas de comparabilidad, los datos simulados y los límites de cálculo son decisiones del proyecto.

## Matriz de cumplimiento

| Requisito oficial | Página y clase | Estado | Archivos y endpoints | Evidencia | Límites y pendientes |
|---|---|---|---|---|---|
| Plataforma de retail full-stack y análisis de producto y sostenibilidad | 1, 4 · obligatorio | Implementado | product-view.tsx, catalog.ts, analysis.ts, scoring.ts. GET /api/products/:id y /api/products/:id/analysis | Jest base y scoring. Ficha en Edge | Evidencias simuladas o reportadas y cobertura explícita |
| Obtener productos por código de barras o búsqueda | 1, 4 · obligatorio con dos vías admitidas | Implementado | catalog-view.tsx, product-view.tsx, catalog.ts. GET /api/products y /api/products/barcode/:code/analysis | Nombre y marca en navegador. Casos de código y errores en Jest y Edge | Cámara reservada como extensión. La web es adaptable |
| Generar listas optimizadas por criterios | 1, 4 · obligatorio | Implementado | shopping.tsx, shopping.ts, shopping-model.ts, knapsack.ts. POST /api/shopping-lists/optimize | HTTP, navegador, 300 instancias exhaustivas | Un producto por necesidad, envases enteros, límites explícitos |
| Ahorro e impacto | 1 y 5 · bonus. 4 · entregable funcional | Implementado según la interpretación conservadora de la p. 4 | shopping-model.ts y shopping.tsx. POST /api/shopping-lists/optimize | Ahorro firmado, omisión, comparación entre necesidades cubiertas e indicadores en Jest y Edge | Impacto en puntos comparables, sin factores de emisión. Precios simulados |
| Sustitución inteligente | 1 · bonus. 4 · algoritmo elegible | Implementado | substitution.ts, substitution-ranking.ts, substitution.tsx. GET /api/products/:id/substitutes | Orden, elegibilidad y procedencia en Jest. Reemplazo explícito en Edge | Comparabilidad culinaria y evidencia parcial. Aptitud dietaria sin verificar |
| Dashboard de ahorros e impacto | 1 · bonus | Pendiente | — | — | Requiere persistencia para un historial fiel |
| Comparador de productos y alternativas | 1 · bonus | Comparación de sustitutos disponible. Comparador independiente pendiente | substitution.tsx y GET /api/products/:id/substitutes | Edge y suite de sustitución | Alcance actual por necesidad con producto original |
| Mapa y optimización de rutas | 1, 4 · bonus | Pendiente | — | — | Requiere ubicaciones, disponibilidad, costos de viaje y origen verificable |
| Planificación temporal y recompensas | 4 · bonus | Pendiente | — | — | Modelos y datos propios por definir |
| Frontend, backend y almacenamiento dentro de opciones permitidas | 2 · obligatorio | Implementado | apps/web, apps/api, esquema Prisma y lockfile | npm ci, builds y SQLite aislado | React + Vite, NestJS y SQLite son opciones elegidas |
| APIs públicas para fuentes externas a elección | 3 · criterio tecnológico y proveedores sugeridos | Open Food Facts integrado | open-food-facts.ts y GET /api/products/barcode/:code/analysis | Jest y Edge con mocks. Lecturas reales en 004 staging y 005 producción | Cobertura variable. Catálogo y optimización funcionan sin el proveedor |
| Al menos dos de tres algoritmos | 4 · obligatorio como conjunto | Mochila, scoring y sustitución implementados | knapsack.ts, scoring.ts, substitution-ranking.ts y endpoints respectivos | Suites de dominio, integración y navegador | Cada motor documenta denominadores, comparabilidad y límites |
| Repositorio GitHub/GitLab, código fuente, README y dataset | 4 · entregable obligatorio | GitHub y entregables presentes en la base remota. Correcciones 008 verificadas en el árbol local | README.md, data/products.json, apps, docs | SHA remoto más instalación limpia y seed | La publicación de las correcciones 008 requiere autorización |
| README con ejecución local, despliegue, variables, APIs, algoritmos y uso de IA | 4 · obligatorio | Disponible | README.md, .env.example, ALGORITHMS.md, AI_USAGE.md | Ejecución local reproducida de extremo a extremo | Instrucciones de artefactos y proxy para futuro despliegue. Alojamiento real es bonus |
| Aplicación clara, algoritmos correctos, estructura, errores y documentación | 5 · evaluación del núcleo | Verificado funcionalmente | Vistas React, módulos Nest, suites y documentos | Pruebas, código revisado, Edge y copias de SQLite | 50 % funcionalidad, 30 % algoritmos, 20 % calidad. La calificación corresponde a Grupo Lagos |
| Docker y Compose, alojamiento gratuito/cloud, PWA, pruebas y extras | 2 y 5 · bonus | Pruebas disponibles. Resto pendiente | apps/api/test, apps/web/src/*.test.ts y apps/web/test/browser.cjs | Suites sin internet y flujo Edge | +10 % figura como bloque. La rúbrica no asigna porcentajes por bonus |
| Priorizar optimización, datos realistas, fórmulas y UX sencilla | 6 · recomendaciones | Aplicadas | Dataset, ALGORITHMS.md y UI_UX.md | Escenarios reproducibles, procedencia y vistas | Las señales simuladas no acreditan sostenibilidad comercial |

## Arquitectura y consistencia

React conserva estado de navegación y valida respuestas del backend. Nest valida entrada y separa acceso al catálogo y orquestación de los motores puros. Prisma usa SQLite con migraciones versionadas. Open Food Facts opera por separado con caché, límites y timeout. El listado local y ambos motores de compra se ejecutan sin datos remotos.

El cálculo de envases, excedentes, precio efectivo y compatibilidad de compra es compartido entre mochila y sustitución. El scoring individual económico compara precio unitario en un escenario. La sustitución compara costo efectivo por necesidad y cobertura por pares. La mochila usa presupuesto compartido y prioriza necesidades opcionales antes de la utilidad. Puede elegir una opción distinta del primer sustituto si cambia el presupuesto o existen otras necesidades. El umbral 70 % gobierna elegibilidad del ranking y no convierte una compra en inviable. En todos los casos la falta de evidencia se conserva como desconocida. Puntos del modelo y emisiones son magnitudes distintas.

## Defectos comprobados y correcciones

| Defecto | Reproducción | Corrección y regresión |
|---|---|---|
| Un error de catálogo podía ocultar una carga posterior válida al volver a la vista | Edge inyectó una respuesta con items mal formado, salió y reingresó al catálogo. Antes del cambio la prueba expiró esperando 100 productos | CatalogView descarta la respuesta obsoleta y borra el indicador de error al recibir éxito. Edge verificó recuperación y una respuesta demorada que llega después de una búsqueda válida |
| La mochila podía considerar leche declarada sin lactosa cuando el ranking individual la excluía | Prueba con dos leches del mismo grupo y distinto texto de lactosa. Antes del cambio la mochila incluía ambas | La elegibilidad comparte el mismo filtro en shopping-model.ts. El filtro solo separa declaraciones explícitas y no acredita aptitud dietaria. El test conserva también el resultado de los 300 escenarios del motor |
| Swagger omitía los esquemas de salud y análisis por ID, y agrupaba resultados factibles e inviables como campos opcionales | Se inspeccionaron los decoradores y las respuestas reales. La primera prueba de los nueve esquemas en la copia aislada detectó también la omisión en análisis por ID | Salud describe process, los dos métodos de análisis declaran su esquema explícitamente y optimización usa oneOf con campos obligatorios por estado. Prueba de documento para las nueve rutas y comprobación del límite HTTP 413 |

## Verificación funcional y de instalación

- Entorno de laboratorio en Windows con Node 24.22.3 y npm 11.19.1. Se copiaron 84 archivos entregables del árbol local sobre el SHA indicado, incluidas las correcciones y pruebas 008. Se excluyeron Git, dependencias, compilados, la base de trabajo, el entorno privado y las referencias. Las mediciones y resultados se agregaron al informe después de preparar la copia.
- En la segunda copia pasaron `npm ci`, configuración con `.env.example`, generación de Prisma, ambas migraciones, dos ejecuciones del seed, ambos builds, ESLint y 146 pruebas. La base de partida tenía 144 pruebas aprobadas. El resultado final fue 97 en Jest y 49 en Vitest. La prueba de la mochila sigue contrastando 300 escenarios reproducibles con una enumeración exhaustiva independiente.
- El comando `npm run dev` del README inició Nest y Vite en la misma copia. Se usó un puerto de API alternativo mediante `PORT` porque 3000 estaba ocupado. Vite sirvió la portada en 5173 y el proxy devolvió los mismos 20 resultados del catálogo que la conexión directa. Tras cerrar los procesos de la fase se comprobó que sus dos puertos dejaron de responder.
- La lectura directa de SQLite verificó 100 productos en diez categorías, 100 precios, 200 registros de evidencia con 119 valores conocidos, dos migraciones terminadas e integridad correcta. El seed mantuvo los conteos al repetirse. En la misma copia se añadió un registro testigo y se conservó al ejecutar migraciones y seed nuevamente. El archivo de trabajo conserva su SHA-256 anterior.
- Edge inició frontend y API reales en loopback. Verificó Inicio, búsquedas por nombre y marca, filtro, orden, paginación, ficha y recarga, análisis y sustitutos, cantidades, obligatoriedad, presupuesto, preferencias, optimización, ahorro e indicadores, reemplazo, nueva optimización y conservación del borrador al navegar. Contrastó IDs, importes, puntuaciones, indicadores y selecciones con respuestas HTTP independientes.
- Las comprobaciones de borde se repartieron entre HTTP, dominio y navegador. Cubren catálogo vacío, producto y código desconocidos, código y cantidades inválidos, presupuesto inválido, insuficiente o cero, lista vacía, duplicados, unidades incompatibles, evidencia desconocida, cobertura insuficiente, ausencia de sustitutos, ahorro negativo, omisión opcional, respuesta inválida u obsoleta y límites de cálculo. Swagger verifica las nueve operaciones de negocio y salud. El proveedor externo se simuló para respuestas controladas en esta fase. Las consultas reales de fases anteriores están registradas en DATA_SOURCES.md.
- Edge completó 30 combinaciones de cinco vistas y seis resoluciones emuladas: 360×800, 390×844, 768×1024, 1024×768, 1366×768 y 1920×1080. Verificó ausencia de desbordamiento global, etiquetas, foco de teclado y movimiento reducido. El contraste de cinco combinaciones de portada y navegación varió entre 8,32:1 y 11,28:1. Quedan fuera de la comprobación los dispositivos físicos y una auditoría integral de accesibilidad.

## Mediciones locales

Las mediciones usan 5 calentamientos y 40 repeticiones por caso, en Windows y con datos locales. Los casos HTTP incluyen la lectura del JSON. Los tiempos describen esa sesión de laboratorio.

| Operación | Mediana (ms) | p95 (ms) |
|---|---:|---:|
| Catálogo con 20 resultados | 2,39 | 3,03 |
| Análisis local por ID | 1,81 | 2,26 |
| Sustitutos para 1 kg | 2,22 | 3,03 |
| Optimización HTTP de 1 necesidad | 2,31 | 2,90 |
| Optimización HTTP de 12 necesidades | 5,06 | 6,14 |
| Motor puro con 30 grupos y 10 alternativas por grupo | 1,06 | 1,18 |

El caso de 12 necesidades cubrió las 12 y evaluó 310 transiciones, con costo simulado de 67.970 CLP. El build de Vite produjo 268,44 kB de JavaScript (82,94 kB gzip), 16,10 kB de CSS (4,34 kB gzip) y una fotografía de 345,02 kB.

## Seguridad

Vite conserva fs.strict, su raíz acotada y exclusiones verificadas con archivos ficticios. API y Vite escuchan en loopback. Open Food Facts limita el cuerpo, las consultas y el tiempo de espera. El optimizador limita tamaño de entrada, presupuesto, alternativas, transiciones y estados. SQLite valida rutas y evita operaciones destructivas. Las referencias privadas, .env, bases y builds son ignorados.

npm audit registró 21 entradas, 18 moderadas y 3 altas. Con --omit=dev quedan effect, @prisma/config y prisma, procedentes de un aviso. Prisma 7.10.1 fija effect 3.20.0 y el cliente declara la CLI como peer opcional. La revisión no encontró esquemas de Effect construidos a partir de peticiones en los controladores. La severidad y la presencia en el árbol de producción justifican una revisión de distribución antes de publicar y comprobar si una actualización compatible elimina la cadena. Las 18 entradas de desarrollo se relacionan con glob y minimatch transitivos de Jest. Revisar sus versiones antes de ejecutar pruebas con patrones o configuraciones ajenos. El informe no acredita seguridad de un despliegue público. [Effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw) · [glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) · [minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249)

## Propuesta de fases restantes

| Elemento | Clasificación y valor | Complejidad, dependencias y datos | Riesgo | Prioridad |
|---|---|---|---|---|
| Entrega reproducible y documentación | Obligatorio p. 4. Alto para evaluación y para quien instala | Baja. Comandos y dataset disponibles | Diferencias de entorno | 1 |
| Docker | Bonus pp. 2 y 5. Alto para evaluación y repetición local | Media. Imagen Node, build estático, API y volumen. Sin datos nuevos | Binarios, permisos y persistencia SQLite | 2 |
| Docker Compose | Bonus p. 2. Alto para experiencia de instalación | Baja tras Docker. Servicios, puerto y volumen | Borrar volumen por error o publicar puertos por defecto | 2 |
| GitHub Actions | Decisión técnica que respalda bonus de pruebas p. 5. Alto para calidad | Baja. Node 24, lockfile y pruebas offline | Permisos del runner y dependencia de red para instalación | 2 |
| Comparador avanzado | Bonus p. 1. Alto para experiencia y evaluación | Media. Catálogo, sustitución y evidencia comparable ya disponibles | Confundir puntuación parcial o costo unitario con costo final | 3 |
| Persistencia de listas | Decisión técnica. Valor alto para el usuario | Media. Modelo de listas, operación local y política de datos | Identidad, privacidad y actualización de precios | 4 |
| Historial de optimizaciones | Decisión técnica. Alto como soporte de dashboard | Media. Persistencia e instantáneas de precios y elecciones | Comparaciones históricas sin escenario equivalente | 4 |
| Dashboard | Bonus p. 1. Valor de evaluación y seguimiento | Media tras historial. Datos simulados listos para demo, sin transacciones reales | Presentar ahorros simulados como observados | 5 |
| Cámara | Extensión de bonus práctico de UX. La búsqueda ya cubre la alternativa oficial de p. 1 | Media. Permisos, HTTPS, lector y dispositivos físicos | Compatibilidad, privacidad y permisos | 5 |
| PWA | Bonus p. 2. Valor móvil medio | Media. HTTPS, manifiesto, política de caché | Caché obsoleta de catálogo y precios | 6 |
| Mapa | Bonus p. 1. Valor potencial alto | Alta. Ubicaciones y disponibilidad de tiendas verificadas no disponibles | Cuotas de mapas y privacidad de ubicación | 7 |
| Rutas | Bonus pp. 1 y 4. Valor potencial alto | Alta. Mapa, matriz de desplazamiento y precios por tienda | Optimización basada en datos de disponibilidad incompletos | 7 |
| Despliegue público | Bonus pp. 2 y 5. Valor alto para evaluación | Media. Build estático, proxy HTTPS, disco persistente y verificación de dependencias | Exposición, abuso de cuotas y pérdida de SQLite en disco efímero | Después de empaquetado y revisión de seguridad |

## Cierre de fase

Se verificaron el núcleo funcional, los tres algoritmos, las regresiones, los contratos HTTP, la instalación aislada y la integridad de SQLite. La matriz identifica la publicación de estas correcciones como el pendiente de entrega. El despliegue público queda sujeto a una revisión de las dependencias de producción. El primer paso recomendado es preparar la entrega reproducible y confirmar su revisión antes de avanzar a Docker, Compose y CI.

Se crearon este informe y las comprobaciones de regresión dentro de las suites existentes. Se modificaron README.md, docs/REQUIREMENTS.md, docs/ARCHITECTURE.md y docs/AI_USAGE.md. Los cambios de API están en apps/api/src/{analysis,app,shopping-model,shopping,substitution-ranking,substitution}.ts y las pruebas en apps/api/test/{base,substitution}.test.cjs. Los cambios de frontend están en apps/web/src/catalog-view.tsx y apps/web/test/browser.cjs.

Git conserva HEAD en main y la referencia origin/main en el SHA de partida, con 0 commits por delante y 0 por detrás. El árbol local contiene 14 archivos modificados y este informe nuevo. `git diff --check` terminó sin incidencias. La asistencia de Codex está registrada en [AI_USAGE.md](AI_USAGE.md).
