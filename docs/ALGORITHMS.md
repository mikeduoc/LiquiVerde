# Diseño pendiente de implementación

Para la mochila, formar grupos de opciones que cubran la cantidad requerida en kg, litros o unidades con envases enteros. Elegir exactamente una opción por necesidad obligatoria. Cada opcional admite omisión. El costo C debe cumplir C ≤ B en CLP enteros. Primero maximizar lexicográficamente la suma de prioridades positivas de opcionales cubiertos. Entre soluciones de igual prioridad, maximizar 0,50 E + 0,35 A + 0,15 S. Los pesos se podrán modificar con suma uno.

Para B > 0, E = 1 − C/B. Si B = 0 solo caben opciones gratuitas y E = 1. Para evidencia completa, A y S son medias de señales normalizadas en [0,1], ponderadas por importancia de necesidad. Así cada objetivo permanece entre cero y uno al crecer la cesta. Comparar necesidades y cantidades equivalentes para afirmar ahorro o impacto.

Con señales faltantes, calcular cada media sobre la evidencia disponible y publicar por separado la fracción ponderada cubierta de la cesta seleccionada. Un componente enteramente desconocido queda ausente. Para rankings, validar la propuesta de cobertura conjunta ≥ 70 % y comparar escenarios con cobertura comparable. Renormalizar pesos sobre componentes disponibles solo bajo la política de comparabilidad acordada. Nunca asignar cero o uno a una observación ausente.

Con denominadores variables, conservar en los estados de programación dinámica costos, prioridades y sumas ponderadas con sus denominadores. Podar únicamente estados con dominancia demostrada para la misma cobertura. Guardar predecesores para reconstrucción. Contrastar con enumeración exhaustiva en instancias pequeñas y medir memoria y tiempo hasta 30 necesidades, 10 alternativas y 500.000 CLP antes de adoptar esos límites.

El scoring futuro explicará sus componentes por producto. La sustitución comparará opciones equivalentes por costo total para la cantidad requerida y evidencia comparable. El ahorro será la diferencia firmada de costos de cestas equivalentes. Sin factores comparables de emisiones, informar variación en puntos ambientales. Una puntuación no representa kg CO₂e.

## Normalización implementada en el catálogo

La cantidad comparable se obtiene dividiendo los gramos por 1000 para expresarlos en kg y los mililitros por 1000 para expresarlos en L. kg, L y unidad mantienen su cantidad. El precio comparable en CLP es el precio entero del envase dividido por esa cantidad. La API conserva el cociente sin redondear y la interfaz lo muestra al CLP más cercano. Por ejemplo, 1290 CLP por 500 g equivalen a 2580 CLP/kg. Los grupos del dataset exigen la misma categoría y dimensión de medida. Las unidades incompatibles carecen de conversión.
