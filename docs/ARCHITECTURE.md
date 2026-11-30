# Arquitectura de la base

npm workspaces mantiene dos aplicaciones y un solo lockfile. React y Vite sirven el frontend en español. Un cliente fetch consulta salud y catálogo mediante el proxy local. NestJS organiza el monolito en AppModule, CatalogModule y DatabaseModule. GET /api/health verifica la respuesta del proceso. GET /api/products consulta productos y sus relaciones mediante Prisma. Nest devuelve errores HTTP de servidor cuando falla la consulta. Swagger describe los endpoints en /api/docs.

Product identifica el envase. PriceObservation conserva precio en CLP y procedencia. SustainabilityEvidence conserva dimensión, valor nullable y procedencia. Las relaciones son de uno a muchos. SQLite simplifica la reproducción local y el seed usa una transacción.

Se eligió Prisma 6 con cliente y adaptador libSQL de idéntica versión para utilizar SQLite local con Nest CommonJS y decoradores TypeScript. Jest ejecuta el backend compilado y Supertest comprueba HTTP con base temporal. El frontend usa ESM y Vitest. Los manifiestos fijan versiones exactas y package-lock.json fija las transitivas. El directorio references es privado y prescindible para ejecutar la aplicación.

Las pruebas de esta fase se ejecutan en Windows. El entorno de demostración escucha en loopback. No hay verificación de Linux, alojamiento ni contenedores.

## Versiones directas verificadas

- liquiverde — @types/node 24.10.1, concurrently 9.2.5, eslint 10.16.0, typescript 5.9.3, typescript-eslint 8.74.0
- @liquiverde/api — @nestjs/common 11.2.12, @nestjs/core 11.2.12, @nestjs/platform-express 11.2.12, @nestjs/swagger 11.4.8, @prisma/adapter-libsql 6.19.3, @prisma/client 6.19.3, dotenv 17.2.3, reflect-metadata 0.2.2, rxjs 7.8.2, jest 30.5.2, prisma 6.19.3, supertest 7.3.2, ts-node 10.9.2
- @liquiverde/web — react 19.3.1, react-dom 19.3.1, @types/react 19.2.7, @types/react-dom 19.2.3, vite 7.3.8, vitest 4.1.12
