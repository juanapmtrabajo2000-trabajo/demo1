# Gorgorath · Liga Bruma

Duelo en una caldera volcánica. Abre **index.html** en un navegador moderno y pulsa **Iniciar duelo**. Sin instalación, servidor, recursos externos ni conexión. En móviles, juega en horizontal.

| Acción | Teclado o ratón |
| --- | --- |
| Moverse | WASD o flechas |
| Corte lunar | Mantener J, Z o clic izquierdo |
| Esquivar | Espacio y una dirección |
| Pausar o continuar | Esc o P |
| Sonido | M |
| Pantalla completa | F, si está disponible |

Acércate hasta que el corte alcance al jefe. Esquiva el abanico de magma y sal de los círculos de erupción. Al bajar al 50 % de vida, Gorgorath entra en furia y añade una onda expansiva. Cruza la onda con la esquiva cuando la barra turquesa esté llena.

## Implementación

Prototipo 2D realizado en Canvas y Web Audio sobre la propuesta de juego y sonidos aportados. El mundo se dibuja a 640 × 360 con proyección oblicua y la interfaz se adapta por separado. El terreno usa ruido y celdas de piedra precalculadas. La luz aditiva, la niebla y el desenfoque por capas imitan profundidad. El jefe, su mandíbula, el héroe y los efectos se dibujan mediante código. La captura de referencia no se incluye en el juego.

Para ajustar la dificultad, consulta reset, fire y tick en el HTML. La separación visual y las colisiones usan escalas distintas en el eje vertical por la proyección.
