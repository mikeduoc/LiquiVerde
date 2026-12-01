# Uso de IA
Codex asistió en la lectura de la consigna, auditoría del entorno, propuesta de arquitectura, revisión de escalas de la mochila y construcción de esta fase. Generó código, migración mediante Prisma, dataset ficticio, documentación y pruebas. Ejecutó las verificaciones descritas en el informe de fase. Las decisiones de alcance y los pesos metodológicos fueron aprobados por el usuario. Los datos generados por IA son simulados.

En 002.1 Codex auditó dependencias, configuración y reproducibilidad. En 002.2 implementó el aislamiento de Vite, las validaciones de SQLite, dataset y HTTP y sus pruebas. Contrastó los avisos con el registro npm y GitHub Advisory Database, ensayó Prisma 7 en una copia temporal y verificó compilación, lint, instalación reproducible y conservación de un registro testigo en una copia de SQLite. Los resultados y riesgos residuales se recogen en ARCHITECTURE.md.

En 003 Codex amplió el dataset ficticio a 100 productos, implementó la migración aditiva, consultas del catálogo, normalización, validación y la interfaz local. Verificó la instalación existente con pruebas automatizadas, migró bases aisladas y comprobó que la copia de SQLite conservaba un registro testigo. Precios, marcas y evidencia generados para el catálogo son simulados.

En 004 Codex contrastó el contrato oficial de Open Food Facts, implementó el cliente, el análisis determinista, su ficha, las pruebas y la documentación. Comprobó el código publicado por el proveedor en su entorno de pruebas. Los datos del catálogo de demostración conservaron su clasificación simulada.

En 005 Codex implementó el optimizador exacto de elección múltiple, la API, la vista, la documentación y las pruebas. Creó una referencia exhaustiva independiente, comprobó 300 instancias reproducibles, midió casos representativos y adversos y verificó en Edge el flujo local. Comprobó el servicio público de Open Food Facts con una consulta real desde una instancia local. Las decisiones y los límites se documentan en ALGORITHMS.md.

En 006 Codex implementó y documentó el ranking matemático de sustitución y su integración con la ficha y la lista. Añadió pruebas de comparabilidad, ranking, API, validación web y selección explícita. Ejecutó las suites, verificó los 300 escenarios exhaustivos de regresión de la mochila y probó el flujo en Edge.

En 007 Codex auditó la interfaz existente y refactorizó la navegación y las vistas de catálogo, ficha, consulta, lista, optimización y sustitución. Añadió comprobaciones de navegación y preferencias y un flujo automatizado en Edge. ImageGen generó la fotografía editorial de portada, cuya intención y ruta constan en UI_UX.md. Las capturas proceden de la interfaz ejecutada.

En 008 Codex revisó los requisitos oficiales y coordinó la instalación aislada y las comprobaciones HTTP, SQLite, navegador y rendimiento. Reprodujo y corrigió el error persistente del catálogo y compartió el filtro de compatibilidad previamente usado en el ranking. También actualizó Swagger y registró los resultados, las alertas npm y la propuesta de fases restantes.

En 009 Codex consultó las referencias oficiales, preparó los Dockerfiles, Compose, el proxy, el workflow y las regresiones de configuración y seed. Verificó imágenes en Docker Desktop con motor Linux, ejecutó comprobaciones locales de CI y documentó el alcance de la alerta de Effect. Los comandos, resultados y pendientes están en [la guía de entrega](DEPLOYMENT.md) y [el informe de seguridad](SECURITY.md).

En 010 Codex implementó el comparador con las funciones de compra existentes, persistencia validada por origen, historial explícito y agregados de simulaciones. También amplió las pruebas HTTP, Vitest y Edge y documentó la metodología y las limitaciones. [Planificación local](PLANNING.md)

En 011 Codex implementó el escáner con confirmación manual, la alternativa local ZXing-WASM y la PWA con caché acotada. Creó los iconos a partir de la identidad de LiquiVerde y añadió pruebas de cámara controlada, instalación y uso sin conexión. [Cámara y PWA](DEPLOYMENT.md#cámara-y-pwa)

En el Objetivo 5 de 012 Codex contrastó las fórmulas y reglas con la implementación, reprodujo los ejemplos por HTTP, revisó el dataset y actualizó la documentación y la matriz de entregables. [Verificación](INTEGRATION_REPORT.md#verificación-de-fórmulas-y-entregables-en-012)

En los objetivos 1 a 4 de 012 Codex examinó avisos de npm y de las imágenes, aplicó parches específicos, preparó el perfil HTTPS y ejecutó pruebas de regresión, seguridad, navegador y persistencia SQLite. Consultó condiciones y precios oficiales de alojamiento. [Seguridad](SECURITY.md#auditoría-final-de-012) · [Despliegue](DEPLOYMENT.md#alojamiento-y-perfil-público)

En 013 Codex contrastó la entrega con las seis páginas de la consigna, consolidó el README, preparó la demostración y ajustó los enlaces y referencias de estado. Comprobó en una copia de los archivos versionados ambos arranques y reprodujo las consultas de la demo. [Cierre de la entrega](INTEGRATION_REPORT.md#cierre-documental-y-verificación-de-entrega-en-013)
