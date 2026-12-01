# Comparador, historial y dashboard

Grupo Lagos incluye comparador y dashboard como bonus en la página 1. La persistencia, el historial, el máximo de cuatro productos y el límite de guardado son decisiones del proyecto. La lista optimizada sigue siendo parte del núcleo obligatorio.

## Comparar compras

Agrega entre dos y cuatro productos locales desde el catálogo, una ficha o una alternativa con cobertura suficiente. El comparador conserva su orden y permite quitar elementos, abrir fichas y sumar otro producto a la lista. El endpoint `GET /api/comparisons/products?ids=demo-01,demo-arroz-1-1&quantity=900&unit=g` calcula la selección con las funciones existentes de compra. React obtiene la puntuación de cada ficha por la API de análisis con sus pesos predeterminados.

La cantidad común empieza con un envase del primer producto y se muestra en la unidad normalizada. Categoría, grupo, dimensión, procedencia, clasificación y compatibilidad de uso deben coincidir. Se aplica la distinción existente de declaraciones de ausencia de lactosa. La comparación de precios exige también la misma fecha, fuente, moneda y mercado. Si falla la equivalencia, la vista muestra las compras individuales por envase e informa la incompatibilidad. Para indicadores ambientales y sociales solo hay destacados cuando la selección completa tiene valores de la misma metodología, fuente y clasificación. La cobertura se muestra como disponibilidad de datos. Los destacados por criterio pueden empatar.

Para 900 g, `demo-01` requiere un envase de 1 kg por 1.490 CLP. `demo-arroz-1-1` requiere cuatro envases de 250 g por 1.720 CLP. Su envase cuesta 430 CLP, el menor precio por envase, mientras que el primer producto tiene menor precio unitario y costo efectivo. Ambos adquieren 1 kg y dejan 100 g de excedente. La dimensión social empata. El indicador ambiental desconocido del formato de 250 g impide destacar esa dimensión.

## Almacenamiento del navegador

Las claves son `liquiverde:draft:v1`, `liquiverde:history:v1` y `liquiverde:comparison:v1`. Cada documento usa un sobre JSON con `version: 1` y un campo `data`. El borrador conserva la lista, el presupuesto, las preferencias, la prioridad y las decisiones de sustitución. La selección conserva IDs y consulta datos vigentes al abrir. Los campos numéricos en edición se guardan como cadenas acotadas y se validan como una solicitud separada antes de optimizar.

La lectura valida la versión, los tipos, unidades y referencias, los límites y la consistencia entre solicitud y resultado. Una fila dañada o duplicada se omite y se informa. Otros registros válidos se preservan. Los fallos de cuota o acceso se muestran en la interfaz. Borrador y comparación pueden seguir usándose en la sesión si falla la escritura. Una escritura de historial fallida conserva su última versión y la optimización sigue disponible para reintentar. React muestra el contenido del navegador como texto. El optimizador recibe solo identificadores, cantidades, pesos y opciones validadas y consulta sus propios precios en SQLite.

El almacenamiento pertenece al origen y perfil del navegador. Los puertos 5173 y 18092 tienen almacenamientos independientes. Limpiar datos o cerrar el último perfil privado puede eliminar registros. El historial sirve como registro local de simulaciones. Carece de autenticación, sincronización entre pestañas o dispositivos y respaldo permanente. Dos pestañas pueden sobrescribir cambios con la última escritura. [Comportamiento de localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

## Historial y agregados

Guardar es una acción explícita. Se admite un máximo de 50 registros o 1.500.000 caracteres por documento, el límite que se alcance primero. Un guardado conserva fecha, ID de cálculo, solicitud, borrador y el resultado completo del backend con su metodología y clasificación. Se pueden archivar resultados factibles e inviables. Se bloquean dobles guardados del mismo cálculo. Se puede eliminar un registro, vaciar el historial con confirmación o recuperar la solicitud, con confirmación si existe un borrador. Recuperar deja los precios históricos intactos. Optimizar de nuevo usa el catálogo vigente. Cambiar la solicitud desactiva la vista y el guardado del resultado previo hasta que el borrador vuelva a coincidir o se ejecute otro cálculo.

El ahorro neto suma ahorros firmados de resultados factibles con costo original comparable y ahorro conocido. Costos acumulados y porcentaje usan el mismo conjunto. El porcentaje es 100 × ahorro neto ÷ costos originales comparables. Con denominador cero se muestra como desconocido. El gasto evitado por omisiones se suma aparte y se identifican los registros excluidos. Por ejemplo, registrar un ahorro de 1.000 CLP sobre 2.000 y un aumento de 200 CLP sobre 8.000 da 800 CLP netos sobre 10.000, equivalente a 8 %.

Cada dimensión usa la media aritmética de las diferencias en puntos de las optimizaciones factibles con pares comparables y metodología vigente. Cada optimización incluida pesa una vez en la media. También se muestra la media de sus coberturas de pares y el número de registros incluidos. Las dimensiones sin datos comparables quedan desconocidas. Los puntos son indicadores normalizados y los importes son simulaciones de planificación.
