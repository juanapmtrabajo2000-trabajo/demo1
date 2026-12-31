# Gorgorath · Liga Bruma HD-2D

Duelo de acción en una caldera volcánica. La rama `hd2d-v2` conserva la lucha en dos fases y reemplaza el escenario de la primera versión con geometría 3D, materiales y efectos en Three.js. La primera versión sigue en `main`.

## Jugar

Descarga **Gorgorath-HD.html** con el botón de descarga del archivo en GitHub. Abre esa copia en Chrome, Firefox o Edge con WebGL 2 y aceleración gráfica. Incluye motor, arte y sonidos sintetizados. No requiere red. En móvil, gira la pantalla en horizontal. Pulsa **Iniciar duelo**.

| Acción | Control |
|---|---|
| Moverse | WASD o flechas |
| Corte lunar | Mantener J, Z o el botón izquierdo |
| Esquivar | Espacio y una dirección |
| Girar la cámara | Q y E |
| Acercar o alejar | Rueda del ratón |
| Pausar o continuar | Esc o P |
| Reiniciar desde la pausa | R |
| Sonido y pantalla completa | M y F |

Acércate hasta que el filo alcance al jefe. Al 50 % de vida, Gorgorath lanza dos proyectiles más por ráfaga y añade una onda a las erupciones. Cruza el anillo con la esquiva cuando esté llena la barra turquesa. En pantalla táctil hay un mando virtual y dos botones.

## Desarrollo

Con Node.js 22.12 o posterior, ejecuta en esta carpeta

```sh
npm ci
npm run dev
```

Abre la dirección local de Vite. Con `?arena` al final se obtiene una vista fija de la caldera sin personajes ni interfaz. La ruta `?test` expone el control de simulación para pruebas. Para generar una copia autónoma con las dependencias integradas, usa `npm run build`. El resultado se escribe en `dist/Gorgorath-HD.html`. Abre ese archivo directamente. El index.html del código fuente necesita Vite.

| Archivo | Función |
|---|---|
| src/world.js | Plataforma con desplazamiento de vértices, paredes de basalto, cristales, antorchas y cámara de 36° |
| src/stone.js | Texturas periódicas de 512 px generadas en memoria. Albedo, normales, oclusión, rugosidad y metalicidad |
| src/magma.js | GLSL del lago y las columnas de lava, con ruido, corrientes, costras y emisión |
| src/post.js | Render targets HDR cuando son compatibles, bloom por umbral, enfoque y oclusión aproximados por profundidad, curva de color y distorsión |
| src/battle.js | Planos orientados a cámara, efectos de partículas, mallas de corte y marcas de impacto |
| src/main.js | Entrada, simulación, colisiones, audio y minimapa |
| art/ | Atlas de cuatro poses del jefe, dieciséis del héroe y retrato de Lyra. Recursos generados para esta demo y adaptados a WebP |
| THREE-LICENSE.txt | Licencia de Three.js |

El escenario se construye en memoria. No hay modelos GLB ni una fotografía de fondo. La interfaz usa HTML y el minimapa usa un lienzo 2D.

## Comparación y límites visuales

La primera referencia guía la colocación del héroe, las ráfagas naranjas, el corte luminoso y el tamaño del enemigo. El jefe ocupa aproximadamente una cuarta parte de la anchura en la composición inicial. Su silueta es más compacta y el rostro apunta a la izquierda. Los personajes usan poses discretas. Las garras y la mandíbula cambian con el fotograma del atlas. No hay esqueleto independiente ni animación continua de cada articulación. La secuencia de ataque enlaza cuatro dibujos con un único tipo de daño.

De la segunda referencia se mantienen la roca irregular, el canal de magma, las paredes y el reflejo frío en el suelo. La demo conserva más rojo en las zonas laterales y las cascadas son más regulares. La niebla y el desenfoque aproximan profundidad. No hay trazado volumétrico ni simulación de fluidos o de humo. Las rocas tienen sombras precalculadas al dibujar la escena y los personajes tienen sombras de contacto móviles. La iluminación mágica se proyecta en el relieve y los sprites cambian de color al combatir.

## Pruebas y rendimiento

Se ejecutó el HTML empaquetado con Chromium y WebGL 2 bajo SwiftShader por CPU. Se comprobó con teclado el inicio, ataque, pausa y reinicio. En simulación controlada se verificaron derrota, transición de fase, victoria con tres gemas y reinicio a ocho gemas y 1000 puntos de jefe. No se ha probado en móvil físico ni en la GPU del jugador.

En una prueba de siete fotogramas tras el primero, a 960 × 540 con HDR activo, la mediana fue de 2352 ms por fotograma, unos 0,43 FPS. Esta medición incluye una lectura síncrona de píxel que fuerza la espera de la GPU virtual y coincidió con otra captura. Es demasiado lenta para jugar en ese entorno. No permite estimar los FPS de una tarjeta gráfica física. El bucle interactivo reduce la resolución si detecta tiempos altos, hasta el 56 % de la anchura inicial. La interfaz conserva su tamaño.

Las capturas de la entrega se han renderizado a 1920 × 1080. El vídeo de 12,31 segundos se capturó en una pasada anterior con el mismo motor y controles simulados a paso fijo, sin sonido, a 768 × 432 y 16 fotogramas por segundo de reproducción. Después se actualizó el retrato, el ornamento de vida, las marcas de impacto y la adaptación de resolución. El vídeo no mide fluidez en tiempo real.
