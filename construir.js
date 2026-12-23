// Genera la web estática de AROMA en sitio/ a partir de datos/catalogo.json y sitio.config.json.
// No necesita paquetes: node construir.js
// - url: dirección pública con https (ej. https://aromainfusiones.pe). Vacía = sin enlaces canónicos ni mapa del sitio.
// - ga4: ID de medición de Google Analytics (G-XXXXXXXXXX). Vacío = sin analítica ni aviso de cookies.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = __dirname;
const SALIDA = path.join(RAIZ, 'sitio');
const leerJson = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8'));
const cfg = leerJson('sitio.config.json');
const cat = leerJson('datos/catalogo.json');

const URL_SITIO = String(cfg.url || '').trim().replace(/\/+$/, '');
if (URL_SITIO && !/^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(URL_SITIO)) throw new Error('sitio.config.json: "url" debe empezar con https://');
const GA4 = String(cfg.ga4 || '').trim();
if (GA4 && !/^G-[A-Z0-9]{4,}$/.test(GA4)) throw new Error('sitio.config.json: "ga4" debe tener la forma G-XXXXXXXXXX');
const WA = String(cfg.whatsapp).replace(/\D/g, '');
const WA_VISIBLE = WA.replace(/^51/, '').replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
const IG = cfg.instagram;
const IG_USUARIO = '@' + IG.replace(/\/+$/, '').split('/').pop();
const MARCA = 'AROMA Infusiones Artesanales';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const soles = (n) => 'S/ ' + (Number.isInteger(n) ? n : n.toFixed(2));
const precioTexto = (p) => (p.precio === p.precioMax ? '' : 'Desde ') + soles(p.precio);
const waEnlace = (texto) => `https://wa.me/${WA}?text=${encodeURIComponent(texto)}`;
const WA_GENERAL = waEnlace('Hola, AROMA. Vi su página web y quisiera hacer un pedido.');
const FRASCOS_OPCION = ['Frutas Silvestres', 'Hierbas del Campo', 'Bosque de Sabores'];

// "ocultos" en sitio.config.json: ids o slugs de productos que no se muestran por ahora (sin borrarlos del catálogo)
const OCULTOS = new Set(cfg.ocultos || []);
const productos = cat.productos.filter((p) => !OCULTOS.has(p.id) && !OCULTOS.has(p.slug));
const porGrupo = (g) => productos.filter((p) => p.grupo === g);
const urlProducto = (p) => p.url || (p.grupo === 'doypack' ? 'doypacks/' : `producto/${p.slug}/`);
// Página de detalle de cada sabor en doypack (ej. producto/doypack-brisa-de-frutos-rojos/)
const urlSabor = (nombre) => 'producto/doypack-' + nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '/';
// Frase informativa de cada sabor para "Nuestros sabores" (inicio y página). Se basa solo en los
// ingredientes y descripciones confirmados; el eslogan de la etiqueta (frase) se mantiene en Doypacks y fichas.
const FRASE_INFO = {
  'Brisa de Frutos Rojos': 'Frutos rojos con canela y clavo, para compartir en familia.',
  'Tropical Dorado': 'Mango y piña con un toque de cúrcuma, dulce y alegre.',
  'Abrazo Cítrico': 'Naranja, limón y kión: fresca y cálida a la vez.',
  'Armonía Natural': 'Hierba luisa con frutas y canela, de sabor casero.',
  'Equilibrio Andino': 'Cedrón y muña, hierbas de nuestra tierra.',
  'Esencia Roja': 'Hibisco y naranja con canela, intensa y acogedora.'
};
const fraseInfo = (sb) => FRASE_INFO[sb.nombre] || sb.frase;
const saborPorNombre = (n) => cat.sabores.find((s) => s.nombre === n);
const iconosIngredientes = (p, s) => `<ul class="ing-mini">${s.ingredientes.map((i) => `<li><img src="${p}img/${i.src}" alt="" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><span>${esc(i.nombre)}</span></li>`).join('')}</ul>`;
// Boxes y detalles que incluyen tarjeta navideña: el cliente elige el modelo con imágenes
const llevaTarjeta = (x) => x.incluye.some((t) => /tarjeta/i.test(t));
const variantesTexto = (p) => p.variantes.map((v, i) => (i ? v.nombre.charAt(0).toLowerCase() + v.nombre.slice(1) : v.nombre)).join(' o ');

// ---------- Íconos ----------
const ICONO = {
  chat: 'M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.6zM9 11h6M9 14h4',
  billetera: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-3v3M16 13h2',
  camion: 'M2 6h11v10H2zM13 9h4l4 4v3h-8zM6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  taza: 'M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v2M12 3v2',
  termometro: 'M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0zM12 9v6',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  listo: 'M5 12.5l4.5 4.5L19 7',
  gota: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  candado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  bolsa: 'M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8zM9 8V6.5a3 3 0 0 1 6 0V8',
  menu: 'M4 7h16M4 12h16M4 17h16',
  tarjeta: 'M3 6h18v12H3zM7 10h6M7 14h4',
  frasco: 'M8 3h8v3H8zM7 6h10v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM7 11h10',
  instagram: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01'
};
const icono = (n, tam = 24) => `<svg width="${tam}" height="${tam}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONO[n]}"/></svg>`;

// ---------- Recursos con versión (evita que el navegador muestre CSS o JS viejos) ----------
const huella = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(RAIZ, 'fuente', f))).digest('hex').slice(0, 8);
const VERSION_CSS = huella('estilos.css');
const VERSION_JS = huella('app.js');

// ---------- Plantilla común ----------
const MENU = [
  ['', 'Inicio'], ['navidad/', 'Navidad 2026'], ['frascos/', 'Frascos'], ['doypacks/', 'Doypacks'], ['como-preparar/', 'Nuestros sabores'], ['nosotros/', 'Nosotros']
];
const absoluta = (ruta) => (URL_SITIO ? URL_SITIO + '/' + ruta : '');
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const paginas = [];

function pagina({ ruta, titulo, descripcion, activo, cuerpo, imagenOg = 'img/vista-previa.jpg', datos = [], sinIndice = false, base = false }) {
  const p = base ? './' : (ruta.split('/').filter(Boolean).length ? '../'.repeat(ruta.split('/').filter(Boolean).length) : './');
  const tituloCompleto = ruta === '' ? `${MARCA} · Boxes de regalo en Lima` : `${titulo} | ${MARCA}`;
  const meta = [
    `<meta name="description" content="${esc(descripcion)}">`,
    URL_SITIO && !sinIndice ? `<link rel="canonical" href="${absoluta(ruta)}">` : '',
    sinIndice ? '<meta name="robots" content="noindex">' : '',
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${MARCA}">`,
    '<meta property="og:locale" content="es_PE">',
    `<meta property="og:title" content="${esc(titulo)}">`,
    `<meta property="og:description" content="${esc(descripcion)}">`,
    URL_SITIO ? `<meta property="og:url" content="${absoluta(ruta)}">` : '',
    URL_SITIO ? `<meta property="og:image" content="${absoluta(imagenOg)}">` : '',
    '<meta name="twitter:card" content="summary_large_image">'
  ].filter(Boolean).join('\n');
  const menu = MENU.map(([r, t]) => `<a href="${p}${r}"${r === activo ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const html = `<!doctype html>
<html lang="es-PE" data-raiz="${p}" data-wa="${WA}"${GA4 ? ` data-ga4="${GA4}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${!base ? '' : URL_SITIO
    // Con dirección propia la raíz es fija; sin ella, en GitHub Pages el sitio vive en /<repositorio>/
    ? `<base href="${new URL(URL_SITIO + '/').pathname}">`
    : `<script>(function(){var s=location.pathname.split('/')[1];var b=/\\.github\\.io$/.test(location.hostname)&&s?'/'+s+'/':'/';document.write('<base href="'+b+'">');})();</script>`}
<title>${esc(tituloCompleto)}</title>
${meta}
<meta name="theme-color" content="#4D3A30">
<link rel="icon" href="${p}assets/icono-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="${p}assets/icono-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400&amp;family=Courgette&amp;display=swap">
<link rel="stylesheet" href="${p}assets/estilos.css?v=${VERSION_CSS}">
<script src="${p}assets/app.js?v=${VERSION_JS}" defer></script>
${datos.map(jsonLd).join('\n')}
</head>
<body>
<a class="saltar" href="#contenido">Ir al contenido</a>
<div class="franja">Delivery a distritos seleccionados de Lima · Atención de 9:00 a. m. a 8:00 p. m.</div>
<header class="cabecera">
  <div class="contenedor cabecera-fila">
    <a class="marca" href="${p}"><img src="${p}img/logo.png" alt="AROMA, ir al inicio" width="150" height="53"></a>
    <nav class="menu" id="menu" aria-label="Principal">${menu}</nav>
    <div class="cabecera-acciones">
      <a class="boton-icono" href="${p}carrito/" aria-label="Ver carrito">${icono('bolsa')}<span class="contador" data-contador hidden>0</span></a>
      <button class="boton-icono boton-menu" type="button" aria-expanded="false" aria-controls="menu" aria-label="Abrir menú">${icono('menu')}</button>
    </div>
  </div>
</header>
<main id="contenido">
${cuerpo(p)}
</main>
<footer class="pie">
  <div class="contenedor pie-grid">
    <div class="pie-marca">
      <img src="${p}img/logo-blanco.png" alt="AROMA" width="170" height="60" loading="lazy">
      <p>Infusiones artesanales y boxes de regalo hechos a mano, en familia, en Lima.</p>
    </div>
    <div>
      <h2>Pedidos</h2>
      <ul>
        <li><a href="${WA_GENERAL}" data-ubicacion="pie" rel="noopener">WhatsApp ${WA_VISIBLE}</a></li>
        <li class="sin-corte">Atención de 9:00 a. m. a 8:00 p. m.</li>
        <li>Delivery a distritos seleccionados de Lima</li>
        <li class="pagos"><span class="pago yape">yape</span><span class="pago plin">plin</span></li>
      </ul>
    </div>
    <div>
      <h2>Explora</h2>
      <ul>${MENU.map(([r, t]) => `<li><a href="${p}${r}">${t}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h2>Síguenos</h2>
      <ul><li><a class="con-icono" href="${esc(IG)}" rel="noopener">${icono('instagram', 20)}<span><span class="red">Instagram</span> ${esc(IG_USUARIO)}</span></a></li></ul>
    </div>
  </div>
  <div class="contenedor pie-legal">
    <span>© 2026 AROMA. Todos los derechos reservados: fotos, textos y logo de AROMA.</span>
    <span>Precios en soles para la campaña Navidad 2026. Stock limitado.</span>
    ${GA4 ? '<button type="button" class="enlace" data-cookies-abrir>Preferencias de cookies</button>' : ''}
  </div>
</footer>
${GA4 ? `<div class="aviso-cookies" data-aviso-cookies hidden role="region" aria-label="Aviso de cookies">
  <p>Usamos Google Analytics para saber cuántas personas visitan la página y qué productos interesan. No recibe tu nombre, celular, dirección ni dedicatoria. ¿Lo permites?</p>
  <div class="aviso-botones"><button type="button" class="boton contorno" data-cookies-no>Rechazar</button><button type="button" class="boton" data-cookies-si>Aceptar</button></div>
</div>` : ''}
<div class="aviso-agregado" data-aviso role="status" aria-live="polite" hidden></div>
</body>
</html>
`;
  paginas.push({ ruta, html, indexable: !sinIndice && !base });
}

// ---------- Piezas reutilizables ----------
const img = (p, im, { clase = '', lazy = true, alt } = {}) =>
  `<img${clase ? ` class="${clase}"` : ''} src="${p}img/${im.src}" alt="${esc(alt ?? im.alt ?? '')}" width="${im.w}" height="${im.h}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;

const tarjetaProducto = (p, x) => `<a class="tarjeta-producto${x.clase ? ' ' + x.clase : ''}" href="${p}${urlProducto(x)}">
  <div class="tarjeta-foto">${img(p, x.imagenes[0])}${x.variantes.length && x.grupo !== 'doypack' ? `<span class="etiqueta">${esc(variantesTexto(x))}</span>` : ''}</div>
  <div class="tarjeta-texto">
    <h3>${esc(x.nombre)}</h3>
    <p>${esc(x.descripcion)}</p>
    <span class="precio">${precioTexto(x)}</span>
  </div>
</a>`;
const rejilla = (p, lista, clase = '') => `<div class="rejilla${clase ? ' ' + clase : ''}">${lista.map((x) => tarjetaProducto(p, x)).join('')}</div>`;

const PASOS_PEDIDO = [
  ['chat', 'Elige y escríbenos', 'Arma tu carrito o escríbenos por WhatsApp con el box y el frasco que eliges.'],
  ['calendario', 'Confirmamos tu pedido', 'Te respondemos con la disponibilidad, la fecha de entrega y el costo del delivery.'],
  ['billetera', 'Paga con Yape o Plin', 'Pago directo y rápido.'],
  ['camion', 'Lo recibes en casa', 'Delivery a distritos seleccionados de Lima.']
];
const pasosPedido = () => `<ol class="pasos">${PASOS_PEDIDO.map(([i, t, d], n) => `<li><span class="paso-icono">${icono(i, 28)}</span><span class="paso-numero">Paso ${n + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>`;

const PREPARAR = [
  ['taza', 'Una bolsita por taza', 'Coloca 1 bolsita de 5 g en una taza de 200 ml.'],
  ['termometro', 'Siempre con agua caliente', 'Usa agua recién hervida, a unos 95 °C: déjala reposar unos segundos después de que deje de burbujear.'],
  ['reloj', 'Reposa de 5 a 8 minutos', 'Con 5 minutos queda más suave; con 8, más intensa.'],
  ['listo', 'Retira y sirve', 'Saca la bolsita y disfruta. Cada bolsita se usa una sola vez.']
];
const pasosPreparar = () => `<ol class="pasos">${PREPARAR.map(([i, t, d], n) => `<li><span class="paso-icono">${icono(i, 28)}</span><span class="paso-numero">Paso ${n + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>`;

const HISTORIA = [
  'Soy Renzo y esta es la expresión de mi sensibilidad y de cómo percibo el mundo a través de los sentidos.',
  'Me inspiro en colores y fragancias que brindan calma, creando infusiones artesanales con ilustraciones propias que expresan mi esencia.',
  'En cada paso de este proyecto, cuento con el respaldo de mi familia, lo que me permite crear con total libertad y dedicación. Juntos cuidamos que cada frasco mantenga esa calidez hogareña y artesanal que nos define. Mi fuerza reside en la paciencia y el amor que pongo en cada infusión que sale de mis manos.',
  'Gracias por elegir Aroma y ser parte de este sueño.'
];
const fotoNosotros = (p) => `<figure class="nosotros-foto">${img(p, cat.fotos.nosotros, { alt: 'Renzo y su mamá Lizbeth con boxes y frascos de AROMA' })}<figcaption>Renzo y mamá Lizbeth</figcaption></figure>`;

const cierre = (p) => `<section class="cierre">
  <div class="contenedor cierre-texto">
    <h2>¿Listo para regalar?</h2>
    <p>Escríbenos y armamos tu pedido.</p>
    <div class="acciones centro"><a class="boton claro" href="${WA_GENERAL}" data-ubicacion="cierre" rel="noopener">${icono('chat', 20)} Escribir por WhatsApp</a></div>
  </div>
</section>`;

const encabezado = (ante, titulo, texto, clase = '') => `<section class="banda${clase ? ' ' + clase : ''}">
  <div class="contenedor banda-texto">
    <span class="antetitulo">${ante}</span>
    <h1>${titulo}</h1>
    ${texto ? `<p>${texto}</p>` : ''}
  </div>
</section>`;

// ---------- Inicio ----------
const destacados = ['bolita', 'box-07', 'box-11', 'box-06', 'box-09', 'box-10', 'box-12', 'box-05'].map((id) => productos.find((x) => x.id === id));
pagina({
  ruta: '', activo: '', titulo: 'AROMA · Infusiones artesanales y boxes de regalo',
  descripcion: 'Infusiones artesanales y boxes de regalo navideños hechos a mano en Lima. Pide por WhatsApp, paga con Yape o Plin y recibe en casa.',
  datos: [{
    '@context': 'https://schema.org', '@type': 'Organization', name: MARCA,
    ...(URL_SITIO ? { url: URL_SITIO + '/', logo: absoluta('img/logo.png') } : {}),
    sameAs: [IG],
    contactPoint: { '@type': 'ContactPoint', telephone: '+51 ' + WA_VISIBLE, contactType: 'sales', areaServed: 'PE', availableLanguage: 'es' }
  }],
  cuerpo: (p) => `<section class="portada">
  <div class="contenedor portada-texto">
    <img class="portada-logo" src="${p}img/logo-blanco.png" alt="" width="300" height="106" fetchpriority="high">
    <span class="antetitulo claro">Hecho a mano, en familia, en Lima</span>
    <h1>Infusiones artesanales y boxes de regalo</h1>
    <p>Seis sabores con frutas, hierbas y especias deshidratadas, y boxes navideños armados a mano. Cada box trae un frasco AROMA a elección.</p>
    <div class="acciones centro"><a class="boton claro" href="${p}navidad/">Ver Navidad 2026</a><a class="boton contorno-claro" href="${p}frascos/">Nuestras infusiones</a></div>
  </div>
</section>
<section class="contenedor beneficios" aria-label="Cómo comprar">
  <div class="beneficio">${icono('chat', 40)}<div><h2>Pide por WhatsApp</h2><p>De 9:00 a. m. a 8:00 p. m.</p></div></div>
  <div class="beneficio oscuro">${icono('billetera', 40)}<div><h2>Paga con Yape o Plin</h2><p>Pago directo y rápido</p></div></div>
  <div class="beneficio verde">${icono('camion', 40)}<div><h2>Delivery en Lima</h2><p>Distritos seleccionados</p></div></div>
</section>
<section class="seccion suave">
  <div class="contenedor nosotros">
    ${fotoNosotros(p)}
    <div class="nosotros-texto">
      <span class="antetitulo">Sobre nosotros</span>
      <h2>Nuestra historia</h2>
      ${HISTORIA.slice(0, 2).map((t) => `<p>${esc(t)}</p>`).join('')}
      <a class="boton contorno" href="${p}nosotros/">Conoce nuestra historia</a>
    </div>
  </div>
</section>
<section class="seccion">
  <div class="contenedor">
    <div class="seccion-titulo">
      <span class="antetitulo">Colección de temporada</span>
      <h2>Navidad 2026</h2>
      <p>Boxes armados a mano, cada uno con un frasco AROMA a elección y una tarjeta personalizada.</p>
    </div>
    ${rejilla(p, destacados)}
    <div class="acciones centro"><a class="boton" href="${p}navidad/">Ver toda la colección</a></div>
  </div>
</section>
<section class="seccion suave">
  <div class="contenedor">
    <div class="seccion-titulo">
      <span class="antetitulo">Nuestras infusiones</span>
      <h2>Tres frascos, seis sabores</h2>
      <p>Cada frasco trae 10 bolsitas de 5 g. Los seis sabores también se venden por separado en doypack.</p>
    </div>
    ${rejilla(p, porGrupo('frasco'), 'centrada')}
    <div class="acciones centro"><a class="boton" href="${p}frascos/">Ver frascos</a><a class="boton contorno" href="${p}doypacks/">Ver doypacks</a></div>
  </div>
</section>
<section class="seccion crema" id="sabores">
  <div class="contenedor">
    <div class="seccion-titulo">
      <span class="antetitulo">Nuestros sabores</span>
      <h2>Seis sabores hechos a mano</h2>
      <p>Frutas, hierbas y especias deshidratadas, sin saborizantes artificiales. Descubre qué lleva cada uno.</p>
    </div>
    <ul class="sabores-inicio">
      ${cat.sabores.map((s) => `<li class="sabor-tarjeta" style="--fondo: ${s.colorFondo}; --tinta: ${s.colorTexto}">
        <a class="sabor-tarjeta-cabeza" href="${p}${urlSabor(s.nombre)}">
          <img src="${p}img/${s.sticker.src}" alt="" width="${s.sticker.w}" height="${s.sticker.h}" loading="lazy" decoding="async">
          <span><span class="sabor-linea">Línea ${esc(s.linea)}</span><h3 class="manuscrita">${esc(s.nombre)}</h3></span>
        </a>
        <div class="sabor-tarjeta-cuerpo">
          <p class="sabor-frase">${esc(fraseInfo(s))}</p>
          ${iconosIngredientes(p, s)}
          <a class="sabor-tarjeta-enlace" href="${p}${urlSabor(s.nombre)}">Ver sabor →</a>
        </div>
      </li>`).join('')}
    </ul>
    <div class="seccion-titulo sabores-preparar">
      <span class="antetitulo">Preparación</span>
      <h3>Así se prepara una infusión AROMA</h3>
    </div>
    ${pasosPreparar()}
    <div class="acciones centro"><a class="boton" href="${p}como-preparar/">Conoce nuestros sabores</a></div>
  </div>
</section>
${cierre(p)}`
});

// ---------- Navidad 2026 ----------
pagina({
  ruta: 'navidad/', activo: 'navidad/', titulo: 'Boxes navideños 2026 en Lima',
  descripcion: 'Boxes navideños y detalles para amigo secreto, armados a mano con un frasco de infusiones AROMA a elección. Desde S/ 10, delivery en Lima.',
  cuerpo: (p) => `${encabezado('Colección de temporada', 'Navidad 2026', 'Boxes armados a mano, cada uno con un frasco AROMA a elección y una tarjeta personalizada.', 'con-foto foto-navidad')}
<section class="seccion">
  <div class="contenedor">
    <div class="seccion-titulo izquierda"><h2>Detalles navideños</h2><p>Para amigo secreto y pequeños regalos.</p></div>
    ${rejilla(p, porGrupo('detalle'))}
  </div>
</section>
<section class="seccion suave">
  <div class="contenedor">
    <div class="seccion-titulo izquierda"><h2>Boxes navideños</h2><p>Regalos completos, con un frasco AROMA a elección.</p></div>
    ${rejilla(p, porGrupo('box'))}
  </div>
</section>
<section class="seccion">
  <div class="contenedor incluyen">
    <h2>Todos los boxes incluyen</h2>
    <div class="incluyen-fila">
      <div class="incluyen-item">${icono('frasco', 32)}<p><b>Un frasco AROMA a elección:</b> Frutas Silvestres, Hierbas del Campo o Bosque de Sabores (10 bolsitas de 5 g).</p></div>
      <div class="incluyen-item">${icono('tarjeta', 32)}<p><b>Tarjeta personalizada</b> con tu dedicatoria.</p></div>
    </div>
  </div>
</section>
<section class="seccion crema" id="tarjetas">
  <div class="contenedor">
    <div class="seccion-titulo">
      <span class="antetitulo">Tu dedicatoria, con estilo</span>
      <h2>Tarjetas navideñas</h2>
      <p>Elige el modelo que más te guste y anótalo en tu pedido.</p>
    </div>
    <div class="tarjetas">${cat.tarjetas.map((t) => `<figure class="tarjeta-modelo">${img(p, t, { alt: 'Tarjeta navideña modelo ' + t.modelo })}<figcaption>Modelo ${t.modelo}</figcaption></figure>`).join('')}</div>
  </div>
</section>
<section class="seccion">
  <div class="contenedor">
    <div class="seccion-titulo"><span class="antetitulo">Antes de elegir</span><h2>Cómo hacer tu pedido</h2></div>
    ${pasosPedido()}
  </div>
</section>
${cierre(p)}`
});

// ---------- Frascos ----------
// Qué trae un frasco: cada sabor con su sello, cuántas infusiones y sus ingredientes con imagen
const contenidoFrasco = (p, x) => `<ul class="contenido-frasco">${x.frasco.filas.map(([n, c]) => {
  const s = saborPorNombre(n);
  const cant = parseInt(c, 10);
  return `<li>
    <img class="mini-sello" src="${p}img/${s.sticker.src}" alt="" width="${s.sticker.w}" height="${s.sticker.h}" loading="lazy" decoding="async">
    <div class="cf-texto">
      <div class="cf-nombre"><a href="${p}${urlSabor(n)}" style="color: ${s.colorTexto}">${esc(n)}</a><span class="cf-cant">${cant} ${cant === 1 ? 'infusión' : 'infusiones'}</span></div>
      ${iconosIngredientes(p, s)}
    </div>
  </li>`;
}).join('')}</ul>`;
// En qué frascos viene cada sabor (se calcula del catálogo)
const frascosConSabor = (n) => porGrupo('frasco').map((x) => {
  const fila = x.frasco.filas.find(([s]) => s === n);
  return fila ? { nombre: x.nombre.replace(/^Frasco /, ''), cant: parseInt(fila[1], 10) } : null;
}).filter(Boolean).sort((a, b) => b.cant - a.cant)
  .map((f) => `${f.nombre} (${f.cant} ${f.cant === 1 ? 'infusión' : 'infusiones'})`);

pagina({
  ruta: 'frascos/', activo: 'frascos/', titulo: 'Frascos de infusiones artesanales',
  descripcion: 'Frascos AROMA con 10 bolsitas de infusiones artesanales: Frutas Silvestres, Hierbas del Campo y Bosque de Sabores. S/ 20 cada uno.',
  cuerpo: (p) => `${encabezado('Frascos AROMA', 'Tres frascos, seis sabores', 'Cada frasco trae 10 bolsitas de 5 g, en vidrio borosilicato con tapa de bambú.', 'con-foto foto-frascos')}
<section class="seccion">
  <div class="contenedor lista-frascos">
    ${porGrupo('frasco').map((x) => `<article class="frasco">
      <a class="frasco-foto" href="${p}${urlProducto(x)}">${img(p, x.imagenes[0])}</a>
      <div class="frasco-texto">
        <span class="antetitulo">${esc(x.frasco.familia)} · 10 infusiones</span>
        <h2 class="manuscrita" style="color: ${x.frasco.color}">${esc(x.nombre.replace(/^Frasco /, ''))}</h2>
        <p>${esc(x.frasco.desc)}</p>
        <span class="etiqueta-contenido">Qué trae: 10 infusiones</span>
        ${contenidoFrasco(p, x)}
        <div class="compra-rapida">
          <span class="precio grande">${soles(x.precio)}</span>
          <button type="button" class="boton" data-agregar="${x.id}">Agregar al carrito</button>
          <a class="boton" href="${p}${urlProducto(x)}">Ver detalle</a>
        </div>
      </div>
    </article>`).join('')}
  </div>
</section>
${cierre(p)}`
});

// ---------- Doypacks y sabores ----------
const doypack = productos.find((x) => x.grupo === 'doypack');
const filaSabor = (p, s) => `<article class="sabor">
  <img class="sabor-sticker" src="${p}img/${s.sticker.src}" alt="Etiqueta ${esc(s.nombre)}" width="${s.sticker.w}" height="${s.sticker.h}" loading="lazy" decoding="async">
  <div class="sabor-texto">
    <h3 class="manuscrita" style="color: ${s.colorTexto}">${esc(s.nombre)}</h3>
    <p class="sabor-frase" style="color: ${s.colorTexto}">${esc(s.frase)}</p>
    <p>${esc(s.descripcion)}</p>
    <span class="etiqueta-contenido">Ingredientes deshidratados</span>
    <ul class="ingredientes">${s.ingredientes.map((i) => `<li><img src="${p}img/${i.src}" alt="" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><span>${esc(i.nombre)}</span></li>`).join('')}</ul>
    <ul class="sabor-datos">
      <li><b>Cada doypack:</b> 10 bolsitas de 5 g de ${esc(s.nombre)}</li>
      <li><b>También viene en los frascos:</b> ${frascosConSabor(s.nombre).map(esc).join(' · ')}</li>
    </ul>
    <div class="acciones">
      <button type="button" class="boton" data-agregar="doypack" data-variante="${esc(s.nombre)}">Agregar doypack · ${soles(doypack.precio)}</button>
      <a class="boton" href="${p}${urlSabor(s.nombre)}">Ver detalle</a>
    </div>
  </div>
</article>`;
pagina({
  ruta: 'doypacks/', activo: 'doypacks/', titulo: 'Infusiones artesanales en doypack',
  descripcion: 'Seis sabores de infusiones artesanales AROMA en doypack de 10 bolsitas: frutas, hierbas y especias deshidratadas, sin saborizantes artificiales. S/ 15.',
  cuerpo: (p) => `${encabezado('Nuestras infusiones', 'Aroma en <span class="manuscrita">doypack</span>', 'Seis sabores con frutas, hierbas y especias deshidratadas.', 'con-foto foto-doypacks')}
<section class="seccion">
  <div class="contenedor doypack">
    ${img(p, doypack.imagenes[0], { clase: 'doypack-foto', lazy: false })}
    <div class="doypack-texto">
      <p class="destacado">Descubre nuestras seis variedades de infusiones artesanales, elaboradas con frutas, hierbas y especias 100 % deshidratadas, seleccionadas para conservar su aroma, color y esencia natural. Sin saborizantes artificiales.</p>
      <dl class="datos">
        <div><dt>Doypack</dt><dd>${esc(doypack.descripcion)}</dd></div>
        <div><dt>Preparación</dt><dd>Calienta el agua, vierte en tu taza y deja infusionar de 5 a 8 minutos. Permite que los aromas y sabores de nuestras hierbas y frutos se liberen. Disfruta tu momento.</dd></div>
      </dl>
      <span class="sello">${soles(doypack.precio)} <small>el doypack</small></span>
    </div>
  </div>
</section>
${[['Familia frutal', 'Frutas Silvestres'], ['Familia herbal', 'Hierbas del Campo']].map(([t, linea], i) => `<section class="seccion${i ? '' : ' suave'}">
  <div class="contenedor">
    <div class="seccion-titulo izquierda"><span class="antetitulo">${t}</span><h2>Línea ${linea}</h2></div>
    <div class="sabores">${cat.sabores.filter((s) => s.linea === linea).map((s) => filaSabor(p, s)).join('')}</div>
  </div>
</section>`).join('\n')}
${cierre(p)}`
});

// ---------- Cómo preparar (mismo diseño que la página «Cómo preparar» del prototipo) ----------
// Textos largos de cada sabor y en qué frascos viene, tal como en el prototipo aprobado
const SABOR_PREPARAR = {
  'Brisa de Frutos Rojos': ['Una delicada combinación de cereza, arándano y fresa. La canela y el clavo aportan notas cálidas y especiadas, creando una infusión aromática y reconfortante para cualquier momento del día.', 'Frasco Frutas Silvestres (4 bolsitas) y Bosque de Sabores (2).'],
  'Tropical Dorado': ['La jugosa dulzura del mango y la piña se fusiona con la vibrante naranja y el toque dorado de la cúrcuma. Una infusión exótica que despierta los sentidos.', 'Frasco Frutas Silvestres (3 bolsitas) y Bosque de Sabores (2).'],
  'Abrazo Cítrico': ['La frescura de la naranja y la chispa del limón se abrazan con la dulzura de la manzana y el toque especiado del kión.', 'Frasco Frutas Silvestres (3 bolsitas) y Bosque de Sabores (1).'],
  'Armonía Natural': ['La frescura cítrica de la hierba luisa y la dulzura de la manzana y la piña se entrelazan con las notas envolventes de la canela y el clavo.', 'Frasco Hierbas del Campo (4 bolsitas) y Bosque de Sabores (1).'],
  'Equilibrio Andino': ['La tradición herbal del cedrón y la muña, de aroma mentolado, se combina con la chispa del limón y el toque dorado de la cúrcuma. Una infusión refrescante.', 'Frasco Hierbas del Campo (3 bolsitas) y Bosque de Sabores (2).'],
  'Esencia Roja': ['El vibrante carácter del hibisco se une al brillo de la naranja, realzado por el calor profundo de la canela y el clavo. Una infusión intensa para tus momentos de pausa.', 'Frasco Hierbas del Campo (3 bolsitas) y Bosque de Sabores (2).']
};
const CONSERVAR = [
  ['gota', 'Lugar fresco y seco', 'Guárdalo en la alacena, lejos de la humedad.'],
  ['sol', 'Lejos del sol', 'Así los ingredientes conservan mejor su color y su aroma.'],
  ['candado', 'Bien cerrado', 'Cierra el zip del doypack o la tapa del frasco después de cada uso.'],
  ['calendario', 'Revisa la fecha de vencimiento', 'Consumir antes de los 3 meses.']
];
const tituloPrep = (ante, id, titulo, texto) => `<span class="antetitulo">${ante}</span>
    <h2 id="${id}">${titulo}</h2>
    ${texto ? `<p class="prep-intro">${texto}</p>` : ''}`;
const tarjetaSabor = (p, sb) => {
  const [largo, vieneEn] = SABOR_PREPARAR[sb.nombre] || [sb.descripcion, ''];
  return `<article class="prep-sabor">
        <div class="prep-sabor-cabeza" style="background: ${sb.colorFondo}; color: ${sb.colorTexto}">
          <img src="${p}img/${sb.sticker.src}" alt="Sticker ${esc(sb.nombre)}" width="${sb.sticker.w}" height="${sb.sticker.h}" loading="lazy" decoding="async">
          <div><h4>${esc(sb.nombre)}</h4><span>${esc(fraseInfo(sb))}</span></div>
        </div>
        <div class="prep-sabor-cuerpo">
          <p>${esc(largo)}</p>
          <div class="prep-ingredientes">
            <span class="prep-etiqueta">Ingredientes deshidratados</span>
            <ul>${sb.ingredientes.map((i) => `<li><img src="${p}img/${i.src}" alt="" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><span>${esc(i.nombre)}</span></li>`).join('')}</ul>
          </div>
          <div class="prep-medidas">
            <div><b>200 ml</b><span>de agua</span></div>
            <div><b>95 °C</b><span>recién hervida</span></div>
            <div><b>5 a 8 min</b><span>de reposo</span></div>
          </div>
          ${vieneEn ? `<span class="prep-viene"><b>Viene en:</b> ${esc(vieneEn)}</span>` : ''}
        </div>
      </article>`;
};
pagina({
  ruta: 'como-preparar/', activo: 'como-preparar/', titulo: 'Nuestros sabores',
  descripcion: 'Los seis sabores de AROMA: qué ingredientes lleva cada infusión, qué trae cada frasco, cómo prepararla y cómo conservarla.',
  cuerpo: (p) => `<section class="prep-cabecera">
  <div class="contenedor">
    <h1>Nuestros sabores</h1>
    <p>Qué lleva cada infusión AROMA, cómo prepararla y cómo conservarla.</p>
  </div>
</section>
<section class="prep-seccion primera" aria-labelledby="t-preparar">
  <div class="contenedor">
    ${tituloPrep('Preparación', 't-preparar', 'Cuatro pasos, la misma receta para todos los sabores', 'Son las indicaciones de nuestras etiquetas. Cada bolsita trae 5 g de ingredientes deshidratados: frutas, hierbas y especias.')}
    <ol class="prep-pasos">${PREPARAR.map(([i, t, d], n) => `<li>
      <div class="prep-paso-cabeza"><span class="prep-paso-icono">${icono(i, 28)}</span><span class="paso-numero">Paso ${n + 1}</span></div>
      <h3>${t}</h3>
      <p>${d}</p>
    </li>`).join('')}</ol>
    <div class="prep-chips">
      <span class="prep-chip verde">${icono('termometro', 20)} Solo con agua caliente</span>
      <span class="prep-chip terracota"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8"/></svg> Cada bolsita se usa una sola vez</span>
    </div>
  </div>
</section>
<section class="prep-seccion" aria-labelledby="t-sabores">
  <div class="contenedor">
    ${tituloPrep('Nuestros sabores', 't-sabores', 'Seis infusiones artesanales', 'Tres frutales de la línea Frutas Silvestres y tres herbales de Hierbas del Campo. Todas se venden en doypack y vienen en nuestros frascos.')}
    ${['Frutas Silvestres', 'Hierbas del Campo'].map((linea) => `<div class="prep-linea">
      <h3>Línea ${linea}</h3>
      <div class="prep-sabores">${cat.sabores.filter((sb) => sb.linea === linea).map((sb) => tarjetaSabor(p, sb)).join('')}</div>
    </div>`).join('')}
  </div>
</section>
<section class="prep-seccion" aria-labelledby="t-frascos">
  <div class="contenedor">
    ${tituloPrep('Frascos', 't-frascos', '¿Qué trae cada frasco?', 'Cada frasco de vidrio con tapa de bambú trae 10 bolsitas de 5 g. Al terminarlo, puedes reutilizarlo.')}
    <div class="prep-frascos">${porGrupo('frasco').map((x) => `<article>
      <a href="${p}${urlProducto(x)}">${img(p, x.imagenes[0])}</a>
      <div>
        <h3>${esc(x.nombre.replace(/^Frasco /, ''))}</h3>
        <ul>${x.frasco.filas.map(([sb, n]) => `<li><span>${esc(sb)}</span><b>${esc(n)}</b></li>`).join('')}</ul>
        <span class="precio">${soles(x.precio)}</span>
      </div>
    </article>`).join('')}</div>
  </div>
</section>
<section class="prep-seccion ultima" aria-labelledby="t-conservar">
  <div class="contenedor">
    ${tituloPrep('Conservación', 't-conservar', 'Para que conserve su aroma', '')}
    <ul class="prep-conservar">${CONSERVAR.map(([i, t, d]) => `<li>${icono(i, 30)}<div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul>
  </div>
</section>
<section class="prep-ayuda">
  <div class="contenedor">
    <h2>¿Dudas sobre algún sabor?</h2>
    <p>Escríbenos por WhatsApp y te ayudamos a elegir tu infusión o tu box.</p>
    <div class="acciones centro"><a class="boton claro" href="${WA_GENERAL}" data-ubicacion="como-preparar" rel="noopener">${icono('chat', 20)} Escríbenos por WhatsApp</a><a class="boton contorno-claro" href="${p}navidad/">Ver catálogo</a></div>
  </div>
</section>`
});


// ---------- Nosotros ----------
pagina({
  ruta: 'nosotros/', activo: 'nosotros/', titulo: 'Nuestra historia',
  descripcion: 'AROMA es un emprendimiento familiar de Lima: infusiones artesanales con ilustraciones propias y boxes de regalo hechos a mano.',
  cuerpo: (p) => `${encabezado('Hecho a mano, en familia', 'Nuestra historia', '', 'con-foto foto-nosotros')}
<section class="seccion">
  <div class="contenedor nosotros">
    ${fotoNosotros(p)}
    <div class="nosotros-texto">
      ${HISTORIA.map((t) => `<p>${esc(t)}</p>`).join('')}
      <span class="firma">Renzo</span>
    </div>
  </div>
</section>
${cierre(p)}`
});

// ---------- Páginas de producto ----------
const NOMBRE_GRUPO = { detalle: 'Detalles navideños', box: 'Boxes navideños', frasco: 'Frascos AROMA' };
const PADRE = { detalle: ['navidad/', 'Navidad 2026'], box: ['navidad/', 'Navidad 2026'], frasco: ['frascos/', 'Frascos'] };
for (const x of productos.filter((y) => y.slug)) {
  const ruta = urlProducto(x);
  const [rutaPadre, nombrePadre] = PADRE[x.grupo];
  const otros = productos.filter((y) => y.slug && y.id !== x.id && (y.grupo === x.grupo || (x.grupo !== 'frasco' && y.grupo !== 'frasco')))
    .sort((a, b) => Math.abs(a.precio - x.precio) - Math.abs(b.precio - x.precio)).slice(0, 4);
  const oferta = x.precio === x.precioMax
    ? { '@type': 'Offer', price: x.precio.toFixed(2), priceCurrency: 'PEN', ...(URL_SITIO ? { url: absoluta(ruta) } : {}) }
    : { '@type': 'AggregateOffer', lowPrice: x.precio.toFixed(2), highPrice: x.precioMax.toFixed(2), priceCurrency: 'PEN', offerCount: x.variantes.length };
  const datosProducto = { id: x.id, nombre: x.nombre, precio: x.precio };
  pagina({
    ruta, activo: rutaPadre, titulo: `${x.nombre} · ${precioTexto(x)}`,
    descripcion: x.descripcion, imagenOg: 'img/' + x.imagenes[0].src,
    datos: [{
      '@context': 'https://schema.org', '@type': 'Product', name: x.nombre, description: x.descripcion,
      image: x.imagenes.map((im) => (URL_SITIO ? absoluta('img/' + im.src) : 'img/' + im.src)),
      brand: { '@type': 'Brand', name: 'AROMA' }, offers: oferta
    }],
    cuerpo: (p) => `<div class="contenedor">
  <nav class="migas" aria-label="Ruta"><a href="${p}">Inicio</a><span aria-hidden="true">/</span><a href="${p}${rutaPadre}">${nombrePadre}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(x.nombre)}</span></nav>
  <div class="producto">
    <div class="galeria" data-galeria>
      <div class="galeria-principal">${img(p, x.imagenes[0], { clase: 'foto-principal', lazy: false })}</div>
      ${x.imagenes.length > 1 ? `<div class="miniaturas">${x.imagenes.map((im, i) => `<button type="button" class="miniatura"${i ? '' : ' aria-current="true"'} data-foto="${i}" data-src="${p}img/${im.src}" data-alt="${esc(im.alt)}" aria-label="Ver foto: ${esc(im.alt)}">${img(p, im, { alt: '' })}</button>`).join('')}</div>` : ''}
    </div>
    <div class="producto-info">
      <span class="antetitulo">${NOMBRE_GRUPO[x.grupo]}</span>
      <h1>${esc(x.nombre)}</h1>
      <p class="precio grande" data-precio>${precioTexto(x)}</p>
      <p class="descripcion">${esc(x.descripcion)}</p>
      <form class="opciones" data-producto='${esc(JSON.stringify(datosProducto))}'>
        ${x.variantes.length ? `<fieldset><legend>Presentación</legend><div class="pildoras">${x.variantes.map((v, i) => `<label class="pildora"><input type="radio" name="variante" value="${esc(v.nombre)}" data-precio="${v.precio}" data-foto="${v.imagen}"${i ? '' : ' checked'}><span>${esc(v.nombre)}${x.precio !== x.precioMax ? ` · ${soles(v.precio)}` : ''}</span></label>`).join('')}</div></fieldset>` : ''}
        ${x.eligeFrasco ? `<fieldset><legend>Frasco que va dentro</legend><div class="pildoras">${FRASCOS_OPCION.map((f, i) => `<label class="pildora"><input type="radio" name="frasco" value="${f}"${i ? '' : ' checked'}><span>${f}</span></label>`).join('')}</div></fieldset>` : ''}
        ${llevaTarjeta(x) ? `<fieldset class="elige-tarjeta"><legend>Tarjeta navideña <small>(1 por box, incluida)</small></legend>
          <p class="nota">Elige el modelo; la dedicatoria la escribes al enviar el pedido. Para otro box con otra tarjeta, agrégalo de nuevo.</p>
          <div class="tarjetas-opcion">${cat.tarjetas.map((t) => `<label class="opcion-tarjeta"><input type="radio" name="tarjeta" value="Modelo ${t.modelo}"><span><img src="${p}img/${t.mini.src}" alt="Tarjeta navideña modelo ${t.modelo}" width="${t.mini.w}" height="${t.mini.h}" loading="lazy" decoding="async"><b>Modelo ${t.modelo}</b></span></label>`).join('')}</div>
        </fieldset>
        <input type="hidden" name="cantidad" value="1">` : `<div class="cantidad-fila">
          <label for="cantidad">Cantidad</label>
          <div class="cantidad" data-cantidad>
            <button type="button" data-menos aria-label="Quitar uno">−</button>
            <input id="cantidad" name="cantidad" type="number" inputmode="numeric" min="1" max="20" value="1">
            <button type="button" data-mas aria-label="Agregar uno">+</button>
          </div>
        </div>`}
        <div class="acciones">
          <button type="submit" class="boton">Agregar al carrito</button>
          <a class="boton contorno" data-pedir-ahora data-ubicacion="producto" href="${waEnlace(`Hola, AROMA. Quisiera pedir: ${x.nombre}.`)}" rel="noopener">Pedir por WhatsApp</a>
        </div>
      </form>
      <ul class="datos-pedido">
        <li>${icono('listo', 20)}<span>Te confirmamos disponibilidad y fecha de entrega por WhatsApp.</span></li>
        <li>${icono('camion', 20)}<span>Delivery a distritos seleccionados de Lima; el costo se coordina por WhatsApp.</span></li>
        <li>${icono('billetera', 20)}<span>Pago con Yape o Plin.</span></li>
        ${llevaTarjeta(x) ? `<li>${icono('tarjeta', 20)}<span>Incluye tarjeta navideña con tu dedicatoria.</span></li>` : ''}
      </ul>
    </div>
  </div>
  ${x.incluye.length ? `<section class="bloque-incluye"><h2>Qué incluye</h2><ul>${x.incluye.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${x.nota ? `<p class="nota">${esc(x.nota)}</p>` : ''}</section>` : ''}
  ${x.frasco ? `<section class="bloque-incluye"><h2>Qué trae el frasco</h2>${contenidoFrasco(p, x)}<p class="nota">10 bolsitas de 5 g · vidrio borosilicato con tapa de bambú · infusionar de 5 a 8 minutos. <a href="${p}doypacks/">Ver los sabores</a>.</p></section>` : ''}
  <section class="seccion-otros">
    <h2>${x.grupo === 'frasco' ? 'Otros frascos' : 'También te puede gustar'}</h2>
    ${rejilla(p, otros)}
  </section>
</div>`
  });
}

// ---------- Doypacks: una página de detalle por sabor ----------
for (const sb of cat.sabores) {
  const ruta = urlSabor(sb.nombre);
  const nombre = 'Doypack ' + sb.nombre;
  const [largo, vieneEn] = SABOR_PREPARAR[sb.nombre] || [sb.descripcion, ''];
  const fotos = [{ ...doypack.imagenes[0], alt: 'Doypacks AROMA' }, { ...sb.sticker, alt: 'Etiqueta ' + sb.nombre }];
  const otrosSabores = cat.sabores.filter((o) => o.nombre !== sb.nombre).map((o) => ({
    url: urlSabor(o.nombre), clase: 'con-sticker', nombre: 'Doypack ' + o.nombre, descripcion: o.frase,
    precio: doypack.precio, precioMax: doypack.precio, variantes: [], grupo: 'sabor', imagenes: [{ ...o.sticker, alt: 'Etiqueta ' + o.nombre }]
  }));
  const datosProducto = { id: 'doypack', nombre: 'Doypack', precio: doypack.precio };
  pagina({
    ruta, activo: 'doypacks/', titulo: `${nombre} · ${soles(doypack.precio)}`,
    descripcion: `${sb.frase} ${sb.descripcion} Doypack de 10 bolsitas de 5 g.`, imagenOg: 'img/' + doypack.imagenes[0].src,
    datos: [{
      '@context': 'https://schema.org', '@type': 'Product', name: nombre, description: largo,
      image: fotos.map((im) => (URL_SITIO ? absoluta('img/' + im.src) : 'img/' + im.src)),
      brand: { '@type': 'Brand', name: 'AROMA' },
      offers: { '@type': 'Offer', price: doypack.precio.toFixed(2), priceCurrency: 'PEN', ...(URL_SITIO ? { url: absoluta(ruta) } : {}) }
    }],
    cuerpo: (p) => `<div class="contenedor">
  <nav class="migas" aria-label="Ruta"><a href="${p}">Inicio</a><span aria-hidden="true">/</span><a href="${p}doypacks/">Doypacks</a><span aria-hidden="true">/</span><span aria-current="page">${esc(sb.nombre)}</span></nav>
  <div class="producto">
    <div class="galeria" data-galeria>
      <div class="galeria-principal">${img(p, fotos[0], { clase: 'foto-principal', lazy: false })}</div>
      <div class="miniaturas">${fotos.map((im, i) => `<button type="button" class="miniatura"${i ? '' : ' aria-current="true"'} data-foto="${i}" data-src="${p}img/${im.src}" data-alt="${esc(im.alt)}" aria-label="Ver foto: ${esc(im.alt)}">${img(p, im, { alt: '' })}</button>`).join('')}</div>
    </div>
    <div class="producto-info">
      <span class="antetitulo">Doypack · Línea ${esc(sb.linea)}</span>
      <h1 class="manuscrita" style="color: ${sb.colorTexto}">${esc(sb.nombre)}</h1>
      <p class="precio grande" data-precio>${soles(doypack.precio)}</p>
      <p class="sabor-frase" style="color: ${sb.colorTexto}">${esc(sb.frase)}</p>
      <p class="descripcion">${esc(largo)}</p>
      <div class="prep-ingredientes">
        <span class="prep-etiqueta">Ingredientes deshidratados</span>
        <ul>${sb.ingredientes.map((i) => `<li><img src="${p}img/${i.src}" alt="" width="${i.w}" height="${i.h}" loading="lazy" decoding="async"><span>${esc(i.nombre)}</span></li>`).join('')}</ul>
      </div>
      <form class="opciones" data-producto='${esc(JSON.stringify(datosProducto))}'>
        <input type="radio" name="variante" value="${esc(sb.nombre)}" data-precio="${doypack.precio}" checked hidden>
        <div class="cantidad-fila">
          <label for="cantidad">Cantidad</label>
          <div class="cantidad" data-cantidad>
            <button type="button" data-menos aria-label="Quitar uno">−</button>
            <input id="cantidad" name="cantidad" type="number" inputmode="numeric" min="1" max="20" value="1">
            <button type="button" data-mas aria-label="Agregar uno">+</button>
          </div>
        </div>
        <div class="acciones">
          <button type="submit" class="boton">Agregar al carrito</button>
          <a class="boton contorno" data-pedir-ahora data-ubicacion="producto" href="${waEnlace(`Hola, AROMA. Quisiera pedir: ${nombre}.`)}" rel="noopener">Pedir por WhatsApp</a>
        </div>
      </form>
      <ul class="datos-pedido">
        <li>${icono('listo', 20)}<span>Te confirmamos disponibilidad y fecha de entrega por WhatsApp.</span></li>
        <li>${icono('camion', 20)}<span>Delivery a distritos seleccionados de Lima; el costo se coordina por WhatsApp.</span></li>
        <li>${icono('billetera', 20)}<span>Pago con Yape o Plin.</span></li>
      </ul>
    </div>
  </div>
  <section class="bloque-incluye">
    <h2>Qué trae</h2>
    <ul><li>10 bolsitas de 5 g de ${esc(sb.nombre)}</li><li>Doypack kraft con ventana y cierre zip</li></ul>
    <div class="prep-medidas">
      <div><b>200 ml</b><span>de agua</span></div>
      <div><b>95 °C</b><span>recién hervida</span></div>
      <div><b>5 a 8 min</b><span>de reposo</span></div>
    </div>
    ${vieneEn ? `<p class="nota"><b>También viene en:</b> ${esc(vieneEn)} <a href="${p}como-preparar/">Cómo prepararla</a>.</p>` : ''}
  </section>
  <section class="seccion-otros">
    <h2>Otros sabores</h2>
    ${rejilla(p, otrosSabores)}
  </section>
</div>`
  });
}

// ---------- Carrito ----------
const catalogoCarrito = Object.fromEntries(productos.map((x) => [x.id, {
  nombre: x.nombre, precio: x.precio, url: urlProducto(x), img: 'img/' + x.imagenes[0].src, box: llevaTarjeta(x),
  variantes: Object.fromEntries(x.variantes.map((v) => [v.nombre, {
    precio: v.precio, img: 'img/' + x.imagenes[v.imagen].src, ...(x.grupo === 'doypack' ? { url: urlSabor(v.nombre) } : {})
  }]))
}]));
pagina({
  ruta: 'carrito/', activo: null, titulo: 'Tu pedido', sinIndice: true,
  descripcion: 'Revisa tu pedido y envíalo a AROMA por WhatsApp.',
  cuerpo: (p) => `<div class="contenedor carrito-pagina">
  <h1>Tu pedido</h1>
  <noscript><p class="nota">Para usar el carrito, activa JavaScript o escríbenos directamente por <a href="${WA_GENERAL}">WhatsApp</a>.</p></noscript>
  <div class="carrito-vacio" data-vacio hidden>
    <p>Tu carrito está vacío.</p>
    <div class="acciones"><a class="boton" href="${p}navidad/">Ver Navidad 2026</a><a class="boton contorno" href="${p}frascos/">Ver frascos</a></div>
  </div>
  <div class="carrito" data-carrito hidden>
    <ul class="lista-carrito" data-lista></ul>
    <div class="carrito-lateral">
      <section class="resumen" aria-labelledby="titulo-resumen">
        <h2 id="titulo-resumen">Resumen</h2>
        <div class="fila"><span>Productos</span><span data-total></span></div>
        <div class="fila"><span>Delivery</span><span>Se coordina por WhatsApp</span></div>
        <div class="fila total"><span>Total referencial</span><span data-total></span></div>
        <p class="nota">Te confirmamos el total y la disponibilidad por WhatsApp antes de pagar.</p>
      </section>
      <form class="datos-mensaje" data-form-pedido>
        <h2>Datos para el mensaje <small>(opcional)</small></h2>
        <p class="nota">No se guardan en esta página: solo se agregan al mensaje de WhatsApp que tú envías.</p>
        <label>Tu nombre<input name="nombre" maxlength="60" autocomplete="off"></label>
        <label>Distrito de entrega<input name="distrito" maxlength="60" autocomplete="off"></label>
        <label>Fecha deseada<input name="fecha" type="date"></label>
        <div data-solo-boxes hidden>
          <label>Dedicatoria para la tarjeta<textarea name="dedicatoria" maxlength="300" rows="3" autocomplete="off"></textarea></label>
        </div>
        <div data-solo-inicial hidden>
          <label>Inicial para la taza de Mi Inicial Navideña <small>(según disponibilidad)</small><input name="inicial" maxlength="2" autocomplete="off"></label>
        </div>
        <a class="boton boton-whatsapp" data-enviar data-ubicacion="carrito" href="${WA_GENERAL}" rel="noopener">${icono('chat', 20)} Enviar pedido por WhatsApp</a>
      </form>
    </div>
  </div>
</div>
<script type="application/json" id="catalogo-carrito">${JSON.stringify(catalogoCarrito).replace(/</g, '\\u003c')}</script>`
});

// ---------- 404 ----------
pagina({
  ruta: '404.html', activo: null, titulo: 'Página no encontrada', sinIndice: true, base: true,
  descripcion: 'La página que buscas no existe.',
  cuerpo: (p) => `<section class="seccion"><div class="contenedor centro-texto">
  <h1>No encontramos esta página</h1>
  <p>Puede que el enlace haya cambiado. Te dejamos algunos caminos:</p>
  <div class="acciones centro"><a class="boton" href="${p}">Ir al inicio</a><a class="boton contorno" href="${p}navidad/">Ver Navidad 2026</a></div>
</div></section>`
});

// ---------- Escribir el sitio ----------
fs.rmSync(SALIDA, { recursive: true, force: true });
for (const pg of paginas) {
  const archivo = pg.ruta.endsWith('.html') ? path.join(SALIDA, pg.ruta) : path.join(SALIDA, pg.ruta, 'index.html');
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, pg.html);
}
fs.cpSync(path.join(RAIZ, 'fuente', 'img'), path.join(SALIDA, 'img'), { recursive: true });
fs.mkdirSync(path.join(SALIDA, 'assets'), { recursive: true });
for (const f of ['estilos.css', 'app.js', 'icono-64.png', 'icono-180.png']) fs.copyFileSync(path.join(RAIZ, 'fuente', f), path.join(SALIDA, 'assets', f));
fs.writeFileSync(path.join(SALIDA, '.nojekyll'), '');
fs.writeFileSync(path.join(SALIDA, 'robots.txt'), `User-agent: *\nAllow: /\n${URL_SITIO ? `Sitemap: ${URL_SITIO}/sitemap.xml\n` : ''}`);
if (URL_SITIO) {
  const urls = paginas.filter((pg) => pg.indexable).map((pg) => `  <url><loc>${absoluta(pg.ruta)}</loc></url>`).join('\n');
  fs.writeFileSync(path.join(SALIDA, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
}
console.log(`sitio/: ${paginas.length} páginas${URL_SITIO ? ' · ' + URL_SITIO : ' · sin url configurada'}${GA4 ? ' · Google Analytics ' + GA4 : ' · sin analítica'}`);
