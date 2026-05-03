# 📱 Cómo generar APK con Expo (EAS Build)

Este documento explica paso a paso cómo convertir tu proyecto de Expo en una aplicación móvil (APK) lista para instalar en Android.

---

## 🚀 Requisitos

Antes de comenzar asegúrate de tener:

* Node.js instalado
* Proyecto funcionando con Expo
* Cuenta en Expo

---

## 📂 1. Entrar al proyecto

```bash
cd C:\ruta\de\tu\proyecto
```

Ejemplo:

```bash
cd C:\laragon\www\cachivacheros\frontend
```

---

## 🔧 2. Instalar dependencias correctas

```bash
npx expo install
```

Esto asegura que todas las librerías sean compatibles.

---

## 🧪 3. Probar la app (opcional)

```bash
npx expo start
```

* Escanea el QR con Expo Go
* Verifica que la app funcione correctamente

Luego cerrar con:

```bash
Ctrl + C
```

---

## 🔐 4. Iniciar sesión en Expo

```bash
eas login
```

* Ingresa tu correo
* Ingresa tu contraseña de Expo

---

## ⚙️ 5. Configurar EAS Build

```bash
eas build:configure
```

* Presionar ENTER en todas las opciones
* Seleccionar Android si lo pide

Esto crea el archivo:

```
eas.json
```

---

## 📦 6. Verificar app.json

Asegúrate de tener esto en tu archivo `app.json`:

```json
{
  "expo": {
    "name": "MiApp",
    "slug": "miapp",
    "android": {
      "package": "com.miempresa.miapp"
    }
  }
}
```

---

## 🚀 7. Generar APK

```bash
eas build -p android --profile preview
```

---

## ❗ Durante el proceso

### Android Application ID

Aceptar el valor sugerido o escribir uno propio:

```
com.miempresa.miapp
```

---

### Keystore

Cuando aparezca:

```
Generate a new Android Keystore?
```

Responder:

```
y
```

---

### Emulador

Cuando aparezca:

```
Install and run the Android build on an emulator?
```

Responder:

```
n
```

---

## ⏳ 8. Esperar

El proceso tarda aproximadamente:

* 5 a 10 minutos

---

## 🌐 9. Ver progreso

Se generará un link como este:

```
https://expo.dev/accounts/usuario/proyecto/builds/xxxx
```

Abrirlo en el navegador para ver el estado del build.

---

## 📲 10. Descargar APK

Cuando termine:

* Aparecerá botón **Download APK**
* Descargar el archivo

---

## 📱 11. Instalar en el celular

1. Abrir el APK en el teléfono
2. Permitir instalación de fuentes desconocidas
3. Instalar

---

## ⚠️ Nota importante (Backend)

Si usas una API local como:

```js
http://192.168.x.x:8000/api
```

👉 Solo funcionará en tu red WiFi.

Para producción debes usar:

* Servidor online (VPS, Render, etc)
* O servicios como Supabase

---

## 🎉 Resultado

✔ App instalada como aplicación real
✔ Funciona sin Expo Go
✔ Lista para pruebas o distribución

---

## 🧠 Resumen rápido

1. Instalar dependencias
2. Login en Expo
3. Configurar EAS
4. Ejecutar build
5. Descargar APK
6. Instalar

---

## 🚀 Opcional (publicar en Play Store)

Después puedes generar un archivo `.aab` y subirlo a Google Play.

---

**Autor:** Proyecto Cachivacheros
**Tecnología:** Expo + React Native
