# Diseño pendiente de implementación

Para la mochila, formar grupos de opciones que cubran la cantidad requerida en kg, litros o unidades con envases enteros. Elegir exactamente una opción por necesidad obligatoria. Cada opcional admite omisión. El costo C debe cumplir C ≤ B en CLP enteros. Primero maximizar lexicográficamente la suma de prioridades positivas de opcionales cubiertos. Entre soluciones de igual prioridad, maximizar 0,50 E + 0,35 A + 0,15 S. Los pesos se podrán modificar con suma uno.

Para B > 0, E = 1 − C/B. Si B = 0 solo caben opciones gratuitas y E = 1. Para evidencia completa, A y S son medias de señales normalizadas en [0,1], ponderadas por importancia de necesidad. Así cada objetivo permanece entre cero y uno al crecer la cesta. Comparar necesidades y cantidades equivalentes para afirmar ahorro o impacto.

Con señales faltantes, calcular cada media sobre la evidencia disponible y publicar por separado la fracción ponderada cubierta de la cesta seleccionada. Un componente enteramente desconocido queda ausente. Para rankings, validar la propuesta de cobertura conjunta ≥ 70 % y comparar escenarios con cobertura comparable. Renormalizar pesos sobre componentes disponibles solo bajo la política de comparabilidad acordada. Nunca asignar cero o uno a una observación ausente.

Con denominadores variables, conservar en los estados de programación dinámica costos, prioridades y sumas ponderadas con sus denominadores. Podar únicamente estados con dominancia demostrada para la misma cobertura. Guardar predecesores para reconstrucción. Contrastar con enumeración exhaustiva en instancias pequeñas y medir memoria y tiempo hasta 30 necesidades, 10 alternativas y 500.000 CLP antes de adoptar esos límites.

El scoring implementado explica sus componentes por producto. La sustitución comparará opciones equivalentes por costo total para la cantidad requerida y evidencia comparable. El ahorro será la diferencia firmada de costos de cestas equivalentes. Sin factores comparables de emisiones, informar variación en puntos ambientales. Una puntuación no representa kg CO₂e.

## Normalización implementada en el catálogo

La cantidad comparable se obtiene dividiendo los gramos por 1000 para expresarlos en kg y los mililitros por 1000 para expresarlos en L. kg, L y unidad mantienen su cantidad. El precio comparable en CLP es el precio entero del envase dividido por esa cantidad. La API conserva el cociente sin redondear y la interfaz lo muestra al CLP más cercano. Por ejemplo, 1290 CLP por 500 g equivalen a 2580 CLP/kg. Los grupos del dataset exigen la misma categoría y dimensión de medida. Las unidades incompatibles carecen de conversión.

## Scoring de sostenibilidad implementado

La función pura recibe las dimensiones en 0–100 y los pesos económico, ambiental y social. Los pesos predeterminados son 0,50, 0,35 y 0,15. Los personalizados deben ser finitos y no negativos, con suma 1 dentro de 1e-9.

**Económico.** Se toma la observación más reciente del producto con desempate por ID. Solo se evalúan precios simulados del escenario chileno en CLP. Se toma como máximo una observación por producto alternativo con la misma fecha, moneda, mercado, categoría, grupo, unidad normalizada, fuente y clasificación. L y H son mínimo y máximo de los precios unitarios del conjunto que incluye el producto evaluado. Con al menos dos productos y H > L, E = 100 × (1 − clamp((p − L)/(H − L), 0, 1)). En los demás casos, E es null. Ejemplo con p = 1500, L = 1000 y H = 2000 CLP/kg. E = 50.

**Ambiental y social.** Un indicador simulado atribuible a su escenario se multiplica por 100. Cero es un valor válido y null significa evidencia no disponible. Para un producto externo solo se usa el Green-Score numérico en 0–100 con calificación aplicable. Nutri-Score queda fuera del cálculo. Las etiquetas externas se presentan como reportadas y carecen de una metodología social compatible en esta fase. El precio externo y la dimensión social quedan en null.

**Agregación.** Con pesos positivos activos, sea D el conjunto de dimensiones disponibles con peso positivo. La puntuación completa es Σ(wᵢ × sᵢ). La parcial es Σ(wᵢ × sᵢ) / Σ(wᵢ), con ambas sumas sobre D. La salida se limita a 100 para absorber el margen numérico de los pesos. Cobertura = Σ(wᵢ sobre D) / Σ(wᵢ de todos los pesos). El estado es completo si todas las dimensiones activas tienen datos, parcial si solo algunas los tienen e indisponible si D está vacío. En ese último caso no se devuelve puntuación numérica. Con E=80, A=60 y S=40 se obtienen 67 puntos y 100 % de cobertura. Sin S se obtienen 61/0,85 = 71,76 puntos y 85 % de cobertura.

El umbral preliminar de cobertura del 70 % es una condición para futuros rankings. La mochila debe evaluar también la comparabilidad de las dimensiones, pesos y metodologías y mantener el presupuesto en CLP como restricción estricta. Los índices ambientales reportados y simulados no son intercambiables. Ninguno equivale a kg CO₂e.
