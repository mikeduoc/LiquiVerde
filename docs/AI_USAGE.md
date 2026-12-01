# Uso de IA
Codex asistió en la lectura de la consigna, auditoría del entorno, propuesta de arquitectura, revisión de escalas de la mochila y construcción de esta fase. Generó código, migración mediante Prisma, dataset ficticio, documentación y pruebas. Ejecutó las verificaciones descritas en el informe de fase. Las decisiones de alcance y los pesos metodológicos fueron aprobados por el usuario. Los datos generados por IA son simulados.

En 002.1 Codex auditó dependencias, configuración y reproducibilidad. En 002.2 implementó el aislamiento de Vite, las validaciones de SQLite, dataset y HTTP y sus pruebas. Contrastó los avisos con el registro npm y GitHub Advisory Database, ensayó Prisma 7 en una copia temporal y verificó compilación, lint, instalación reproducible y conservación de un registro testigo en una copia de SQLite. Los resultados y riesgos residuales se recogen en ARCHITECTURE.md.

En 003 Codex amplió el dataset ficticio a 100 productos, implementó la migración aditiva, consultas del catálogo, normalización, validación y la interfaz local. Verificó la instalación existente con pruebas automatizadas, migró bases aisladas y comprobó que la copia de SQLite conservaba un registro testigo. Precios, marcas y evidencia generados para el catálogo son simulados.

En 004 Codex contrastó el contrato oficial de Open Food Facts, implementó el cliente, el análisis determinista, su ficha, las pruebas y la documentación. Comprobó el código publicado por el proveedor en su entorno de pruebas. Los datos del catálogo de demostración conservaron su clasificación simulada.
