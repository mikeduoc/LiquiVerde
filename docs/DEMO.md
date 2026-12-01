# Demostración de LiquiVerde

El recorrido usa una necesidad de arroz para mostrar cómo cambian el costo efectivo, el ahorro y los indicadores al comparar envases y optimizar una lista. Usa un perfil nuevo del navegador para empezar con selección, lista e historial vacíos.

## Arranque

Desde la raíz, con Docker en modo Linux y el complemento Compose, ejecuta:

```sh
docker compose up --build -d --wait --wait-timeout 120
docker compose ps -a
```

Abre [LiquiVerde](http://127.0.0.1:8080). `initialize` debe haber terminado con código 0, y `api` y `web` deben estar saludables. [Puertos y arranque alternativo](DEPLOYMENT.md)

## Recorrido

1. **Catálogo.** Busca «arroz» o filtra la categoría **Arroz**. La búsqueda devuelve diez productos. El ejemplo de 1 kg y 1.490 CLP corresponde a [demo-01](http://127.0.0.1:8080/#/producto/demo-01).
2. **Consultar código.** Introduce `TEST-001` y pulsa **Consultar código**. Con los pesos predeterminados, la ficha local muestra **71,86 puntos y 100 % de cobertura**, con 96,72 puntos económicos, 50 ambientales y 40 sociales. Como consulta externa opcional, prueba el GTIN `3274080005003`. Su ficha depende de la red y los datos publicados por Open Food Facts.
3. **Comparador.** Pulsa **Comparar** en las fichas de `demo-01` y del [formato de 250 g](http://127.0.0.1:8080/#/producto/demo-arroz-1-1), identificado como `demo-arroz-1-1`. En **Comparador**, elige **900 g** como cantidad común y pulsa **Calcular costos**. El formato pequeño cuesta 430 CLP por envase y requiere cuatro para cubrir la cantidad, por **1.720 CLP**. El formato de 1 kg requiere uno por **1.490 CLP**. Ambos dejan 100 g de excedente. El formato pequeño tiene evidencia ambiental desconocida.
4. **Sustitución.** Vuelve a `demo-01` y pulsa **Buscar alternativas** con **1 kg** y el perfil **Equilibrado**. El candidato `demo-arroz-1-4` de Valle Claro obtiene **84 puntos**, cuesta **1.470 CLP** y tiene cobertura completa. Conserva el producto original como necesidad para mostrar el ahorro en el siguiente paso.
5. **Mi lista.** Agrega `demo-01`, deja una necesidad obligatoria de **1 kg**, activa **Aceptar alternativas**, fija **1.500 CLP** y elige **Equilibrado**. Pulsa **Optimizar lista**. El resultado factible elige `demo-arroz-1-4` por 1.470 CLP, deja 30 CLP de presupuesto y obtiene **20 CLP de ahorro simulado (~1,34 %)** sobre el original comparable de 1.490 CLP. Las diferencias son **+30 puntos ambientales y 0 sociales**.
6. **Historial y dashboard.** Pulsa **Guardar optimización**, abre **Dashboard** y recarga la página. Con este único registro, el agregado conserva los 20 CLP de ahorro neto y las mismas diferencias de puntos. En el historial pulsa **Recuperar lista** y confirma si hay un borrador. La solicitud recuperada vuelve a **Mi lista** y una nueva optimización usa el catálogo disponible en ese momento.
7. **Cámara y PWA.** En **Consultar código**, pulsa **Activar cámara** y concede el permiso si el navegador lo solicita. Usa el código comercial impreso en un envase y confirma la consulta con el botón. `TEST-001` se introduce manualmente. En la versión de Compose, usa la opción de instalación si tu navegador la ofrece. Tras la primera carga, puedes recargar sin red y ver el historial guardado. Las búsquedas y las nuevas optimizaciones requieren conexión con el servidor. La prueba automatizada usa vídeo sintético en Edge. La cámara física y el lanzamiento desde el icono instalado quedan por verificar.

Los precios, el ahorro y los puntos del ejemplo proceden del escenario simulado. Los importes guardados representan decisiones de planificación y los puntos son indicadores adimensionales. [Fuentes de datos](DATA_SOURCES.md) · [Historial y agregados](PLANNING.md#historial-y-agregados)

## Comprobación por HTTP

Swagger local documenta las diez operaciones en [`/api/docs`](http://127.0.0.1:8080/api/docs). Selección de consultas reproducibles en PowerShell.

```powershell
$api = 'http://127.0.0.1:8080/api'
Invoke-RestMethod "$api/products?q=arroz"
Invoke-RestMethod "$api/products/barcode/TEST-001/analysis"
Invoke-RestMethod "$api/comparisons/products?ids=demo-01,demo-arroz-1-1&quantity=900&unit=g"
Invoke-RestMethod "$api/products/demo-01/substitutes?quantity=1&unit=kg&limit=1"
$body = @{
  budget = 1500
  needs = @(@{
    productId = 'demo-01'
    quantity = 1
    unit = 'kg'
    required = $true
    allowAlternatives = $true
  })
} | ConvertTo-Json -Depth 4
Invoke-RestMethod "$api/shopping-lists/optimize" -Method Post -ContentType 'application/json' -Body $body
```

## Defensa técnica

| Algoritmo | Elección y límite |
|---|---|
| Scoring | Normaliza precios unitarios dentro de un escenario comparable y pondera dimensiones en 0–100. Informa la cobertura junto con la puntuación para que el usuario pueda interpretar datos faltantes. Una puntuación parcial solo es comparable bajo dimensiones, pesos y métodos compatibles. |
| Mochila multiobjetivo | La programación dinámica explora elecciones de costo entero, conserva estados dominantes y reconstruye una compra por necesidad. Optimiza primero la prioridad opcional cubierta y luego la utilidad ponderada con un presupuesto compartido. Al superar los límites de cómputo devuelve un error. |
| Sustitución inteligente | Ordena equivalentes para una sola necesidad según costo de envases y evidencia comparable. Mantener todos los pesos en el denominador evita premiar dimensiones desconocidas. La equivalencia culinaria y el umbral de cobertura limitan el ranking. |

[Fórmulas, complejidad y pruebas](ALGORITHMS.md)

## Verificación

Con Node 24 y la [instalación npm completada](../README.md#nodejs-y-npm), ejecuta los siguientes comandos desde la raíz. Deja Compose iniciado para el smoke HTTP y la prueba de cámara y PWA, que requiere Edge en Windows o una ruta alternativa en `LIQUIVERDE_EDGE`.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
node docker/smoke.cjs http://127.0.0.1:8080
node apps/web/test/pwa-camera.cjs http://127.0.0.1:8080
```

La suite contiene 190 pruebas. El caso exhaustivo de la mochila compara 300 escenarios. Para cerrar la demo y dejar el volumen de SQLite disponible, ejecuta `docker compose down`.
