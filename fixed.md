# Fix: Logo muy grande en Android APK

## Por qué pasa esto

Android Adaptive Icons muestran el `foregroundImage` escalado al **108% del área** del ícono
(zona "safe zone" = 72dp de los 108dp totales). Si tu `logo.png` ocupa toda la imagen,
el raccoon aparece enorme y recortado en algunos launchers.

## Solución — 2 opciones (elige una)

---

### Opción A — La más fácil: redimensionar el logo con padding

Abre tu `logo.png` en cualquier editor (Photoshop, Figma, GIMP, etc.) y:

1. Crea un canvas de **1024 × 1024 px**
2. Coloca el logo centrado con tamaño máximo de **512 × 512 px** (50% del canvas)
3. El fondo del canvas puede ser transparente
4. Exporta como `logo.png` y reemplaza `assets/images/logo.png`

Así el adaptive icon tendrá el padding correcto y no se verá gigante.

---

### Opción B — app.json ya corregido (incluido en este repo)

En el `app.json` corregido ya pusimos:
- `backgroundColor: "#1A2B4B"` — el azul marino de la app en vez de negro
- El splash screen también usa `#1A2B4B` para que combine al abrir la app

Si haces la Opción A, el resultado final será:
- Fondo azul marino `#1A2B4B`
- Raccoon centrado, tamaño adecuado, con aire alrededor

---

## Fix del espacio entre navbar del sistema y tab bar

El problema viene de `edgeToEdgeEnabled: true` en `app.json`.
Con eso activado, el contenido va debajo de la barra de navegación del sistema
y hay que usar `useSafeAreaInsets()` para calcular el padding dinámicamente.

El `_layout.tsx` ya fue actualizado para hacer esto automáticamente.
También hay que instalar el plugin si no está:

```bash
npx expo install expo-navigation-bar
```

Y agregar en `app.json` dentro de `plugins`:
```json
[
  "expo-navigation-bar",
  {
    "position": "absolute",
    "visibility": "visible",
    "behavior": "overlay-swipe",
    "backgroundColor": "#ffffff"
  }
]
```

Esto ya está incluido en el `app.json` corregido.

---

## Rebuild después de los cambios

```bash
eas build --platform android --profile preview
```

O si tienes perfil de producción:
```bash
eas build --platform android --profile production
```