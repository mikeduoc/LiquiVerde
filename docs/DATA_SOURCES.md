# Dataset de demostración
data/products.json contiene seis productos ficticios con identificador estable, marca opcional, grupo, contenido del envase, unidad y precio entero en CLP. La procedencia y clasificación acompañan cada fila y sus observaciones. Los valores ambientales y sociales son señales simuladas adimensionales entre 0 y 1. null significa ausencia de evidencia. Ningún registro incluye código comercial, certificación o medición de emisiones.

El seed actualiza solo los identificadores de demostración en una transacción y conserva otros registros. Una futura integración con Open Food Facts deberá documentar procedencia por atributo y distinguir datos reportados, estimados y simulados.

La carga valida el array completo antes de la transacción. Requiere ID único de demostración con prefijo demo-, nombre, grupo, marca opcional, cantidad positiva, unidad kg/L/unidad coherente en cada grupo, precio entero CLP entre 0 y 2147483647, fuente y clasificación simulado. Ambas señales deben estar presentes como null o número entre 0 y 1. El contrato corresponde al dataset de demostración de esta fase.
