# Interfaz de LiquiVerde

## Auditoría y decisiones

La interfaz anterior reunía catálogo, consulta, ficha y compras en una página extensa. Los resultados eran listas consecutivas con puntuaciones, porcentajes y datos simulados presentados al mismo nivel. El catálogo consultaba salud y productos con cada cambio. La línea de compras dependía del desplazamiento para pasar del catálogo al resultado.

La interfaz utiliza verde bosque #14532D, fondos claros, dorado para avisos y un azul de contraste para la cobertura. La portada incorpora una fotografía editorial genérica. Las tarjetas usan iconos de categoría, escala de precios y etiquetas de clasificación. El sistema se compone de superficies, botones, formularios, etiquetas, avisos y tarjetas de métricas. Los formatos de precios y números usan es-CL. CSS adapta las tarjetas y formularios de varias columnas a pantallas estrechas, sin instalar paquetes.

## Navegación y estados

| Vista | Ruta y contenido |
|---|---|
| Inicio | /#/ con recuentos del catálogo y categorías obtenidos de la API, más el número de necesidades de la sesión |
| Catálogo | /#/catalogo con nombre o marca, categoría, orden, paginación y acciones de lista |
| Ficha | /#/producto/:id con precio y procedencia, análisis, cobertura independiente y sustituciones |
| Consulta | /#/codigo con código manual, cámara, estados de consulta y atribución externa |
| Mi lista | /#/lista con cantidades, prioridades, preferencias y resultado factible o inviable |
| Comparador | /#/comparador con selección de dos a cuatro productos y costos para una cantidad común |
| Dashboard | /#/dashboard con agregados e historial de optimizaciones guardadas |

El borrador, el presupuesto y las preferencias se conservan al recargar en el mismo origen y perfil. El último cálculo se mantiene durante la sesión y puede guardarse explícitamente en el historial. El costo original de envases enteros se presenta cuando el servidor lo calcula. El reemplazo de una necesidad conserva la validación contra duplicados y cantidades obsoletas. El catálogo muestra un mensaje recuperable cuando falla. [Planificación local](PLANNING.md)

## Accesibilidad y verificación

El objetivo de diseño es WCAG 2.2 AA. La interfaz incluye enlace de salto, foco visible, nombres de botones, etiquetas de formularios, encabezados de vista, anuncios de estados y movimiento reducido. Las etiquetas de estado combinan color y texto. Los controles principales de navegación tienen un objetivo de 44 px o más. El enlace de salto, el foco por teclado, un único título principal visible por vista y las etiquetas de controles se comprueban en Edge. Estas comprobaciones son parciales y no constituyen una auditoría completa de conformidad. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

La verificación del rediseño de 007 registró 95 pruebas Jest y 49 Vitest y 30 combinaciones de vista y resolución sin desbordamiento global. En cinco pares de portada y navegación, el contraste medido fue de 8,32:1 a 11,28:1. [Verificación de la entrega](INTEGRATION_REPORT.md#cierre-documental-y-verificación-de-entrega-en-013)

El script verifica 360×800, 390×844, 768×1024, 1024×768, 1366×768 y 1920×1080. La información de los algoritmos se obtiene de la API local y SQLite. Para verificar el estado de carga, los datos externos incompletos y el fallo del proveedor se usan respuestas controladas.

## Capturas reales

| Escritorio | Móvil |
|---|---|
| [Inicio](screenshots/inicio-escritorio.png) | [Inicio](screenshots/inicio-movil.png) |
| [Catálogo](screenshots/catalogo-escritorio.png) | [Catálogo](screenshots/catalogo-movil.png) |
| [Ficha](screenshots/ficha-escritorio.png) · [Sustituciones](screenshots/sustituciones-escritorio.png) | |
| [Consulta por código](screenshots/codigo-escritorio.png) · [Proveedor indisponible simulado](screenshots/codigo-error-escritorio.png) | |
| [Lista](screenshots/lista-escritorio.png) · [Resultado](screenshots/resultado-escritorio.png) | [Lista](screenshots/lista-movil.png) |

## Fotografía de portada

Archivo [hero-groceries.jpg](../apps/web/src/assets/hero-groceries.jpg). Se generó con la herramienta integrada ImageGen a partir del siguiente prompt y se codificó en JPEG para la web. La fotografía ilustra la compra en general y los iconos de catálogo representan categorías.

> Use case: photorealistic-natural. Asset: original editorial homepage photograph for a Chilean grocery shopping planner. Portrait-leaning 4:5 composition, overhead still life, a reusable natural cream canvas grocery bag filled with dark leafy greens and fresh pears on a saturated mustard yellow textured tabletop, a few loose green beans and a lemon near the bag, bright directional daylight, natural shadows, tactile and joyful, polished retail editorial photography. Bag centrally framed with all significant contents inside the middle 75 percent. No human, no writing, no packaging, no labels, no logos, no graphics, no watermark. The photo represents groceries in general, not any catalog item.

## Comparador y planificación local

Las seis opciones principales se distribuyen en dos filas en móvil. La tabla del comparador tiene encabezados de fila y columna y un contenedor enfocable para el desplazamiento horizontal en selecciones amplias. Los destacados dicen «Destacado» o «Empate». Los gráficos del dashboard usan una escala común desde cero, importes en texto y etiquetas para aumentos de costo y datos desconocidos.

| Vista | Escritorio 1366 × 768 | Móvil emulado 390 × 844 |
|---|---|---|
| Comparador | [Captura](screenshots/010-comparador-escritorio.png) | [Captura](screenshots/010-comparador-movil.png) |
| Dashboard | [Captura](screenshots/010-dashboard-escritorio.png) | [Captura](screenshots/010-dashboard-movil.png) |
| Historial | [Captura](screenshots/010-historial-escritorio.png) | [Captura](screenshots/010-historial-movil.png) |
| Lista persistida | [Captura](screenshots/010-lista-persistida-escritorio.png) | [Captura](screenshots/010-lista-persistida-movil.png) |
