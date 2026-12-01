# Alcance
La consigna privada pide una aplicación full-stack de análisis de productos y listas optimizadas (pp. 1 y 4), una elección de stack admitida (p. 2), APIs públicas a elección (p. 3), al menos dos algoritmos y una entrega reproducible con dataset y documentación de IA (p. 4). La funcionalidad pesa 50 %, los algoritmos 30 % y la calidad 20 %, con bonus de hasta 10 % (p. 5). La prioridad recomendada es optimizar compras con datos y fórmulas explicables (p. 6).

El cálculo de ahorro e impacto figura como bonus en p. 1 y entregable en p. 4. Se incluyó en la entrega. Chile, CLP enteros, interfaz adaptable en español, los tres algoritmos, unas 100 referencias y catálogo local ante fallos externos son decisiones del proyecto.

La fase 1 entregó la base ejecutable y un catálogo de demostración.

La fase 003 implementa el catálogo local, sus 100 productos simulados, búsqueda, categorías, paginación y consulta manual por código. El precio por unidad comparable y la procedencia se exponen con las observaciones. La consulta por código siempre incluye primero el catálogo local.

La fase 004 implementa consulta externa por código y el scoring económico, ambiental y social. La búsqueda textual sigue en SQLite. Pesos, tolerancia y umbral del 70 % son decisiones del proyecto. La mochila y el cálculo de ahorro se entregan en 005. La fase 006 entrega el ranking independiente de sustituciones.

La fase 005 entrega generación de listas mediante mochila exacta, comparación de gasto y diferencias en puntos ambientales y sociales. La separación de omisiones, el objetivo lexicográfico, los límites de cómputo y las reglas de comparabilidad son decisiones del proyecto.

La fase 006 completa el tercer algoritmo elegido. La ficha usa el catálogo local, compara una necesidad por vez y permite trasladar la selección a la lista mediante una acción explícita. La demostración no verifica restricciones alimentarias. La fase 007 entrega el rediseño de las vistas existentes.

La fase 007 organiza Inicio, Catálogo, Consulta por código, Ficha y Mi lista de compras. Los tres algoritmos están disponibles desde las vistas de ficha y lista. Las decisiones sobre navegación, presentación y accesibilidad se documentan en UI_UX.md.

La [matriz de cumplimiento vigente](INTEGRATION_REPORT.md#matriz-de-cumplimiento) vincula las páginas oficiales con archivos, pruebas y estado de cada entregable.

## Entrega 009

Docker y Docker Compose corresponden al bonus de las páginas 2 y 5. GitHub Actions es una decisión técnica que apoya la entrega reproducible y el bonus de pruebas. La ejecución con npm sigue disponible y el repositorio conserva las instrucciones locales, el dataset y el registro de IA. El alojamiento público sigue siendo un bonus pendiente. [Guía de entrega](DEPLOYMENT.md)

## Entrega 010

El comparador y el dashboard cubren los bonus de la página 1. Guardar listas e historial por navegador es una decisión del proyecto. Las reglas, los límites y el vínculo con los resultados de optimización están en [Planificación local](PLANNING.md).

La fase 011 añade lectura mediante cámara a la consulta por código contemplada en la página 1 e instalación PWA como bonus de la página 2. La búsqueda y el código manual siguen disponibles. [Cámara y PWA](DEPLOYMENT.md#cámara-y-pwa)

La fase 012 preparó el perfil HTTPS y quedó publicada en `e6b74a1` con CI aprobado. La fase 013 consolidó la entrega técnica y la demostración. El bonus de alojamiento requiere una URL pública funcional y queda pendiente. [Matriz de cumplimiento](INTEGRATION_REPORT.md#matriz-de-cumplimiento) · [Demostración](DEMO.md) · [Perfil público](DEPLOYMENT.md#alojamiento-y-perfil-público)
