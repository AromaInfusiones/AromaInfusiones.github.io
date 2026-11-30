/* AROMA · menú, carrito (solo productos y cantidades en este navegador), mensaje de WhatsApp y analítica con permiso */
(() => {
  'use strict';
  const doc = document.documentElement;
  const RAIZ = doc.dataset.raiz || './';
  const WA = doc.dataset.wa || '';
  const GA = doc.dataset.ga4 || '';
  const CLAVE_CARRITO = 'aroma-carrito-v1';
  const CLAVE_COOKIES = 'aroma-cookies';
  const MAX = 20;

  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* almacenamiento no disponible */ } };
  const soles = (n) => 'S/ ' + (Number.isInteger(n) ? String(n) : n.toFixed(2));
  const enlaceWa = (texto) => `https://wa.me/${WA}?text=${encodeURIComponent(texto)}`;
  const $$ = (sel, base = document) => Array.from(base.querySelectorAll(sel));

  // ---------- Analítica (solo si el sitio tiene ID y el visitante aceptó) ----------
  let gaActivo = false;
  function cargarAnalitica() {
    if (!GA || gaActivo) return;
    gaActivo = true;
    window['ga-disable-' + GA] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
    document.head.appendChild(s);
  }
  function apagarAnalitica() {
    if (!GA) return;
    window['ga-disable-' + GA] = true;
    gaActivo = false;
    const dominios = ['', location.hostname, '.' + location.hostname.replace(/^www\./, '')];
    document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga/.test(n)).forEach((n) => {
      dominios.forEach((d) => { document.cookie = `${n}=; Max-Age=0; path=/${d ? '; domain=' + d : ''}`; });
    });
  }
  // Solo datos de productos: nunca nombre, celular, dirección ni dedicatoria
  function evento(nombre, datos) {
    if (gaActivo && typeof window.gtag === 'function') window.gtag('event', nombre, datos || {});
  }
  function avisoCookies() {
    if (!GA) return;
    const aviso = document.querySelector('[data-aviso-cookies]');
    const eleccion = leer(CLAVE_COOKIES);
    if (eleccion === 'si') cargarAnalitica();
    if (aviso && !eleccion) aviso.hidden = false;
    const decidir = (valor) => {
      escribir(CLAVE_COOKIES, valor);
      if (aviso) aviso.hidden = true;
      if (valor === 'si') cargarAnalitica(); else apagarAnalitica();
    };
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-cookies-si]')) decidir('si');
      else if (e.target.closest('[data-cookies-no]')) decidir('no');
      else if (e.target.closest('[data-cookies-abrir]') && aviso) { aviso.hidden = false; aviso.querySelector('button').focus(); }
    });
  }

  // ---------- Menú en celular ----------
  function menu() {
    const boton = document.querySelector('.boton-menu');
    const nav = document.getElementById('menu');
    if (!boton || !nav) return;
    boton.addEventListener('click', () => {
      const abierto = nav.classList.toggle('abierto');
      boton.setAttribute('aria-expanded', String(abierto));
      boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    });
  }

  // ---------- Carrito ----------
  const clave = (i) => [i.id, i.variante || '', i.frasco || '', i.tarjeta || ''].join('|');
  const tarjetaValida = (t) => (/^Modelo [1-9]$/.test(t || '') ? t : '');
  // Texto de opciones de una línea del pedido: «(frasco X, tarjeta modelo 3)»
  const detalleLinea = (frasco, tarjeta, conTarjeta) => {
    const partes = [];
    if (frasco) partes.push('frasco ' + frasco);
    if (tarjeta) partes.push('tarjeta ' + tarjeta.toLowerCase());
    else if (conTarjeta) partes.push('tarjeta por elegir');
    return partes.length ? ` (${partes.join(', ')})` : '';
  };
  function carrito() {
    try {
      const c = JSON.parse(leer(CLAVE_CARRITO) || '[]');
      return Array.isArray(c) ? c.filter((i) => i && typeof i.id === 'string' && Number.isInteger(i.cantidad) && i.cantidad > 0) : [];
    } catch (e) { return []; }
  }
  function guardar(c) {
    escribir(CLAVE_CARRITO, JSON.stringify(c.map((i) => ({ id: i.id, variante: i.variante || '', frasco: i.frasco || '', tarjeta: tarjetaValida(i.tarjeta), cantidad: Math.min(MAX, i.cantidad) }))));
    contador();
  }
  function contador() {
    const n = carrito().reduce((s, i) => s + i.cantidad, 0);
    $$('[data-contador]').forEach((el) => { el.textContent = String(n); el.hidden = n === 0; });
    $$('.boton-icono[href$="carrito/"]').forEach((a) => a.setAttribute('aria-label', n ? `Ver carrito, ${n} ${n === 1 ? 'producto' : 'productos'}` : 'Ver carrito'));
  }
  function agregar(item) {
    const c = carrito();
    const existente = c.find((i) => clave(i) === clave(item));
    if (existente) existente.cantidad = Math.min(MAX, existente.cantidad + item.cantidad);
    else c.push(item);
    guardar(c);
  }
  let temporizador;
  function avisar(texto) {
    const aviso = document.querySelector('[data-aviso]');
    if (!aviso) return;
    aviso.textContent = '';
    const span = document.createElement('span');
    span.textContent = texto;
    const a = document.createElement('a');
    a.href = RAIZ + 'carrito/';
    a.textContent = 'Ver carrito';
    aviso.append(span, a);
    aviso.hidden = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { aviso.hidden = true; }, 5000);
  }
  const datoProducto = (id, nombre, precio, variante, cantidad) => ({
    currency: 'PEN', value: precio * cantidad,
    items: [{ item_id: id, item_name: nombre, item_variant: variante || undefined, price: precio, quantity: cantidad }]
  });

  // Botones «Agregar» de las páginas de frascos y doypacks
  function agregarRapido() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-agregar]');
      if (!b) return;
      const item = { id: b.dataset.agregar, variante: b.dataset.variante || '', frasco: '', cantidad: 1 };
      agregar(item);
      const nombre = b.dataset.variante ? 'un doypack ' + b.dataset.variante : 'el producto';
      avisar(`Agregaste ${nombre} al carrito.`);
      evento('add_to_cart', { currency: 'PEN', items: [{ item_id: item.id, item_variant: item.variante || undefined, quantity: 1 }] });
    });
  }

  // ---------- Página de producto ----------
  function paginaProducto() {
    const form = document.querySelector('form[data-producto]');
    if (!form) return;
    const prod = JSON.parse(form.dataset.producto);
    const precioEl = document.querySelector('[data-precio]');
    const foto = document.querySelector('.foto-principal');
    const miniaturas = $$('.miniatura');
    const cantidad = form.querySelector('input[name="cantidad"]');
    const pedirAhora = form.querySelector('[data-pedir-ahora]');

    const seleccion = () => {
      const v = form.querySelector('input[name="variante"]:checked');
      const f = form.querySelector('input[name="frasco"]:checked');
      const t = form.querySelector('input[name="tarjeta"]:checked');
      const n = Math.max(1, Math.min(MAX, parseInt(cantidad.value, 10) || 1));
      return { variante: v ? v.value : '', frasco: f ? f.value : '', tarjeta: t ? t.value : '', cantidad: n, precio: v ? Number(v.dataset.precio) : prod.precio, fotoVariante: v ? v.dataset.foto : null };
    };
    const mostrarFoto = (i) => {
      const m = miniaturas.find((x) => x.dataset.foto === String(i));
      if (!m || !foto) return;
      foto.src = m.dataset.src;
      foto.alt = m.dataset.alt;
      miniaturas.forEach((x) => x.setAttribute('aria-current', String(x === m)));
    };
    const actualizar = () => {
      const s = seleccion();
      if (precioEl) precioEl.textContent = soles(s.precio);
      const partes = [prod.nombre, s.variante].filter(Boolean).join(' – ');
      const conTarjeta = !!form.querySelector('input[name="tarjeta"]');
      const texto = `Hola, AROMA. Quisiera pedir:\n• ${s.cantidad} × ${partes}${detalleLinea(s.frasco, s.tarjeta, conTarjeta)} – ${soles(s.precio * s.cantidad)}\n\n¿Está disponible?`;
      if (pedirAhora) pedirAhora.href = enlaceWa(texto);
    };
    miniaturas.forEach((m) => m.addEventListener('click', () => mostrarFoto(m.dataset.foto)));
    form.addEventListener('change', (e) => {
      if (e.target.name === 'variante' && e.target.dataset.foto) mostrarFoto(e.target.dataset.foto);
      actualizar();
    });
    form.addEventListener('input', actualizar);
    // Los boxes con tarjeta no tienen selector de cantidad (1 tarjeta por box)
    const menos = form.querySelector('[data-menos]');
    const mas = form.querySelector('[data-mas]');
    if (menos) menos.addEventListener('click', () => { cantidad.value = Math.max(1, (parseInt(cantidad.value, 10) || 1) - 1); actualizar(); });
    if (mas) mas.addEventListener('click', () => { cantidad.value = Math.min(MAX, (parseInt(cantidad.value, 10) || 1) + 1); actualizar(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const s = seleccion();
      cantidad.value = s.cantidad;
      agregar({ id: prod.id, variante: s.variante, frasco: s.frasco, tarjeta: s.tarjeta, cantidad: s.cantidad });
      avisar(`Agregaste ${s.cantidad} × ${prod.nombre}${s.variante ? ' (' + s.variante + ')' : ''} al carrito.`);
      evento('add_to_cart', datoProducto(prod.id, prod.nombre, s.precio, s.variante, s.cantidad));
    });
    const inicial = seleccion();
    if (inicial.precio !== prod.precio && precioEl) precioEl.textContent = soles(inicial.precio);
    actualizar();
    evento('view_item', datoProducto(prod.id, prod.nombre, inicial.precio, inicial.variante, 1));
  }

  // ---------- Página del carrito ----------
  function paginaCarrito() {
    const caja = document.querySelector('[data-carrito]');
    const datosCat = document.getElementById('catalogo-carrito');
    if (!caja || !datosCat) return;
    const cat = JSON.parse(datosCat.textContent);
    const vacio = document.querySelector('[data-vacio]');
    const lista = caja.querySelector('[data-lista]');
    const form = caja.querySelector('[data-form-pedido]');
    const enviar = caja.querySelector('[data-enviar]');

    const detalle = (i) => {
      const p = cat[i.id];
      if (!p) return null;
      const v = i.variante ? p.variantes[i.variante] : null;
      if (i.variante && !v) return null;
      return { ...i, tarjeta: p.box ? tarjetaValida(i.tarjeta) : '', nombre: p.nombre, precio: v ? v.precio : p.precio, img: v ? v.img : p.img, url: (v && v.url) || p.url, box: p.box };
    };
    const lineas = () => carrito().map(detalle).filter(Boolean);

    function mensaje(ls) {
      const total = ls.reduce((s, l) => s + l.precio * l.cantidad, 0);
      const f = new FormData(form);
      const dato = (n) => String(f.get(n) || '').trim();
      const filas = ['Hola, AROMA. Quiero hacer este pedido:', ''];
      ls.forEach((l) => {
        const nombre = [l.nombre, l.variante].filter(Boolean).join(' – ');
        filas.push(`• ${l.cantidad} × ${nombre}${detalleLinea(l.frasco, l.tarjeta, l.box)} – ${soles(l.precio * l.cantidad)}`);
      });
      filas.push('', `Total referencial: ${soles(total)} (coordinar delivery)`);
      const extra = [];
      if (dato('nombre')) extra.push('Nombre: ' + dato('nombre'));
      if (dato('distrito')) extra.push('Distrito: ' + dato('distrito'));
      if (dato('fecha')) {
        const [a, m, d] = dato('fecha').split('-');
        extra.push('Fecha deseada: ' + (d && m && a ? `${d}/${m}/${a}` : dato('fecha')));
      }
      const hayBox = ls.some((l) => l.box);
      if (hayBox && dato('dedicatoria')) extra.push('Dedicatoria: ' + dato('dedicatoria'));
      if (ls.some((l) => l.id === 'box-06') && dato('inicial')) extra.push('Inicial para la taza: ' + dato('inicial').toUpperCase());
      if (extra.length) filas.push('', ...extra);
      return { texto: filas.join('\n'), total };
    }

    function actualizarEnlace() {
      const ls = lineas();
      if (!ls.length) return;
      enviar.href = enlaceWa(mensaje(ls).texto);
    }

    function cambiarCantidad(k, delta) {
      const c = carrito();
      const i = c.find((x) => clave(x) === k);
      if (!i) return;
      i.cantidad = Math.max(0, Math.min(MAX, i.cantidad + delta));
      guardar(c.filter((x) => x.cantidad > 0));
      pintar();
    }

    function pintar() {
      const ls = lineas();
      // Limpia del carrito los productos que ya no existen en el catálogo
      const guardados = carrito();
      if (guardados.length !== ls.length) guardar(ls.map(({ id, variante, frasco, tarjeta, cantidad }) => ({ id, variante, frasco, tarjeta, cantidad })));
      vacio.hidden = ls.length > 0;
      caja.hidden = ls.length === 0;
      lista.textContent = '';
      ls.forEach((l) => {
        const k = clave(l);
        const li = document.createElement('li');
        li.className = 'item-carrito';
        const im = document.createElement('img');
        im.src = RAIZ + l.img; im.alt = ''; im.width = 92; im.height = 112; im.loading = 'lazy';
        const tx = document.createElement('div');
        tx.className = 'item-texto';
        const cab = document.createElement('div');
        cab.className = 'item-cabeza';
        const a = document.createElement('a');
        a.href = RAIZ + l.url; a.textContent = l.nombre;
        const quitar = document.createElement('button');
        quitar.type = 'button'; quitar.className = 'quitar'; quitar.textContent = '×';
        quitar.setAttribute('aria-label', 'Quitar ' + l.nombre);
        quitar.addEventListener('click', () => cambiarCantidad(k, -MAX));
        cab.append(a, quitar);
        const op = document.createElement('span');
        op.className = 'item-opciones';
        op.textContent = [l.variante, l.frasco ? 'Frasco ' + l.frasco : '', l.box ? (l.tarjeta ? 'Tarjeta ' + l.tarjeta.toLowerCase() : 'Tarjeta por elegir') : ''].filter(Boolean).join(' · ') || soles(l.precio) + ' c/u';
        const pie = document.createElement('div');
        pie.className = 'item-pie';
        const cant = document.createElement('div');
        cant.className = 'cantidad';
        cant.setAttribute('role', 'group');
        cant.setAttribute('aria-label', 'Cantidad de ' + l.nombre);
        const menos = document.createElement('button');
        menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Quitar uno');
        menos.addEventListener('click', () => cambiarCantidad(k, -1));
        const n = document.createElement('span');
        n.className = 'numero'; n.textContent = String(l.cantidad);
        n.style.minWidth = '32px'; n.style.textAlign = 'center'; n.style.fontWeight = '600';
        const mas = document.createElement('button');
        mas.type = 'button'; mas.textContent = '+'; mas.setAttribute('aria-label', 'Agregar uno');
        mas.disabled = l.cantidad >= MAX;
        mas.addEventListener('click', () => cambiarCantidad(k, 1));
        cant.append(menos, n, mas);
        const precio = document.createElement('strong');
        precio.textContent = soles(l.precio * l.cantidad);
        pie.append(cant, precio);
        tx.append(cab, op, pie);
        li.append(im, tx);
        lista.append(li);
      });
      const total = ls.reduce((s, l) => s + l.precio * l.cantidad, 0);
      $$('[data-total]', caja).forEach((el) => { el.textContent = soles(total); });
      form.querySelector('[data-solo-boxes]').hidden = !ls.some((l) => l.box);
      form.querySelector('[data-solo-inicial]').hidden = !ls.some((l) => l.id === 'box-06');
      actualizarEnlace();
    }

    form.addEventListener('input', actualizarEnlace);
    form.addEventListener('change', actualizarEnlace);
    form.addEventListener('submit', (e) => e.preventDefault());
    enviar.addEventListener('click', () => {
      const ls = lineas();
      if (!ls.length) return;
      evento('generate_lead', { currency: 'PEN', value: mensaje(ls).total, items: ls.map((l) => ({ item_id: l.id, item_name: l.nombre, item_variant: l.variante || undefined, price: l.precio, quantity: l.cantidad })) });
    });
    window.addEventListener('storage', (e) => { if (e.key === CLAVE_CARRITO) pintar(); });
    pintar();
    const ls = lineas();
    if (ls.length) evento('view_cart', { currency: 'PEN', value: ls.reduce((s, l) => s + l.precio * l.cantidad, 0) });
  }

  // Clics en enlaces de WhatsApp (sin datos personales: solo dónde estaba el botón)
  function medirWhatsapp() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="https://wa.me/"]');
      if (a) evento('clic_whatsapp', { ubicacion: a.dataset.ubicacion || 'otro' });
    });
  }

  avisoCookies();
  menu();
  contador();
  agregarRapido();
  paginaProducto();
  paginaCarrito();
  medirWhatsapp();
  window.addEventListener('storage', (e) => { if (e.key === CLAVE_CARRITO) contador(); });
})();
