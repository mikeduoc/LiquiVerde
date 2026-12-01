# Dataset de demostración
data/products.json contiene 100 productos ficticios con identificador estable, marca opcional, grupo, contenido del envase, unidad y precio entero en CLP. La procedencia y clasificación acompañan cada fila y sus observaciones. Los valores ambientales y sociales son señales simuladas adimensionales entre 0 y 1. null significa ausencia de evidencia. Los códigos con prefijo TEST- son identificadores de prueba. El conjunto no atribuye certificaciones ni emisiones medidas.

El seed actualiza solo los identificadores de demostración en una transacción y conserva otros registros. Una futura integración con Open Food Facts deberá documentar procedencia por atributo y distinguir datos reportados, estimados y simulados.

La carga valida el array completo antes de la transacción. Requiere ID único de demostración con prefijo demo-, nombre, grupo, marca opcional, cantidad positiva, unidad g, kg, ml, L o unidad, con dimensión coherente en cada grupo, precio entero CLP entre 0 y 2147483647, fuente y clasificación simulado. Ambas señales deben estar presentes como null o número entre 0 y 1. El contrato corresponde al dataset de demostración de esta fase.

Las diez categorías contienen diez productos cada una. Arroz, pastas, leche, huevos, legumbres, aceites, conservas, cereales, harinas y otros alimentos. Hay distintos envases y precios por familia. Los grupos reúnen usos comparables para ejercicios posteriores, sin validar equivalencia nutricional. Se conservaron los seis ID iniciales.

La fecha 2026-11-30 identifica la generación del escenario. La fuente del precio se guarda en su propia observación. Producto y evidencias conservan la fuente del escenario. Las marcas declaradas ficticias, los precios y las señales tienen fines de prueba. Cada producto tiene un precio en CLP y dos registros de evidencia, ambiental y social, con null para el valor desconocido.

## Productos reportados por Open Food Facts

La consulta por código usa HTTPS y API v3.6 para alimentos y solicita contexto chileno y español mediante cc=cl y lc=es. El campo environmental_score_score es el indicador numérico y environmental_score_grade identifica la calificación aplicable. Se documentan los nombres históricos ecoscore_* en el historial de versiones. Se seleccionan nombre, marca, cantidad textual, ingredientes, etiquetas, países y categorías reportados, actualización y Green-Score. Cada atributo se identifica por su campo externo y su disponibilidad. La fecha de consulta corresponde al momento en que se descargó la respuesta. La fecha de actualización corresponde a last_modified_t en segundos Unix. Los países reportados no acreditan existencia comercial en Chile.

La base de Open Food Facts usa ODbL 1.0 y su contenido individual usa Database Contents License. La ficha muestra el nombre del proveedor y enlaza a la página del producto. La caché está separada y es temporal. Antes de redistribuir o combinar datos en almacenamiento persistente, revisar las obligaciones de atribución y compartir bajo la misma licencia cuando corresponda. [API y licencias](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) · [Historial del esquema](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/ref-api-and-product-schema-change-log/) · [Metodología ambiental](https://openfoodfacts.github.io/openfoodfacts-server/dev/ref-perl-pod/ProductOpener/EnvironmentalScore.html)

La comprobación real se hizo con el código 3274080005003 publicado en el ejemplo oficial de staging. Devolvió HTTP 200, product_found y calificación not-applicable sin puntuación numérica. Las respuestas Jest son casos controlados y no alimentan el catálogo.

## Datos de la optimización

La mochila usa el catálogo de simulación en SQLite. Cada compra conserva el costo por envase, la fecha y la fuente de la observación, el precio unitario comparable, y ambas evidencias con valor, fuente, clasificación y método. Cuando existe una cotización original, las alternativas deben compartir su fecha y fuente. Sin cotización original se puede elegir una alternativa simulada compatible y fechada, pero el ahorro de la cesta cubierta queda desconocido si incluye esa necesidad.

El 30 de noviembre de 2026 se hizo una lectura limitada de producción de Open Food Facts v3.6 con el código de su ejemplo oficial 3274080005003. Respondió HTTP 200 con product_found y calificación not-applicable, sin Green-Score numérico. Es una comprobación separada de la lectura de staging de 004 y de las pruebas con mocks. Los datos externos no intervienen en las listas de esta fase.

## Datos de sustitución

El ranking usa productos simulados con categoría, grupo y dimensión de unidad compatibles, y cotizaciones del mismo escenario chileno en CLP. La referencia y el candidato deben compartir fecha, fuente y clasificación del precio. Los productos de Open Food Facts carecen de grupo y cotización local comparables y quedan fuera del ranking. Cada evidencia conserva su método, fuente y clasificación. Una pareja con información faltante o incompatible produce una diferencia desconocida.

La taxonomía local representa uso culinario general. Para leche se separan los registros que declaran explícitamente «sin lactosa» o «deslactosada» en su nombre o descripción. Esa separación evita mezclar declaraciones conocidas. El dataset no verifica cumplimiento de dietas, alérgenos ni certificaciones y una declaración ausente permanece desconocida.

La comparación avanzada consulta únicamente el catálogo SQLite. El historial conserva las cotizaciones, valores y procedencia del resultado calculado. El dashboard usa esas instantáneas simuladas y conserva las dimensiones desconocidas. [Planificación local](PLANNING.md)
