# AROMA · página web

Web estática de AROMA Infusiones Artesanales: catálogo, carrito y pedido por WhatsApp.

- Sin servidor, sin base de datos y sin pagos en línea.
- El carrito guarda solo productos y cantidades en el navegador del cliente.
- Nombre, distrito, fecha, dedicatoria e inicial solo se agregan al mensaje de WhatsApp que envía el cliente; la web no los guarda.
- Google Analytics se carga solo si el visitante acepta las cookies, y nunca recibe datos personales.

## Qué hay aquí

| Carpeta o archivo | Para qué |
|---|---|
| `datos/catalogo.json` | Productos y precios públicos (sin costos). Se genera desde la carpeta del negocio con `node scripts/exportar-catalogo-web.js` |
| `fuente/` | Estilos, JavaScript, ícono e imágenes |
| `sitio.config.json` | Dirección de la web, ID de Google Analytics, WhatsApp e Instagram |
| `construir.js` | Genera la web en `sitio/` (no necesita instalar nada: `node construir.js`) |
| `.github/workflows/publicar.yml` | Publica en GitHub Pages cada vez que se sube un cambio |

## Publicar en GitHub Pages

1. Crea un repositorio **público** en GitHub (por ejemplo `aroma-web`) y sube **solo el contenido de esta carpeta `web/`**. Nunca subas la carpeta del negocio completa: tiene costos y documentos internos.
2. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. La primera publicación sale en unos minutos en `https://<tu-usuario>.github.io/aroma-web/`.
4. Escribe esa dirección en `"url"` de `sitio.config.json` y vuelve a subir: así se activan la vista previa al compartir por WhatsApp y el mapa del sitio para Google.

## Activar Google Analytics

Crea la propiedad en Google Analytics, copia el ID de medición (`G-XXXXXXXXXX`) en `"ga4"` de `sitio.config.json` y sube el cambio. Ese ID es público: no es una clave secreta.

## Cuando compres `aromainfusiones.pe`

1. En GitHub: **Settings → Pages → Custom domain** → `aromainfusiones.pe`, y activa **Enforce HTTPS** cuando GitHub lo permita.
2. En el registrador del dominio, crea los registros que GitHub indica en su guía de dominios personalizados (registros A del dominio y un CNAME de `www` hacia `<tu-usuario>.github.io`).
3. Cambia `"url"` a `https://aromainfusiones.pe` y sube el cambio.

## Probar en tu computadora

```
node construir.js
```

Después abre `sitio/` con cualquier servidor local (los enlaces usan carpetas, así que no funcionan abriendo el archivo con doble clic).
"# Aroma-Navidad" 
