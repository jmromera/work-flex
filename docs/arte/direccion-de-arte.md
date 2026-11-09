# Dirección de arte: "Tu día en WorkFlex"

Ficha común para todos los assets generados con Higgsfield. Cada prompt empieza por el **prefijo de estilo** y añade solo la escena. La imagen clave (`clave-coworking`) se pasa como referencia en el resto de generaciones para mantener la misma sala, los mismos materiales y la misma luz.

## Idea

Un día completo en un coworking WorkFlex, del primer café a la última luz. El protagonista es el espacio y la idea es **la franja horaria**: reservas exactamente el hueco que necesitas. Las imágenes no venden "oficina": venden un sitio cálido y bien hecho donde apetece trabajar.

## Reglas

- **Materiales**: nogal y roble aceitados, cuero coñac, latón cepillado, lino, cerámica artesanal, plantas de interior (monstera, olivo en maceta, potos colgando).
- **Luz**: natural y cálida, entrando por ventanales con parteluz. Cambia con la hora: amanecer dorado → mediodía claro → atardecer ámbar → noche con lámparas de latón encendidas.
- **Cámara**: fotografía de arquitectura de interiores, óptica de 35 mm, poca profundidad de campo, encuadre a la altura de los ojos, movimientos lentos (dolly o travelling) en vídeo.
- **Color**: la paleta de la web (espresso `#2B1D14`, café `#6F4E37`, nogal `#8B5E3C`, roble `#B08354`, caramelo `#C8915A`, crema `#F6EFE6`, salvia `#7A8B6F`). Sombras cálidas, nunca azuladas. Grano de película fino.
- **Personas**: como mucho siluetas lejanas o desenfocadas, de espaldas o de perfil, nunca mirando a cámara.
- **Prohibido**: texto, logotipos, rótulos o pantallas legibles dentro de la imagen; estética de oficina corporativa (moqueta gris, fluorescentes, plástico); elementos flotando o efectos de "IA" (brillos, neones, hologramas); simetría perfecta de render 3D.

## Prefijo de estilo (se antepone a cada prompt)

> Editorial interior photography of a warm boutique coworking space, oiled walnut and oak wood, cognac leather, brushed brass, linen, handmade ceramics, indoor plants, large mullioned windows, natural warm light, 35mm lens, shallow depth of field, eye-level framing, subtle film grain, muted earthy palette of espresso brown, caramel, cream and sage green, warm soft shadows, calm and quiet atmosphere, no people facing the camera, no text, no logos, no signage, no readable screens, photorealistic.

## Lista de assets

| Asset | Uso en la web | Tipo | Fichero optimizado |
|---|---|---|---|
| Imagen clave del coworking (mañana) | Referencia de estilo, póster del hero | Imagen 16:9 | `media/portada/clave.webp` |
| Mismo plano a 4 horas (mañana, mediodía, atardecer, noche) | Escena "la franja horaria" (fundido controlado por scroll) | 4 imágenes 16:9 con la clave como referencia | `media/portada/hora-08.webp` … `hora-20.webp` |
| Puesto flexible, sala de reuniones, despacho privado | Escena "tres espacios", tarjetas de resultados | 3 imágenes 4:3 con referencia | `media/espacios/puesto.webp`, `sala.webp`, `despacho.webp` |
| Una imagen por sede (Madrid, Barcelona, Valencia) | Escena "las sedes", tarjetas de sede | 3 imágenes 4:5 con referencia | `media/sedes/madrid.webp`, `barcelona.webp`, `valencia.webp` |
| Vídeo hero: puerta que se abre a la sala, luz de mañana | Hero en bucle | Vídeo 6–8 s desde la imagen clave | `media/portada/hero.mp4` + `.webm` |
| Texturas de nogal y lino | Fondos de secciones destacadas | Generadas en CSS (sin imagen) | — |

Los originales se guardan en `docs/arte/originales/` (no se despliegan). Las versiones optimizadas van en `apps/web/public/media/`: WebP de 1600 px de ancho como máximo para imágenes; MP4 H.264 + WebM a 1080p como máximo, sin audio y con póster para vídeo. Presupuesto total de la portada: menos de 12 MB.

## Prompts por escena (sin el prefijo)

- **Clave (08:00)**: Wide shot of the main coworking hall in the early morning, golden sunrise light streaming through tall mullioned windows, long communal walnut table with brass lamps switched off, ceramic coffee cups with light steam, leather armchairs, bookshelves, plants, warm dust particles in the light beams.
- **Mediodía (13:00)**: the exact same room and camera angle at midday, bright clear neutral daylight, crisp soft shadows, a few laptops open on the table, a coffee cup.
- **Atardecer (18:00)**: the exact same room and camera angle at sunset, low amber light raking across the wood, long warm shadows, a couple of brass lamps just switched on.
- **Noche (20:00)**: the exact same room and camera angle at night, dark windows with a deep blue city glow, all brass table lamps lit, pools of warm light on the walnut, quiet and empty.
- **Puesto flexible**: a single walnut desk by the window with a leather chair, desk lamp, notebook and a coffee cup, plant beside it.
- **Sala de reuniones**: an intimate meeting room with a long oak table for eight, leather chairs, linen curtains, a large wall screen turned off, pendant brass lamps.
- **Despacho privado**: a small private office with glass and walnut partition, two desks, shelving with books and ceramics, a door slightly open.
- **Madrid**: a coworking in a restored 19th-century Madrid carpentry workshop, high ceilings with exposed timber beams, iron columns, warm morning light.
- **Barcelona**: a coworking in a modernist Barcelona townhouse, hydraulic patterned floor tiles, inner courtyard with plants visible through French doors, soft Mediterranean light.
- **Valencia**: a coworking on a bright ground floor in Valencia, terracotta floor, large windows to a tree-lined street, orange trees and plants, luminous midday light.
- **Vídeo hero**: slow dolly forward as a heavy walnut door swings open into the morning coworking hall, sunlight and coffee steam, seamless loop, no camera shake.

## Registro de generación (8/11/2026)

- Imágenes: GPT Image 2.6, calidad alta, 2K. Clave elegida entre dos variantes: `clave.jpg` (job `67006c91`). El resto se generó con la clave como imagen de referencia, para mantener la misma sala y la misma luz.
- `hora-08` es la propia clave; `hora-13`, `hora-18` y `hora-20` recrean el mismo encuadre cambiando solo la luz.
- Vídeos: Kling 3.0 (modo estándar, sin sonido, 5 s, 7,5 créditos cada uno).
  - **Hero**: bucle perfecto usando la clave como imagen inicial y final. Se descartó la puerta que se abre porque no permite un bucle sin corte.
  - **Recorridos** de puesto, sala y despacho a partir de sus imágenes. En la web se codifican con todos los fotogramas clave (`-g 1`) a 854 px, para poder controlarlos con el scroll.
- Gasto total: unos 62 créditos (2 claves + 9 imágenes + 4 vídeos).
- **Recorrido por scroll** (portada, debajo de la cabecera): tres tramos de Kling 3.0 de 10 s (modo estándar, sin sonido, unos 15 créditos cada uno) encadenados con imagen inicial y final: clave → puesto → sala → despacho. `scripts/fotogramas-recorrido.sh 120 ...` los une y saca 120 fotogramas WebP: 1280 px para escritorio (unos 5 MB) y un recorte vertical de 540×720 para móvil (unos 3 MB), en `media/recorrido/`. Los originales del recorrido se guardan recomprimidos (H.264, CRF 18).
- **Retirados de la web (9/11/2026)**: el vídeo de la cabecera, los recorridos de los espacios y el recorrido por scroll se quitaron de la portada (poca calidad en pantallas grandes, peso y scroll retenido). Se usan las fotografías fijas, regeneradas desde los originales a 2560 px (portada) y 2000 px (espacios). Los vídeos originales se conservan aquí como registro.
- Los originales están en JPEG de calidad 92 para que el repositorio no crezca; los vídeos se guardan tal como los entrega Higgsfield.
