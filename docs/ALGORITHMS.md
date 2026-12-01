# Algoritmos de LiquiVerde

## Diseño inicial de la mochila

La formulación inicial proponía formar grupos de opciones que cubran la cantidad requerida en kg, litros o unidades con envases enteros. Elegir exactamente una opción por necesidad obligatoria. Cada opcional admite omisión. El costo C debe cumplir C ≤ B en CLP enteros. Primero maximizar lexicográficamente la suma de prioridades positivas de opcionales cubiertos. Entre soluciones de igual prioridad, maximizar 0,50 E + 0,35 A + 0,15 S. Los pesos se podrán modificar con suma uno.

Para B > 0, E = 1 − C/B. Si B = 0 solo caben opciones gratuitas y E = 1. Para evidencia completa, A y S son medias de señales normalizadas en [0,1], ponderadas por importancia de necesidad. Así cada objetivo permanece entre cero y uno al crecer la cesta. Comparar necesidades y cantidades equivalentes para afirmar ahorro o impacto.

Con señales faltantes, calcular cada media sobre la evidencia disponible y publicar por separado la fracción ponderada cubierta de la cesta seleccionada. Un componente enteramente desconocido queda ausente. Para rankings, validar la propuesta de cobertura conjunta ≥ 70 % y comparar escenarios con cobertura comparable. Renormalizar pesos sobre componentes disponibles solo bajo la política de comparabilidad acordada. Nunca asignar cero o uno a una observación ausente.

La propuesta inicial consideraba denominadores variables. En ese diseño se conservarían en los estados de programación dinámica costos, prioridades y sumas ponderadas con sus denominadores. Podar únicamente estados con dominancia demostrada para la misma cobertura. Guardar predecesores para reconstrucción. Contrastar con enumeración exhaustiva en instancias pequeñas y medir memoria y tiempo hasta 30 necesidades, 10 alternativas y 500.000 CLP antes de adoptar esos límites.

El scoring implementado explica sus componentes por producto. La sustitución compara opciones equivalentes por costo total para la cantidad requerida y evidencia comparable. El ahorro será la diferencia firmada de costos de cestas equivalentes. Sin factores comparables de emisiones, informar variación en puntos ambientales. Una puntuación no representa kg CO₂e.

## Normalización implementada en el catálogo

La cantidad comparable se obtiene dividiendo los gramos por 1000 para expresarlos en kg y los mililitros por 1000 para expresarlos en L. kg, L y unidad mantienen su cantidad. El precio comparable en CLP es el precio entero del envase dividido por esa cantidad. La API conserva el cociente sin redondear y la interfaz lo muestra al CLP más cercano. Por ejemplo, 1290 CLP por 500 g equivalen a 2580 CLP/kg. Los grupos del dataset exigen la misma categoría y dimensión de medida. Las unidades incompatibles carecen de conversión.

## Scoring de sostenibilidad implementado

La función pura recibe las dimensiones en 0–100 y los pesos económico, ambiental y social. Los pesos predeterminados son 0,50, 0,35 y 0,15. Los personalizados deben ser finitos y no negativos, con suma 1 dentro de 1e-9.

**Económico.** Se toma la observación más reciente del producto con desempate por ID. Solo se evalúan precios simulados del escenario chileno en CLP. Se toma como máximo una observación por producto alternativo con la misma fecha, moneda, mercado, categoría, grupo, unidad normalizada, fuente y clasificación. L y H son mínimo y máximo de los precios unitarios del conjunto que incluye el producto evaluado. Con al menos dos productos y H > L, E = 100 × (1 − clamp((p − L)/(H − L), 0, 1)). En los demás casos, E es null. Ejemplo con p = 1500, L = 1000 y H = 2000 CLP/kg. E = 50.

**Ambiental y social.** Un indicador simulado atribuible a su escenario se multiplica por 100. Cero es un valor válido y null significa evidencia no disponible. Para un producto externo solo se usa el Green-Score numérico en 0–100 con calificación aplicable. Nutri-Score queda fuera del cálculo. Las etiquetas externas se presentan como reportadas y carecen de una metodología social compatible en esta fase. El precio externo y la dimensión social quedan en null.

**Agregación.** Con pesos positivos activos, sea D el conjunto de dimensiones disponibles con peso positivo. La puntuación completa es Σ(wᵢ × sᵢ). La parcial es Σ(wᵢ × sᵢ) / Σ(wᵢ), con ambas sumas sobre D. La salida se limita a 100 para absorber el margen numérico de los pesos. Cobertura = Σ(wᵢ sobre D) / Σ(wᵢ de todos los pesos). El estado es completo si todas las dimensiones activas tienen datos, parcial si solo algunas los tienen e indisponible si D está vacío. En ese último caso no se devuelve puntuación numérica. Con E=80, A=60 y S=40 se obtienen 67 puntos y 100 % de cobertura. Sin S se obtienen 61/0,85 = 71,76 puntos y 85 % de cobertura.

El umbral preliminar de cobertura del 70 % es una condición para futuros rankings. La mochila debe evaluar también la comparabilidad de las dimensiones, pesos y metodologías y mantener el presupuesto en CLP como restricción estricta. Los índices ambientales reportados y simulados no son intercambiables. Ninguno equivale a kg CO₂e.

## Mochila implementada en 005

### Alternativas y restricciones

Cada necesidad obligatoria elige una alternativa. Cada opcional elige una alternativa o la omisión explícita y tiene prioridad entera entre 1 y 1000. Se rechazan productos repetidos y necesidades con la misma categoría, grupo y dimensión de unidad. La política evita contabilizar dos veces una necesidad equivalente. El producto original se incluye cuando tiene precio y unidad válidos. Si se habilitan sustituciones, compiten productos del mismo grupo, categoría, dimensión y escenario. Cada alternativa usa un solo producto y una cantidad entera de envases. La cantidad se representa en millonésimas de kg, L o unidad, con hasta 1000 unidades base por necesidad y unidades individuales enteras. Si r es la cantidad solicitada y q la cantidad del envase, se compran ceil(r/q) envases. La cantidad adquirida es q multiplicada por los envases y el excedente es la diferencia con r.

El presupuesto entero B y el costo total C están en CLP y se exige C ≤ B. Si alguna necesidad obligatoria carece de alternativa se informa inviabilidad con los IDs y mínimo desconocido. En los demás casos, el mínimo es la suma de los costos mínimos de las necesidades obligatorias. Si B es inferior, se devuelve inviabilidad con ese costo.

### Objetivo, exactitud y reconstrucción

Primero se maximiza la suma de prioridades de las necesidades opcionales compradas. Para esa prioridad se maximiza F = wE × E + wA × A + wS × S. Si B > 0, E = 1 − C/B. Con B = 0 solo se admiten compras gratuitas y E = 1. El costo es la única contribución económica. Para N necesidades, las dimensiones A y S suman el indicador por necesidad seleccionada y dividen por N. Se usa el mismo denominador para todas las soluciones de una solicitud. La ausencia de evidencia y las omisiones aportan un límite inferior de cero al optimizador. El dato observado sigue siendo null cuando falta. Factibilidad y cobertura se informan por separado y el umbral del 70 % no elimina compras.

Los pesos predeterminados son 0,50 / 0,35 / 0,15. Los personalizados son finitos, no negativos, tienen cuatro decimales como máximo y suman 1 con tolerancia 1e-9. La utilidad convierte los pesos a enteros en escala 10000 y las señales a milésimas. La comparación por costo y evidencia usa enteros exactos. Para B positivo, al multiplicar F por 10000 × 1000 × N × B y retirar su término constante, el orden queda dado por B × beneficio − pesoE × 1000 × N × C. Para B cero basta el beneficio. En ambos casos los enteros permanecen dentro del rango exacto de Number bajo los límites fijados.

Se guarda un mapa disperso de costos por grupo. Para un costo dado se conserva la mayor prioridad y luego el mayor beneficio ambiental y social ponderado. Se recorren los costos en orden ascendente y se poda un estado cuando otro más barato tiene mayor prioridad, o la misma prioridad y beneficio igual o mayor. Cualquier continuación del estado descartado se puede aplicar al otro con igual o menor costo, porque las alternativas de grupos futuros son independientes. El desempate final prefiere costo menor y, si persiste, el orden de alternativas desde la última necesidad hasta la primera. Se prueba original primero, alternativas por ID y omisión primero en grupos opcionales. Los punteros a estados anteriores reconstruyen una compra u omisión por necesidad.

Con K alternativas por grupo y presupuesto B discreto, el peor caso de tiempo es O(N × (K + log(B+1)) × (B+1)). El ordenamiento de cada frontera aporta el término logarítmico. El espacio es O(N × (B+1)) por reconstrucción y O(B+1) para el mapa de la etapa. Los límites son 30 necesidades, 10 alternativas de compra por necesidad y 500.000 CLP. El motor aborta con 422 al superar tres millones de transiciones examinadas, 250.000 estados acumulados para reconstrucción o diez alternativas válidas en un grupo. Conserva la exactitud de toda solución devuelta y no devuelve resultados parciales al alcanzar un límite.

### Ahorro y diferencias de sostenibilidad

Ahorro = original comparable − optimizado y porcentaje = 100 × ahorro/original comparable si ese costo es positivo. Se conserva el signo. El original comparable contiene solo las necesidades cubiertas, con las cantidades solicitadas en común. Los costos de envases completos pueden diferir por excedente. La reducción por omisión se informa por separado como el costo original de las necesidades omitidas. Sin costo de referencia suficiente se devuelve null.

Para cada dimensión se comparan las medias en 0–100 sobre los pares de necesidades cubiertas donde ambas compras tienen valor de igual método, fuente y clasificación. Se informan cobertura original, optimizada y de pares para ese conjunto, así como cobertura optimizada sobre toda la solicitud. Si no hay pares, la diferencia es null. Son puntos de sostenibilidad simulados y se mantienen separados de cualquier estimación de emisiones.

### Verificación y rendimiento

Una enumeración recursiva independiente con aritmética BigInt comparó factibilidad, prioridad, costo, objetivo y desempate en 300 escenarios reproducibles. En Windows con Node 24.22.3, el caso representativo de 30 necesidades × 10 alternativas con presupuesto de 500.000 CLP registró 28.982 transiciones, pico de 613 costos por etapa y 2.993 estados retenidos acumulados. En 25 corridas tras cinco calentamientos, la mediana fue 1,17 ms y el percentil 95, 1,48 ms para el motor puro. Un caso adverso de igual tamaño detuvo el cálculo por el límite de estados en 68–79 ms en tres corridas. Estos tiempos excluyen SQLite, HTTP y navegador.

## Sustitución inteligente implementada en 006

El ranking toma un producto local y una necesidad. Coinciden categoría, grupo de uso, dimensión de unidad, clasificación y fuente de producto. La cotización simulada del candidato debe compartir fecha, fuente, clasificación, mercado CL y moneda CLP con la del original. El filtro para leche separa declaraciones explícitas de ausencia de lactosa. Para otras restricciones alimentarias se conserva la limitación del dataset. Si no hay precio original comparable, las listas se devuelven vacías. Se excluye el original del ranking y se conserva como referencia.

La cantidad se normaliza mediante la misma regla de la mochila. Con cantidad requerida r y envase q se compran ceil(r/q) envases completos de un solo producto. El costo C multiplica ese número por el precio del envase. Cantidad adquirida y excedente se informan en unidad base. El precio por kg, L o unidad describe el envase, mientras que C describe todo lo que hay que comprar. Ahorro = C original − C candidato y porcentaje = 100 × ahorro/C original si C original es positivo. Si el original es gratis se conserva el ahorro firmado y el porcentaje queda en null.

Sea L el menor costo efectivo y H el mayor, calculados una sola vez con el original y todos los candidatos válidos de la consulta. E = 100 × (H − C)/(H − L). Si H = L, se asigna un E común de 100 y el costo no distingue candidatos. A y S son los valores en 0–100 de la alternativa si existe una pareja con el original de mismo método, fuente, escala y clasificación. Se informa candidato − original por dimensión. Los valores desconocidos conservan null.

La utilidad R = Σ(wᵢ × sᵢ)/Σ(wᵢ) usa todos los pesos en el denominador y cero únicamente como límite inferior del numerador para una dimensión no comparable. La cobertura divide el peso de las dimensiones comparables por la suma de todos los pesos. Los pesos predeterminados son 0,50 / 0,35 / 0,15 y se aceptan pesos personalizados con tolerancia de suma 1e-9. La referencia usa sus propios valores conocidos, la misma escala de E y el mismo denominador. Una alternativa solo mejora según preferencias si supera esa utilidad y tiene al menos 70 % de cobertura. El umbral es del proyecto.

Las opciones elegibles preceden a las de cobertura insuficiente. Dentro de cada sección se desempata por utilidad descendente, costo ascendente, cobertura descendente, excedente ascendente e ID ascendente. El orden conserva primero la preferencia solicitada y después favorece desembolso, evidencia y menor excedente. Las menciones específicas de costo, ambiente y sociedad solo se emiten para una mejora estricta en la dimensión correspondiente. La selección se calcula sobre todos los candidatos válidos antes del límite de presentación. Evaluar M candidatos usa O(M) tiempo y espacio, y ordenarlos lleva O(M log M) tiempo. La clasificación para una sola necesidad no optimiza una cesta sujeta a un presupuesto compartido.

Para 1 kg de demo-01, el original cuesta 1490 CLP. Entre 9 alternativas, 6 alcanzan el umbral con los pesos predeterminados. El rango completo es 1470–2840 CLP. demo-arroz-1-4 cuesta 1470 CLP, ahorra 20 CLP, sube de 50 a 80 puntos ambientales y empata en 40 sociales. Su utilidad es 0,50 × 100 + 0,35 × 80 + 0,15 × 40 = 84 con cobertura completa. La respuesta con limit=1 conserva los conteos y el rango completos.

## Comparación y agregación de resultados

El comparador usa quantityTicks, purchase y las reglas existentes de equivalencia. El dashboard resume resultados guardados mediante el cociente de sumas comparables y medias de diferencias en puntos. Los tres algoritmos conservan sus fórmulas. [Reglas y ejemplos numéricos](PLANNING.md)
