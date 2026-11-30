# Arquitectura de la base

npm workspaces mantiene dos aplicaciones y un solo lockfile. React y Vite sirven el frontend en español. Un cliente fetch consulta salud y catálogo mediante el proxy local. NestJS organiza el monolito en AppModule, CatalogModule y DatabaseModule. GET /api/health verifica la respuesta del proceso. GET /api/products consulta productos y sus relaciones mediante Prisma. Nest devuelve errores HTTP de servidor cuando falla la consulta. Swagger describe los endpoints en /api/docs.

Product identifica el envase. PriceObservation conserva precio en CLP y procedencia. SustainabilityEvidence conserva dimensión, valor nullable y procedencia. Las relaciones son de uno a muchos. SQLite simplifica la reproducción local y el seed usa una transacción.

Se eligió Prisma 7 con cliente y adaptador libSQL de idéntica versión para utilizar SQLite local con Nest CommonJS y decoradores TypeScript. Jest ejecuta el backend compilado y Supertest comprueba HTTP con base temporal. El frontend usa ESM y Vitest. Los manifiestos fijan versiones exactas y package-lock.json fija las transitivas. El directorio references es privado y prescindible para ejecutar la aplicación.

Las pruebas de esta fase se ejecutan en Windows. El entorno de demostración escucha en loopback. No hay verificación de Linux, alojamiento ni contenedores.

## Versiones directas verificadas

- liquiverde — @types/node 24.10.1, concurrently 9.2.5, eslint 10.16.0, typescript 5.9.3, typescript-eslint 8.74.0
- @liquiverde/api — @nestjs/common 11.2.12, @nestjs/core 11.2.12, @nestjs/platform-express 11.2.12, @nestjs/swagger 11.4.8, @prisma/adapter-libsql 7.10.1, @prisma/client 7.10.1, dotenv 17.2.3, reflect-metadata 0.2.2, rxjs 7.8.2, jest 30.5.2, prisma 7.10.1, supertest 7.3.2, ts-node 10.9.2
- @liquiverde/web — react 19.3.1, react-dom 19.3.1, @types/react 19.2.7, @types/react-dom 19.2.3, vite 7.3.8, vitest 4.1.12

## Seguridad y verificación en Windows

Vite sirve el frontend y las dependencias compartidas con fs.strict, escucha en loopback, desactiva CORS y el directorio público, y excluye referencias, archivos de entorno, claves, archivos SQLite y auxiliares. Vitest verifica cinco archivos ficticios y la carga de React DOM. El cliente comprueba la estructura de salud, productos, precios y evidencia antes de renderizar.

La configuración de SQLite se comparte entre Prisma CLI, el adaptador y la preparación del archivo. La CLI recibe una ruta de archivo absoluta derivada del contrato indicado en el README. La preparación abre en modo de adición. Jest crea un directorio propio, cierra Nest y Prisma, restaura el entorno y elimina el directorio después de terminar el proceso de pruebas, lo que permite liberar los handles nativos de Windows.

En la auditoría 002.2, la versión máxima publicada de Prisma 6 fijaba deepmerge-ts 7.1.5 y effect 3.21.0. Se verificó 7.10.1 en copia temporal con Node 24, CommonJS y Nest. deepmerge-ts pasa a 8.0.2. @prisma/config sigue fijando effect 3.20.0, anterior a la corrección 3.22.1. El riesgo identificado afecta validación de esquemas de la herramienta de configuración. Ningún controlador recibe dichos esquemas.

Jest 30.5.2 era la última versión estable consultada. La cadena de cobertura mantiene test-exclude 7 y copias afectadas de glob y minimatch. test-exclude 8 tampoco resuelve por sí solo minimatch y está fuera del rango que solicita babel-plugin-istanbul. Se conserva Jest sin degradación ni overrides. Revisar los paquetes padres antes de incorporar CI con entradas externas.

npm audit pasó de 22 a 21 entradas (18 moderadas y 3 altas). Con --omit=dev quedan 3 altas relacionadas con un mismo aviso de effect. La verificación final en Windows comprende 17 pruebas Jest y 10 Vitest. Los avisos originales son GHSA-ggr8-5vv4-36mx, GHSA-7589-6fvf-x4pw, GHSA-3g3m-2fjr-6pw4 y GHSA-g3hv-75wg-m249.
