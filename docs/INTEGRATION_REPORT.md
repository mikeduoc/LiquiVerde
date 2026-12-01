# Integración del núcleo de LiquiVerde

La fase 008 partió de `da5f7520031b9d4e6ab573f3130c616e1e937af2`. El documento de Grupo Lagos de seis páginas es la fuente oficial. Los umbrales, la moneda, las reglas de comparabilidad, los datos simulados y los límites de cálculo son decisiones del proyecto.

## Matriz de cumplimiento

Estado validado en la revisión del Objetivo 5 de la fase 012. `git ls-remote` confirmó `a41c907ccb3bf2b1e833d19d0abbbcd8bbac3d4d` como el commit de `main` en GitHub. Las correcciones de esta revisión están en el árbol local. Los apartados posteriores registran los resultados de cada fase. [Código publicado](https://github.com/mikeduoc/LiquiVerde/tree/a41c907ccb3bf2b1e833d19d0abbbcd8bbac3d4d)

| Requisito oficial | Página y clase | Estado | Archivos y endpoints | Evidencia | Límites y pendientes |
|---|---|---|---|---|---|
| Plataforma de retail full-stack y análisis de producto y sostenibilidad | 1, 4 · obligatorio | Implementado | product-view.tsx, catalog.ts, analysis.ts, scoring.ts. GET /api/products/:id y /api/products/:id/analysis | Jest base y scoring. Ficha en Edge | Evidencias simuladas o reportadas y cobertura explícita |
| Obtener productos por código de barras o búsqueda | 1, 4 · obligatorio con dos vías admitidas | Implementado | catalog-view.tsx, product-view.tsx, camera-scanner.tsx. GET /api/products y /api/products/barcode/:code/analysis | Búsqueda, código manual, lector controlado y casos de error en Jest, Vitest y Edge | Cámara física pendiente de verificación |
| Generar listas optimizadas por criterios | 1, 4 · obligatorio | Implementado | shopping.tsx, shopping.ts, shopping-model.ts, knapsack.ts. POST /api/shopping-lists/optimize | HTTP, navegador, 300 instancias exhaustivas | Un producto por necesidad, envases enteros, límites explícitos |
| Ahorro e impacto | 1 y 5 · bonus. 4 · entregable funcional | Implementado según la interpretación conservadora de la p. 4 | shopping-model.ts y shopping.tsx. POST /api/shopping-lists/optimize | Ahorro firmado, omisión, comparación entre necesidades cubiertas e indicadores en Jest y Edge | Impacto en puntos comparables, sin factores de emisión. Precios simulados |
| Sustitución inteligente | 1 · bonus. 4 · algoritmo elegible | Implementado | substitution.ts, substitution-ranking.ts, substitution.tsx. GET /api/products/:id/substitutes | Orden, elegibilidad y procedencia en Jest. Reemplazo explícito en Edge | Comparabilidad culinaria y evidencia parcial. Aptitud dietaria sin verificar |
| Dashboard de ahorros e impacto | 1 · bonus | Implementado | dashboard.tsx, local-storage.ts, PLANNING.md | planning.test.ts y flujo Edge | Agregados de simulaciones guardadas por origen |
| Comparador de productos y alternativas | 1 · bonus | Implementado | comparison.tsx, comparison.ts y GET /api/comparisons/products | Jest y Edge | Dos a cuatro productos del catálogo local |
| Mapa y optimización de rutas | 1, 4 · bonus | Pendiente | — | — | Requiere ubicaciones, disponibilidad, costos de viaje y origen verificable |
| Planificación temporal y recompensas | 4 · bonus | Pendiente | — | — | Modelos y datos propios por definir |
| Frontend, backend y almacenamiento dentro de opciones permitidas | 2 · obligatorio | Implementado | apps/web, apps/api, esquema Prisma y lockfile | npm ci, builds y SQLite aislado | React + Vite, NestJS y SQLite son opciones elegidas |
| APIs públicas para fuentes externas a elección | 3 · criterio tecnológico y proveedores sugeridos | Open Food Facts integrado | open-food-facts.ts y GET /api/products/barcode/:code/analysis | Jest y Edge con mocks. Lecturas reales en 004 staging y 005 producción | Cobertura variable. Catálogo y optimización funcionan sin el proveedor |
| Al menos dos de tres algoritmos | 4 · obligatorio como conjunto | Mochila, scoring y sustitución implementados | knapsack.ts, scoring.ts, substitution-ranking.ts y endpoints respectivos | Suites de dominio, integración y navegador | Cada motor documenta denominadores, comparabilidad y límites |
| Repositorio GitHub/GitLab, código fuente, README y dataset | 4 · entregable obligatorio | Publicado | README.md, data/products.json, apps, docs, docker y compose.yaml | SHA de GitHub y archivos versionados en ese árbol. El seed y el catálogo se prueban con Jest | Las correcciones documentales 012 siguen locales |
| README con ejecución local, despliegue, variables, APIs, algoritmos y uso de IA | 4 · obligatorio | Disponible | README.md, .env.example, DEPLOYMENT.md, ALGORITHMS.md, AI_USAGE.md | Revisiones de ejecución con npm y Compose. Fórmulas contrastadas con el código y las pruebas | El alojamiento público se evalúa por separado como bonus |
| Aplicación clara, algoritmos correctos, estructura, errores y documentación | 5 · evaluación del núcleo | Verificado funcionalmente | Vistas React, módulos Nest, suites y documentos | Pruebas, código revisado, Edge y copias de SQLite | 50 % funcionalidad, 30 % algoritmos, 20 % calidad. La calificación corresponde a Grupo Lagos |
| Docker y Docker Compose | 2, 5 · bonus | Implementado | compose.yaml, docker/, DEPLOYMENT.md | Construcción, healthchecks y smoke HTTP verificados en fases anteriores | Servicio publicado localmente en loopback |
| PWA | 2 · bonus | Implementado | apps/web/pwa, apps/web/src/pwa.tsx, apps/web/test/pwa-camera.cjs | Manifiesto, instalación reconocida por Edge y recarga offline en 011 | Lanzamiento desde icono instalado pendiente de comprobación |
| Pruebas automatizadas | 5 · bonus | Implementado | apps/api/test, apps/web/src/*.test.ts y .github/workflows/ci.yml | 190 pruebas aprobadas en esta revisión, incluida la enumeración de 300 escenarios | El +10 % figura como bloque en la rúbrica |
| Alojamiento gratuito o cloud | 2, 5 · bonus | Pendiente | DEPLOYMENT.md, compose.public.yaml, docker/Caddyfile | Perfil público probado en loopback con TLS de ensayo y SQLite persistente | Pendiente contratación autorizada y publicación |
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

## Propuesta histórica al cierre de 008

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

## Cierre de fase 008

Se verificaron el núcleo funcional, los tres algoritmos, las regresiones, los contratos HTTP, la instalación aislada y la integridad de SQLite. La matriz identifica la publicación de estas correcciones como el pendiente de entrega. El despliegue público queda sujeto a una revisión de las dependencias de producción. El primer paso recomendado es preparar la entrega reproducible y confirmar su revisión antes de avanzar a Docker, Compose y CI.

Se crearon este informe y las comprobaciones de regresión dentro de las suites existentes. Se modificaron README.md, docs/REQUIREMENTS.md, docs/ARCHITECTURE.md y docs/AI_USAGE.md. Los cambios de API están en apps/api/src/{analysis,app,shopping-model,shopping,substitution-ranking,substitution}.ts y las pruebas en apps/api/test/{base,substitution}.test.cjs. Los cambios de frontend están en apps/web/src/catalog-view.tsx y apps/web/test/browser.cjs.

Git conserva HEAD en main y la referencia origin/main en el SHA de partida, con 0 commits por delante y 0 por detrás. El árbol local contiene 14 archivos modificados y este informe nuevo. `git diff --check` terminó sin incidencias. La asistencia de Codex está registrada en [AI_USAGE.md](AI_USAGE.md).

## Entrega reproducible y seguridad en 009

La fase partió de `bf38e66de8fa038979e1b4cc5abc5bfc9b6e5e36` en main con el árbol limpio. La referencia origin/main y la consulta remota devolvieron el mismo SHA. El punto de partida aprobó 146 pruebas. Se verificó Docker Desktop 4.78.0 con cliente y motor 29.5.3, Compose 5.1.4 y motor Linux amd64. Node 24.22.3 y npm 11.19.1 se usaron en Windows y Linux.

Pasaron la instalación limpia, migraciones, seed, ESLint, ambos builds y 149 pruebas en cada entorno, 100 en Jest y 49 en Vitest. Se añadieron tres casos de configuración, protección de rutas e inicialización. La primera ejecución en Linux detectó que la prueba limpiaba un enlace con una operación de directorio. Se corrigió esa limpieza y se repitió la secuencia completa. `npm run dev` arrancó Vite en 5173 y Nest en un puerto local alternativo porque 3000 ya estaba en uso. Se verificó el proxy de Vite y se cerraron los procesos propios.

| Alcance | Resultado |
|---|---|
| Bonus Docker y Compose (pp. 2 y 5) | Dos Dockerfiles con bases por digest y tres servicios. Compose prepara SQLite, espera salida 0 de initialize, verifica acceso a SQLite por la API y sirve el frontend estático por Nginx. |
| Entrega reproducible (p. 4) | Construcción desde archivos entregables sin PDF privado ni dependencias de Windows. El contexto de BuildKit excluyó las 17 rutas ficticias de prueba y conservó los insumos de construcción. |
| Integridad de SQLite | Se aplicaron las dos migraciones y se cargaron 100 productos, 100 precios y 200 evidencias. Tras reiniciar y recrear los contenedores, se conservaron un registro testigo y el nombre editado de un producto existente. SQLite mantuvo su integridad y el seed contabilizó los 101 productos. |
| Contratos y navegador | Comprobación HTTP de las nueve operaciones, Swagger y sus recursos, optimización factible e inviable y rutas privadas. Edge ejecutó el flujo local y 30 combinaciones responsive contra Nginx. |
| Integración continua | El workflow Linux instala Node 24.22.3, inicializa una base aislada, ejecuta ESLint, builds, Jest y Vitest, construye Compose, verifica HTTP y limpia sus recursos. El YAML se validó con actionlint 1.7.12. La primera ejecución en GitHub espera publicación autorizada. |
| Seguridad de entrega | El lockfile completo sigue con 21 entradas de npm audit. Las tres altas de Effect y Prisma CLI están ausentes de la imagen de la API. Effect permanece en la imagen de inicialización y en desarrollo. La auditoría del sistema operativo y el alojamiento público quedan pendientes. |

La inicialización conserva los productos existentes y agrega las referencias faltantes. El archivo SQLite de trabajo se preservó. La opción npm de Windows conserva el arranque por loopback. Los cambios se limitan a configuración de entrega, protección de rutas, inicialización y verificaciones. Las fórmulas y los 300 escenarios de enumeración se conservaron. [Guía de entrega](DEPLOYMENT.md) · [Seguridad](SECURITY.md)

La prueba preliminar del contexto encontró que una regla de directorio de .dockerignore incluía archivos SQLite. Se sustituyó por excepciones de archivo y se retiraron los ocho registros de caché local identificados de la construcción preliminar. La construcción final partió de una copia de 94 archivos entregables sobre el commit indicado, con las correcciones de código locales y la lista de exclusión final. Docker Desktop rechazó publicar 8080 en el host de prueba. Se usó `WEB_PORT=18092` para verificar el aislamiento de loopback, sin cambios en Windows.

En los escenarios de fallo, una configuración SQLite inválida hizo salir al inicializador con código 1 y bloqueó los dependientes. Cuando Nest inició con una base sin tablas, su señal de proceso siguió disponible, el catálogo devolvió 500, Docker marcó la API como unhealthy y Nginx quedó detenido. Los dos escenarios usaron proyectos y volúmenes desechables.

Se añadieron .dockerignore, .gitattributes, compose.yaml, .github/workflows/ci.yml, los dos Dockerfiles, nginx.conf, la comprobación HTTP y las guías de entrega y seguridad. Se modificaron README.md, .env.example, la configuración y el arranque de Nest, prepare.ts, seed.ts, dataset.ts, las pruebas de API y navegador, y los documentos de requisitos, arquitectura, integración e IA.

El SHA-256 de SQLite de trabajo coincidió con el inicial. Se retiraron los contenedores, redes y volúmenes desechables de esta fase. El proceso que ya escuchaba en 3000 siguió disponible. Git conserva la base de partida con 13 archivos modificados y 10 nuevos en el árbol local. La siguiente verificación es la primera ejecución del workflow en GitHub tras una publicación autorizada.

## Comparador y planificación local en 010

El trabajo partió de `9f6ab37034cfa276737a9dd027bca493f4d78793` con main limpio y sincronizado con GitHub. La comprobación directa de GitHub confirmó el éxito del job verify de la fase 009. La ejecución remota de los cambios de 010 queda pendiente de publicación autorizada. [Ejecución 46572039169](https://github.com/mikeduoc/LiquiVerde/actions/runs/46572039169)

| Área | Entrega y evidencia |
|---|---|
| Comparador, bonus de la página 1 | Vista independiente y selección de dos a cuatro productos. Contrato acotado, costos de envases enteros, equivalencia, empates y evidencia desconocida. Edge agregó desde catálogo, ficha y recomendación, quitó productos, probó recuperación de un error y agregó un producto a la lista desde la tabla. |
| Borrador e historial, decisiones del proyecto | Tres claves versionadas y validación central. Guardado explícito con IDs por cálculo y límite de 50. Edge comprobó recarga, estado obsoleto, recuperación con confirmación, eliminación, limpieza e importes históricos. Al cerrar y reabrir el perfil aislado, Edge recuperó la lista, el presupuesto y la preferencia. La persistencia corresponde al origen del navegador. |
| Dashboard, bonus de la página 1 | Gráfico de costos, ahorro firmado, gastos omitidos, medias y coberturas por dimensión e historial. El flujo de Edge guardó +20 CLP de arroz y −120 CLP de legumbres. El dashboard mostró −100 CLP netos sobre 3.740 CLP comparables, −2,7 % al redondear la presentación. |
| Calidad y algoritmo | Los 149 casos de partida se conservaron. Se añadieron 10 casos Jest y 14 Vitest. Los 300 escenarios exhaustivos y las tres fórmulas aprobadas se mantuvieron. Se amplió la aserción de Swagger a diez operaciones y se mantuvo la regresión de rutas ajenas con las dos rutas nuevas. |
| UX | Edge completó 42 combinaciones de siete vistas y seis resoluciones, con etiquetas, foco, activación por teclado y movimiento reducido. Las cinco combinaciones de portada y navegación mantuvieron contraste entre 8,32:1 y 11,28:1. Las ocho capturas son de navegador, con móvil emulado. |
| Entrega | Compose se ejecutó con un proyecto propio en loopback 18110, migraciones completas, healthchecks correctos y prueba HTTP. Tras `down` y la recreación, el volumen conservó su registro testigo, precios y evidencias. El arranque npm se verificó en Windows con 5173 y una API en otro puerto de loopback porque 3000 seguía ocupado. |
| Integridad y seguridad | La base de trabajo conserva 100 productos, 100 precios, 200 evidencias y dos migraciones. Las pruebas de proxy corroboraron que las rutas privadas permanecen fuera de la web. Se conservaron las dependencias. El resultado de npm audit fue 18 moderadas y tres altas en el árbol completo y tres altas con omit dev. |

Componentes nuevos en apps/web/src: comparison, comparison-selection, dashboard y local-storage, junto con planning.test.ts. El backend añade comparison.ts y registra el módulo en app.ts. Catálogo, ficha, alternativas, rutas, navegación, preferencias, lista y CSS se actualizaron en sus módulos existentes. Las pruebas cambiadas son base.test.cjs, navigation.test.ts, browser.cjs y docker/smoke.cjs. La documentación incluye PLANNING.md y ocho imágenes bajo docs/screenshots. [Metodología](PLANNING.md) · [Capturas](UI_UX.md#comparador-y-planificación-local)

Windows y una copia limpia en Linux aprobaron build de API y web, ESLint, 110 pruebas Jest y 63 Vitest. La secuencia Linux incluyó npm ci, generación, migración y seed. La comprobación local inicial de rutas se actualizó para aceptar el dashboard y mantener el caso de ruta ajena. El script temporal Linux se repitió tras corregir un retorno de carro añadido al último comando al pasarlo desde PowerShell. Actionlint aprobó el workflow.

`git diff --check` pasó. Quedaron 25 archivos modificados y 15 nuevos en el árbol local. El SHA-256 de SQLite coincidió con el inicial. Se cerraron los procesos y se retiraron contenedores, imágenes etiquetadas, redes y el volumen de pruebas de la fase. La siguiente comprobación recomendada es publicar con autorización y verificar la primera ejecución de CI para 010.

## Verificación de fórmulas y entregables en 012

Pasaron 110 pruebas Jest y 80 Vitest, incluida la prueba que compara 300 escenarios con una enumeración independiente. En una ejecución HTTP local, `TEST-001` obtuvo 71,86 puntos y cobertura completa. Para 1 kg de arroz, la mochila eligió 1.470 CLP frente a 1.490 CLP del original, con 20 CLP de ahorro, +30 puntos ambientales y 0 puntos sociales. El ranking asignó 84 puntos al mismo sustituto. El dataset conserva 100 registros distribuidos en 10 categorías y 17 grupos compatibles, con siete códigos de prueba únicos. [Fórmulas y ejemplos](ALGORITHMS.md) · [Procedencia](DATA_SOURCES.md)

## Cierre de seguridad, despliegue y cumplimiento en 012

| Objetivo | Evidencia | Condición pendiente |
|---|---|---|
| 1. Auditoría | npm audit y Trivy sobre imágenes de Linux amd64. Parches de Alpine y Debian, inicializador reducido, límites de Nginx y Swagger desactivado en el perfil público. | Revisar los avisos residuales al preparar la versión pública y registrar su resolución o aceptación según su aplicabilidad. [Seguridad](SECURITY.md#auditoría-final-de-012) |
| 2. Despliegue | Compose con SQLite persistente y Caddy. DigitalOcean, Hetzner y Railway contrastados con precios y condiciones oficiales. Se verificaron TLS local y acceso real de la API a Open Food Facts. | Provisionar con autorización, comprobar certificado y DNS públicos, verificar recuperación en el VPS. [Procedimiento](DEPLOYMENT.md#publicación-en-un-vps) |
| 3. Verificación | Copia limpia de Windows con npm ci, migraciones, seed, ESLint, ambos builds, 110 Jest y 80 Vitest con los 300 escenarios. Compose local y público, smoke, 308 de HTTP a HTTPS, 413 para cuerpo excesivo y 429 al alcanzar la cuota del optimizador. Edge de escritorio y móvil emulado, 42 verificaciones responsive, PWA instalable y sin conexión y cámara controlada con WASM. SQLite mantuvo 100 productos y los IDs de las dos migraciones después de recrear los contenedores. Se verificó un respaldo íntegro y su restauración en un volumen de Compose separado. | Cámara física, inicio desde icono instalado y certificado de un dominio real por confirmar. CI de `a41c907` aprobado. La revisión local de 012 espera su propio CI. [CI publicado](https://github.com/mikeduoc/LiquiVerde/actions/runs/46592761347) |
| 4. Cumplimiento | Entregables obligatorios implementados y matriz contrastada con las seis páginas de la consigna. Bonus implementados de sustitución, comparador, dashboard, cálculo de ahorro e impacto, Docker, PWA y pruebas. | Publicación autorizada de los cambios de 012. Bonus pendientes de alojamiento, mapas y rutas, planificación temporal y recompensas. [Matriz de cumplimiento](#matriz-de-cumplimiento) |
