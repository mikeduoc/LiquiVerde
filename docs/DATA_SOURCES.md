# Dataset de demostración
data/products.json contiene 100 productos ficticios con identificador estable, marca opcional, grupo, contenido del envase, unidad y precio entero en CLP. La procedencia y clasificación acompañan cada fila y sus observaciones. Los valores ambientales y sociales son señales simuladas adimensionales entre 0 y 1. null significa ausencia de evidencia. Los códigos con prefijo TEST- son identificadores de prueba. El conjunto no atribuye certificaciones ni emisiones medidas.

El seed actualiza solo los identificadores de demostración en una transacción y conserva otros registros. Una futura integración con Open Food Facts deberá documentar procedencia por atributo y distinguir datos reportados, estimados y simulados.

La carga valida el array completo antes de la transacción. Requiere ID único de demostración con prefijo demo-, nombre, grupo, marca opcional, cantidad positiva, unidad g, kg, ml, L o unidad, con dimensión coherente en cada grupo, precio entero CLP entre 0 y 2147483647, fuente y clasificación simulado. Ambas señales deben estar presentes como null o número entre 0 y 1. El contrato corresponde al dataset de demostración de esta fase.

Las diez categorías contienen diez productos cada una. Arroz, pastas, leche, huevos, legumbres, aceites, conservas, cereales, harinas y otros alimentos. Hay distintos envases y precios por familia. Los grupos reúnen usos comparables para ejercicios posteriores, sin validar equivalencia nutricional. Se conservaron los seis ID iniciales.

La fecha 2026-11-30 identifica la generación del escenario. La fuente del precio se guarda en su propia observación. Producto y evidencias conservan la fuente del escenario. Las marcas declaradas ficticias, los precios y las señales tienen fines de prueba. Cada producto tiene un precio en CLP y dos registros de evidencia, ambiental y social, con null para el valor desconocido.
