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
