// Licorera al Día — API (Netlify Functions + Netlify Blobs)
// Vibras Positivas HM
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const config = { path: "/api/*" };

const db = () => getStore({ name: "licorera", consistency: "strong" });
const imgStore = () => getStore({ name: "licorera-img", consistency: "strong" });

/* ---------- utilidades ---------- */
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const err = (msg, status = 400) => json({ error: msg }, status);

// Hora real de Colombia (UTC-5, sin horario de verano)
const bogota = (d = new Date()) => new Date(d.getTime() - 5 * 3600 * 1000);
const isoLocal = (d = new Date()) => bogota(d).toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
const dayKey = (d = new Date()) => bogota(d).toISOString().slice(0, 10);
const rid = (n = 4) => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const b = crypto.randomBytes(n);
  for (let i = 0; i < n; i++) s += abc[b[i] % abc.length];
  return s;
};
const idFecha = (pref = "") => {
  const k = dayKey();
  return pref + k.slice(2, 4) + k.slice(5, 7) + k.slice(8, 10) + "-" + rid(4);
};
const fechaDeId = (id) => {
  const m = String(id).match(/(\d{2})(\d{2})(\d{2})-/);
  return m ? `20${m[1]}-${m[2]}-${m[3]}` : null;
};
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const str = (v, max = 300) => String(v ?? "").trim().slice(0, max);

function haversineKm(a, b) {
  const R = 6371, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* ---------- datos por defecto ---------- */
const PHOTOS = {
  hero1: "https://images.unsplash.com/photo-1609330578888-d7d34c3f8718?fm=jpg&q=70&w=1600&auto=format&fit=crop",
  hero2: "https://images.unsplash.com/photo-1534238190030-235ef5040458?fm=jpg&q=70&w=1600&auto=format&fit=crop",
  hero3: "https://images.unsplash.com/photo-1725834387320-ef89e9478abd?fm=jpg&q=70&w=1600&auto=format&fit=crop",
  hero4: "https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?fm=jpg&q=70&w=1600&auto=format&fit=crop",
  shelf: "https://images.unsplash.com/photo-1665610969769-b334e8bed838?fm=jpg&q=70&w=800&auto=format&fit=crop",
  beer: "https://images.unsplash.com/photo-1643508543350-2c2b679f304b?fm=jpg&q=70&w=800&auto=format&fit=crop",
  cold: "https://images.unsplash.com/photo-1643508543350-2c2b679f304b?fm=jpg&q=70&w=800&auto=format&fit=crop",
  pour: "https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?fm=jpg&q=70&w=800&auto=format&fit=crop",
  store: "https://images.unsplash.com/photo-1609330578888-d7d34c3f8718?fm=jpg&q=70&w=800&auto=format&fit=crop",
  bar: "https://images.unsplash.com/photo-1534238190030-235ef5040458?fm=jpg&q=70&w=800&auto=format&fit=crop",
};

const DEFAULT_CONFIG = {
  nombre: "Licorera al Día",
  eslogan: "Tu licorera a un clic: domicilios rápidos, siempre frío",
  sloganEn: "Your liquor store one tap away: fast delivery, always cold",
  ciudad: "Caucasia, Antioquia",
  direccion: "Dirección del local",
  whatsapp: "573117700431",
  nequi: "",
  portadas: [PHOTOS.hero1, PHOTOS.hero2, PHOTOS.hero3, PHOTOS.hero4],
  avisos: [
    "Domicilios en todo el pueblo",
    "Combos para el partido y el fin de semana",
    "Hielo y cerveza siempre fríos",
    "Paga en efectivo, Nequi o Daviplata",
  ],
  avisosEn: [
    "Delivery all over town",
    "Combos for game day and the weekend",
    "Ice and beer always cold",
    "Pay cash, Nequi or Daviplata",
  ],
  categorias: ["Combos", "Aguardiente", "Ron", "Cerveza", "Whisky", "Vinos", "Tequila y vodka", "Hielo y bebidas", "Mecato", "Cigarrillos"],
  // Horario de ejemplo: el administrador debe ajustarlo al decreto municipal vigente
  horario: {
    0: { abre: "10:00", cierra: "22:00", cerrado: false },
    1: { abre: "09:00", cierra: "23:00", cerrado: false },
    2: { abre: "09:00", cierra: "23:00", cerrado: false },
    3: { abre: "09:00", cierra: "23:00", cerrado: false },
    4: { abre: "09:00", cierra: "23:00", cerrado: false },
    5: { abre: "09:00", cierra: "02:00", cerrado: false },
    6: { abre: "09:00", cierra: "02:00", cerrado: false },
  },
  leySeca: [], // [{desde:"2026-12-24T18:00", hasta:"2026-12-25T06:00", motivo:"..."}]
  cerradoManual: false,
  domicilio: {
    lat: 7.9865, lng: -75.1935, // Caucasia (aprox.). Fíjela con el GPS desde Ajustes.
    base: 3000, porKm: 1000, kmIncluidos: 2, radioKm: 8,
    gratisDesde: 150000, pedidoMinimo: 20000, redondeo: 500,
  },
  puntos: { cadaPesos: 1000, valorPunto: 10, activo: true },
  pagos: ["Efectivo", "Nequi", "Daviplata", "Transferencia", "Tarjeta"],
  stockMinimoGeneral: 6,
};

function seedProducts() {
  const p = (nombre, categoria, presentacion, precio, costo, stock, img, extra = {}) => ({
    id: "P" + rid(6), nombre, categoria, presentacion, precio, costo, stock,
    stockMin: 6, codigo: "", img, visible: true, destacado: false, precioAntes: 0, retornable: false, ...extra,
  });
  return [
    p("Combo Partido", "Combos", "1 aguardiente 750 ml + 6 cervezas + hielo", 89000, 70000, 15, PHOTOS.cold, { destacado: true, precioAntes: 98000 }),
    p("Combo Parche", "Combos", "1 ron 750 ml + 2 gaseosas 1,5 L + hielo", 79000, 61000, 12, PHOTOS.pour, { destacado: true, precioAntes: 86000 }),
    p("Aguardiente tradicional", "Aguardiente", "Botella 750 ml", 52000, 41000, 40, PHOTOS.shelf, { destacado: true }),
    p("Aguardiente sin azúcar", "Aguardiente", "Media 375 ml", 28000, 21500, 30, PHOTOS.shelf),
    p("Ron añejo 8 años", "Ron", "Botella 750 ml", 68000, 53000, 18, PHOTOS.bar),
    p("Ron blanco", "Ron", "Botella 750 ml", 45000, 35000, 20, PHOTOS.bar),
    p("Cerveza lager", "Cerveza", "Six pack lata 330 ml", 21000, 16500, 60, PHOTOS.beer, { destacado: true }),
    p("Cerveza retornable", "Cerveza", "Canasta x 30 botellas", 85000, 70000, 10, PHOTOS.beer, { retornable: true }),
    p("Whisky 12 años", "Whisky", "Botella 700 ml", 145000, 115000, 8, PHOTOS.store),
    p("Vino tinto", "Vinos", "Botella 750 ml", 38000, 27000, 14, PHOTOS.store),
    p("Tequila reposado", "Tequila y vodka", "Botella 750 ml", 110000, 86000, 6, PHOTOS.bar),
    p("Hielo", "Hielo y bebidas", "Bolsa 2 kg", 4000, 2200, 50, PHOTOS.cold),
    p("Gaseosa cola", "Hielo y bebidas", "Botella 1,5 L", 6500, 4800, 40, PHOTOS.cold),
    p("Agua", "Hielo y bebidas", "Botella 600 ml", 2500, 1500, 40, PHOTOS.cold),
    p("Mecato surtido", "Mecato", "Paquete familiar", 7000, 5000, 30, PHOTOS.store),
  ];
}

/* ---------- acceso a datos ---------- */
// Fotos de ejemplo antiguas que mostraban marcas: se cambian por fotos sin marcas
const FOTOS_VIEJAS = {
  "photo-1567207448260-ed4cc6afbbc1": "photo-1643508543350-2c2b679f304b",
  "photo-1733333737636-9b607a01edc3": "photo-1665610969769-b334e8bed838",
  "photo-1718347478205-b896d59b1d6b": "photo-1609330578888-d7d34c3f8718",
  "photo-1704183922780-9374ba7e2b21": "photo-1725834387320-ef89e9478abd",
};
async function getJSON(key, def) {
  let v = await db().get(key, { type: "text" });
  if (v == null) return def;
  if ((key === "products" || key === "config") && /photo-1(567207448260|733333737636|718347478205|704183922780)/.test(v)) {
    for (const [a, b] of Object.entries(FOTOS_VIEJAS)) v = v.split(a).join(b);
    await db().set(key, v);
  }
  return JSON.parse(v);
}
const setJSON = (key, val) => db().setJSON(key, val);

async function getConfig() {
  const c = await getJSON("config", null);
  if (!c) { await setJSON("config", DEFAULT_CONFIG); return structuredClone(DEFAULT_CONFIG); }
  return { ...DEFAULT_CONFIG, ...c, domicilio: { ...DEFAULT_CONFIG.domicilio, ...(c.domicilio || {}) }, puntos: { ...DEFAULT_CONFIG.puntos, ...(c.puntos || {}) } };
}
async function getProducts() {
  let p = await getJSON("products", null);
  if (!p) { p = seedProducts(); await setJSON("products", p); }
  return p;
}
async function listPrefix(prefix) {
  const out = [];
  const { blobs } = await db().list({ prefix });
  for (const b of blobs) {
    const v = await db().get(b.key, { type: "json" });
    if (v) out.push(v);
  }
  return out;
}
function daysBetween(desde, hasta, max = 120) {
  const out = [];
  let d = new Date(desde + "T00:00:00Z");
  const h = new Date(hasta + "T00:00:00Z");
  while (d <= h && out.length < max) { out.push(d.toISOString().slice(0, 10)); d = new Date(d.getTime() + 86400000); }
  return out;
}
async function listByDays(base, desde, hasta) {
  let all = [];
  for (const day of daysBetween(desde, hasta)) all = all.concat(await listPrefix(`${base}/${day}/`));
  return all;
}

/* ---------- horario ---------- */
function estadoTienda(cfg, when = new Date()) {
  const local = isoLocal(when);
  const b = bogota(when);
  const dow = b.getUTCDay();
  const hm = local.slice(11, 16);
  for (const ls of cfg.leySeca || []) {
    if (ls.desde && ls.hasta && local >= ls.desde && local <= ls.hasta)
      return { abierto: false, motivo: "leySeca", detalle: ls.motivo || "", hasta: ls.hasta };
  }
  if (cfg.cerradoManual) return { abierto: false, motivo: "manual" };
  const H = cfg.horario || {};
  const hoy = H[dow], ayer = H[(dow + 6) % 7];
  if (ayer && !ayer.cerrado && ayer.cierra <= ayer.abre && hm < ayer.cierra) return { abierto: true, cierra: ayer.cierra };
  if (hoy && !hoy.cerrado) {
    const cruza = hoy.cierra <= hoy.abre;
    if (cruza ? hm >= hoy.abre : hm >= hoy.abre && hm < hoy.cierra) return { abierto: true, cierra: hoy.cierra };
  }
  return { abierto: false, motivo: "horario", abre: hoy && !hoy.cerrado ? hoy.abre : null };
}

function tarifaDomicilio(cfg, subtotal, gps) {
  const d = cfg.domicilio;
  if (subtotal >= d.gratisDesde && d.gratisDesde > 0) return { valor: 0, km: gps ? haversineKm(d, gps) : null, gratis: true };
  if (!gps) return { valor: d.base, km: null, confirmar: true };
  const km = haversineKm(d, gps);
  if (d.radioKm > 0 && km > d.radioKm) return { valor: null, km, fuera: true };
  let v = d.base + Math.max(0, km - d.kmIncluidos) * d.porKm;
  const r = d.redondeo || 500;
  v = Math.ceil(v / r) * r;
  return { valor: v, km };
}

/* ---------- autenticación ---------- */
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString("hex");
const b64u = (s) => Buffer.from(s).toString("base64url");
async function getAuth() { return getJSON("auth", null); }
function firmar(auth, rol) {
  const payload = b64u(JSON.stringify({ rol, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }));
  const sig = crypto.createHmac("sha256", auth.secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
async function rolDe(req) {
  const h = req.headers.get("authorization") || "";
  const tok = h.replace(/^Bearer\s+/i, "");
  if (!tok.includes(".")) return null;
  const auth = await getAuth();
  if (!auth) return null;
  const [payload, sig] = tok.split(".");
  const ok = crypto.createHmac("sha256", auth.secret).update(payload).digest("base64url");
  if (ok.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(ok), Buffer.from(sig))) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (p.exp < Date.now()) return null;
    return p.rol;
  } catch { return null; }
}

/* ---------- inventario ---------- */
async function moverStock(items, signo, motivo, ref) {
  const products = await getProducts();
  const moves = [];
  for (const it of items) {
    const p = products.find((x) => x.id === it.id);
    if (!p) continue;
    const delta = signo * num(it.cant);
    p.stock = num(p.stock) + delta;
    moves.push({ id: idFecha("M"), fecha: isoLocal(), productId: p.id, nombre: p.nombre, delta, stock: p.stock, motivo, ref });
  }
  await setJSON("products", products);
  for (const m of moves) await setJSON(`moves/${dayKey()}/${m.id}`, m);
  return products;
}

async function sumarCliente(cfg, { tel, nombre, direccion }, total) {
  tel = str(tel, 20).replace(/\D/g, "");
  if (!tel) return;
  const clientes = await getJSON("clientes", {});
  const c = clientes[tel] || { tel, nombre: "", direccion: "", compras: 0, total: 0, puntos: 0, primera: isoLocal() };
  c.nombre = nombre || c.nombre;
  c.direccion = direccion || c.direccion;
  c.compras += 1;
  c.total += total;
  if (cfg.puntos?.activo && cfg.puntos.cadaPesos > 0) c.puntos += Math.floor(total / cfg.puntos.cadaPesos);
  c.ultima = isoLocal();
  clientes[tel] = c;
  await setJSON("clientes", clientes);
}

/* ---------- validación de pedidos ---------- */
async function armarItems(rawItems, products) {
  const items = [];
  for (const r of (Array.isArray(rawItems) ? rawItems : []).slice(0, 80)) {
    const p = products.find((x) => x.id === r.id);
    const cant = Math.max(0, Math.floor(num(r.cant)));
    if (!p || !cant) continue;
    items.push({ id: p.id, nombre: p.nombre, presentacion: p.presentacion, precio: num(p.precio), costo: num(p.costo), cant, codigo: p.codigo || "" });
  }
  return items;
}
const sumar = (items) => items.reduce((s, i) => s + i.precio * i.cant, 0);

/* ---------- informes ---------- */
async function informe(desde, hasta) {
  const ventas = await listByDays("sales", desde, hasta);
  const pedidos = (await listByDays("orders", desde, hasta)).filter((o) => o.estado === "entregado");
  const registros = [
    ...ventas.map((v) => ({ canal: "Caja", total: v.total, pago: v.pago, items: v.items, fecha: v.fecha, domicilio: 0 })),
    ...pedidos.map((o) => ({ canal: "Domicilio", total: o.total, pago: o.pago, items: o.items, fecha: o.fecha, domicilio: o.domicilio || 0 })),
  ];
  const r = { desde, hasta, ventas: 0, costo: 0, domicilios: 0, transacciones: registros.length, porPago: {}, porCanal: {}, porDia: {}, porHora: {}, top: {} };
  for (const x of registros) {
    r.ventas += x.total;
    r.domicilios += x.domicilio;
    r.porPago[x.pago || "Otro"] = (r.porPago[x.pago || "Otro"] || 0) + x.total;
    r.porCanal[x.canal] = (r.porCanal[x.canal] || 0) + x.total;
    const d = (x.fecha || "").slice(0, 10);
    r.porDia[d] = (r.porDia[d] || 0) + x.total;
    const h = (x.fecha || "").slice(11, 13);
    r.porHora[h] = (r.porHora[h] || 0) + x.total;
    for (const i of x.items || []) {
      r.costo += num(i.costo) * i.cant;
      const t = (r.top[i.id] ||= { nombre: i.nombre, cant: 0, total: 0 });
      t.cant += i.cant; t.total += i.precio * i.cant;
    }
  }
  r.utilidad = r.ventas - r.domicilios - r.costo;
  r.top = Object.values(r.top).sort((a, b) => b.total - a.total).slice(0, 15);
  const products = await getProducts();
  r.inventarioCosto = products.reduce((s, p) => s + num(p.costo) * Math.max(0, num(p.stock)), 0);
  r.inventarioVenta = products.reduce((s, p) => s + num(p.precio) * Math.max(0, num(p.stock)), 0);
  r.bajoStock = products.filter((p) => num(p.stock) <= num(p.stockMin, 0)).map((p) => ({ id: p.id, nombre: p.nombre, stock: p.stock, stockMin: p.stockMin }));
  return r;
}

/* ---------- router ---------- */
export default async (req) => {
  try {
    const url = new URL(req.url);
    const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
    const [r0, r1, r2] = parts;
    const M = req.method;
    const body = M === "GET" || M === "HEAD" ? {} : await req.json().catch(() => ({}));

    /* ----- públicos ----- */
    if (r0 === "img" && r1 && M === "GET") {
      const res = await imgStore().getWithMetadata(r1, { type: "arrayBuffer" });
      if (!res) return new Response("No encontrada", { status: 404 });
      return new Response(res.data, { headers: { "content-type": res.metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
    }

    if (r0 === "catalog" && M === "GET") {
      const [cfg, products] = await Promise.all([getConfig(), getProducts()]);
      const pub = products.filter((p) => p.visible !== false).map(({ costo, ...p }) => ({ ...p, agotado: num(p.stock) <= 0 }));
      const { nequi, ...cfgPub } = cfg;
      return json({ config: { ...cfgPub, nequi }, products: pub, estado: estadoTienda(cfg), ahora: isoLocal() });
    }

    if (r0 === "quote" && M === "POST") {
      const [cfg, products] = await Promise.all([getConfig(), getProducts()]);
      const items = await armarItems(body.items, products);
      const subtotal = sumar(items);
      const gps = body.gps && Number.isFinite(body.gps.lat) ? body.gps : null;
      return json({ subtotal, domicilio: body.entrega === "recoger" ? { valor: 0, km: null } : tarifaDomicilio(cfg, subtotal, gps) });
    }

    if (r0 === "orders" && !r1 && M === "POST") {
      const [cfg, products] = await Promise.all([getConfig(), getProducts()]);
      const est = estadoTienda(cfg);
      if (!est.abierto) return err(est.motivo === "leySeca" ? "Ley seca vigente: no se reciben pedidos." : "La licorera está cerrada en este momento.", 409);
      if (body.mayorEdad !== true) return err("Debe confirmar que es mayor de edad.");
      const nombre = str(body.nombre, 80), tel = str(body.tel, 20);
      if (!nombre || tel.replace(/\D/g, "").length < 7) return err("Nombre y celular son obligatorios.");
      const items = await armarItems(body.items, products);
      if (!items.length) return err("El carrito está vacío.");
      for (const it of items) {
        const p = products.find((x) => x.id === it.id);
        if (num(p.stock) < it.cant) return err(`No hay suficiente "${p.nombre}". Disponibles: ${Math.max(0, p.stock)}.`, 409);
      }
      const subtotal = sumar(items);
      const entrega = body.entrega === "recoger" ? "recoger" : "domicilio";
      if (entrega === "domicilio" && subtotal < cfg.domicilio.pedidoMinimo) return err(`El pedido mínimo a domicilio es $${cfg.domicilio.pedidoMinimo.toLocaleString("es-CO")}.`);
      const gps = body.gps && Number.isFinite(body.gps.lat) && Number.isFinite(body.gps.lng) ? { lat: body.gps.lat, lng: body.gps.lng, precision: num(body.gps.precision) } : null;
      let dom = { valor: 0, km: null };
      if (entrega === "domicilio") {
        dom = tarifaDomicilio(cfg, subtotal, gps);
        if (dom.fuera) return err(`Su ubicación está a ${dom.km.toFixed(1)} km, fuera de la zona de domicilios (${cfg.domicilio.radioKm} km). Puede elegir recoger en el local.`);
      }
      const id = idFecha();
      const order = {
        id, fecha: isoLocal(), estado: "nuevo", entrega,
        nombre, tel, direccion: str(body.direccion, 200), barrio: str(body.barrio, 80), referencia: str(body.referencia, 200),
        nota: str(body.nota, 300), pago: str(body.pago, 30) || "Efectivo", pagaCon: num(body.pagaCon),
        gps, km: dom.km, items, subtotal, domicilio: dom.valor || 0, domicilioPorConfirmar: !!dom.confirmar,
        total: subtotal + (dom.valor || 0), mayorEdad: true, lang: body.lang === "en" ? "en" : "es",
        historial: [{ estado: "nuevo", fecha: isoLocal() }],
      };
      await setJSON(`orders/${dayKey()}/${id}`, order);
      return json({ id, total: order.total, domicilio: order.domicilio, km: order.km });
    }

    if (r0 === "orders" && r1 && r2 === "public" && M === "GET") {
      const f = fechaDeId(r1);
      const o = f && (await getJSON(`orders/${f}/${r1}`, null));
      if (!o) return err("Pedido no encontrado", 404);
      const track = o.estado === "en camino" ? await getJSON(`track/${o.id}`, null) : null;
      const cfg = await getConfig();
      return json({ id: o.id, estado: o.estado, fecha: o.fecha, total: o.total, entrega: o.entrega, historial: o.historial, gps: o.gps, local: { lat: cfg.domicilio.lat, lng: cfg.domicilio.lng }, track });
    }

    /* ----- autenticación ----- */
    if (r0 === "auth") {
      const auth = await getAuth();
      if (r1 === "status") return json({ configurado: !!auth });
      if (r1 === "setup" && M === "POST") {
        if (auth) return err("Ya hay una clave creada.", 409);
        const pin = str(body.pin, 40);
        if (pin.length < 4) return err("La clave debe tener mínimo 4 caracteres.");
        const salt = crypto.randomBytes(16).toString("hex");
        const nuevo = { salt, hash: hashPin(pin, salt), secret: crypto.randomBytes(32).toString("hex"), repSalt: null, repHash: null };
        await setJSON("auth", nuevo);
        return json({ token: firmar(nuevo, "admin"), rol: "admin" });
      }
      if (r1 === "login" && M === "POST") {
        if (!auth) return err("Primero cree la clave.", 409);
        const pin = str(body.pin, 40);
        await new Promise((r) => setTimeout(r, 400));
        if (hashPin(pin, auth.salt) === auth.hash) return json({ token: firmar(auth, "admin"), rol: "admin" });
        if (auth.repHash && hashPin(pin, auth.repSalt) === auth.repHash) return json({ token: firmar(auth, "repartidor"), rol: "repartidor" });
        return err("Clave incorrecta.", 401);
      }
    }

    /* ----- privados ----- */
    const rol = await rolDe(req);
    if (!rol) return err("No autorizado", 401);
    const esAdmin = rol === "admin";
    const soloAdmin = () => (esAdmin ? null : err("Solo el administrador.", 403));

    if (r0 === "auth" && r1 === "change" && M === "POST") {
      if (soloAdmin()) return soloAdmin();
      const auth = await getAuth();
      if (hashPin(str(body.actual, 40), auth.salt) !== auth.hash) return err("La clave actual no coincide.", 401);
      if (body.nueva) {
        if (str(body.nueva).length < 4) return err("Mínimo 4 caracteres.");
        auth.salt = crypto.randomBytes(16).toString("hex");
        auth.hash = hashPin(str(body.nueva, 40), auth.salt);
      }
      if (body.repartidor !== undefined) {
        if (body.repartidor === "") { auth.repSalt = null; auth.repHash = null; }
        else { auth.repSalt = crypto.randomBytes(16).toString("hex"); auth.repHash = hashPin(str(body.repartidor, 40), auth.repSalt); }
      }
      if (body.cerrarSesiones) auth.secret = crypto.randomBytes(32).toString("hex");
      await setJSON("auth", auth);
      return json({ ok: true, token: firmar(auth, "admin") });
    }

    if (r0 === "me") return json({ rol });

    // Configuración
    if (r0 === "config") {
      if (M === "GET") return json(await getConfig());
      if (M === "PUT") {
        if (soloAdmin()) return soloAdmin();
        const actual = await getConfig();
        const nuevo = { ...actual, ...body, domicilio: { ...actual.domicilio, ...(body.domicilio || {}) }, puntos: { ...actual.puntos, ...(body.puntos || {}) } };
        await setJSON("config", nuevo);
        return json(nuevo);
      }
    }

    // Imágenes
    if (r0 === "upload" && M === "POST") {
      if (soloAdmin()) return soloAdmin();
      const m = String(body.dataUrl || "").match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
      if (!m) return err("Imagen no válida.");
      const buf = Buffer.from(m[2], "base64");
      if (buf.length > 4 * 1024 * 1024) return err("La imagen pesa más de 4 MB.");
      const key = "I" + Date.now().toString(36) + rid(4);
      await imgStore().set(key, buf, { metadata: { type: m[1] } });
      return json({ key, url: `/api/img/${key}` });
    }

    // Productos
    if (r0 === "products") {
      if (M === "GET") return json(await getProducts());
      if (soloAdmin()) return soloAdmin();
      const products = await getProducts();
      if (M === "POST") {
        const d = body;
        if (!str(d.nombre)) return err("El nombre es obligatorio.");
        const codigo = str(d.codigo, 60);
        if (codigo && products.some((p) => p.codigo === codigo && p.id !== d.id)) return err("Ese código de barras ya está en otro producto.");
        let p = products.find((x) => x.id === d.id);
        const datos = {
          nombre: str(d.nombre, 100), categoria: str(d.categoria, 60) || "Otros", presentacion: str(d.presentacion, 120),
          precio: num(d.precio), costo: num(d.costo), stockMin: num(d.stockMin), codigo, img: str(d.img, 600),
          visible: d.visible !== false, destacado: !!d.destacado, precioAntes: num(d.precioAntes), retornable: !!d.retornable,
          descripcion: str(d.descripcion, 400),
        };
        if (p) Object.assign(p, datos);
        else { p = { id: "P" + rid(6), stock: 0, ...datos }; products.push(p); }
        await setJSON("products", products);
        if (!d.id && num(d.stockInicial) > 0) {
          const act = await moverStock([{ id: p.id, cant: num(d.stockInicial) }], 1, "Stock inicial", "");
          p = act.find((x) => x.id === p.id) || p;
        }
        return json(p);
      }
      if (M === "DELETE" && r1) {
        await setJSON("products", products.filter((p) => p.id !== r1));
        return json({ ok: true });
      }
    }

    // Pedidos
    if (r0 === "orders" && M === "GET" && !r1) {
      const dias = Math.min(31, Math.max(1, num(url.searchParams.get("dias"), 3)));
      const hasta = dayKey();
      const desde = dayKey(new Date(Date.now() - (dias - 1) * 86400000));
      const list = await listByDays("orders", desde, hasta);
      list.sort((a, b) => (b.fecha > a.fecha ? 1 : -1));
      return json(rol === "repartidor" ? list.filter((o) => ["confirmado", "en camino"].includes(o.estado) && o.entrega === "domicilio") : list);
    }
    if (r0 === "orders" && r1 && M === "PATCH") {
      const f = fechaDeId(r1);
      const key = `orders/${f}/${r1}`;
      const o = await getJSON(key, null);
      if (!o) return err("Pedido no encontrado", 404);
      const estados = ["nuevo", "confirmado", "en camino", "entregado", "cancelado"];
      if (body.estado && estados.includes(body.estado) && body.estado !== o.estado) {
        if (rol === "repartidor" && !["en camino", "entregado"].includes(body.estado)) return err("No permitido.", 403);
        const cfg = await getConfig();
        const descuenta = ["confirmado", "en camino", "entregado"].includes(body.estado);
        if (descuenta && !o.stockAplicado) { await moverStock(o.items, -1, "Pedido a domicilio", o.id); o.stockAplicado = true; }
        if (body.estado === "cancelado" && o.stockAplicado) { await moverStock(o.items, 1, "Pedido cancelado", o.id); o.stockAplicado = false; }
        if (body.estado === "entregado" && !o.clienteSumado) { await sumarCliente(cfg, o, o.total); o.clienteSumado = true; }
        o.estado = body.estado;
        o.historial = [...(o.historial || []), { estado: body.estado, fecha: isoLocal(), por: rol }];
      }
      if (body.cedulaVerificada !== undefined) o.cedulaVerificada = !!body.cedulaVerificada;
      if (body.notaInterna !== undefined) o.notaInterna = str(body.notaInterna, 300);
      if (body.domicilio !== undefined && esAdmin) { o.domicilio = num(body.domicilio); o.total = o.subtotal + o.domicilio; o.domicilioPorConfirmar = false; }
      if (body.repartidor !== undefined) o.repartidor = str(body.repartidor, 60);
      await setJSON(key, o);
      return json(o);
    }

    // Rastreo del domiciliario
    if (r0 === "track" && r1 && M === "POST") {
      if (!Number.isFinite(body.lat) || !Number.isFinite(body.lng)) return err("GPS no válido.");
      await setJSON(`track/${r1}`, { lat: body.lat, lng: body.lng, precision: num(body.precision), fecha: isoLocal(), ts: Date.now() });
      return json({ ok: true });
    }

    // Ventas de caja
    if (r0 === "sales") {
      if (M === "POST") {
        if (soloAdmin()) return soloAdmin();
        const [cfg, products] = await Promise.all([getConfig(), getProducts()]);
        const items = await armarItems(body.items, products);
        if (!items.length) return err("Venta vacía.");
        const subtotal = sumar(items);
        const descuento = Math.min(subtotal, Math.max(0, num(body.descuento)));
        const id = idFecha("V");
        const venta = {
          id, fecha: isoLocal(), items, subtotal, descuento, total: subtotal - descuento,
          pago: str(body.pago, 30) || "Efectivo", recibido: num(body.recibido), cliente: { nombre: str(body.cliente?.nombre, 80), tel: str(body.cliente?.tel, 20) },
        };
        venta.cambio = venta.pago === "Efectivo" ? Math.max(0, venta.recibido - venta.total) : 0;
        await setJSON(`sales/${dayKey()}/${id}`, venta);
        await moverStock(items, -1, "Venta en caja", id);
        if (venta.cliente.tel) await sumarCliente(cfg, venta.cliente, venta.total);
        return json(venta);
      }
      if (M === "GET") {
        const desde = str(url.searchParams.get("desde")) || dayKey();
        const hasta = str(url.searchParams.get("hasta")) || desde;
        const list = await listByDays("sales", desde, hasta);
        list.sort((a, b) => (b.fecha > a.fecha ? 1 : -1));
        return json(list);
      }
      if (M === "DELETE" && r1) {
        if (soloAdmin()) return soloAdmin();
        const key = `sales/${fechaDeId(r1)}/${r1}`;
        const v = await getJSON(key, null);
        if (!v) return err("Venta no encontrada", 404);
        await moverStock(v.items, 1, "Venta anulada", v.id);
        await db().delete(key);
        return json({ ok: true });
      }
    }

    // Inventario
    if (r0 === "inventory" && r1 === "adjust" && M === "POST") {
      if (soloAdmin()) return soloAdmin();
      const list = Array.isArray(body.items) ? body.items : [{ id: body.id, cant: body.delta }];
      const modo = body.modo === "conteo" ? "conteo" : "ajuste";
      let items = list;
      if (modo === "conteo") {
        const products = await getProducts();
        items = list.map((x) => { const p = products.find((q) => q.id === x.id); return { id: x.id, cant: p ? num(x.cant) - num(p.stock) : 0 }; }).filter((x) => x.cant);
      }
      const products = await moverStock(items, 1, str(body.motivo, 80) || (modo === "conteo" ? "Conteo físico" : "Ajuste"), str(body.ref, 60));
      return json(products);
    }
    if (r0 === "moves" && M === "GET") {
      const desde = str(url.searchParams.get("desde")) || dayKey(new Date(Date.now() - 6 * 86400000));
      const hasta = str(url.searchParams.get("hasta")) || dayKey();
      const list = await listByDays("moves", desde, hasta);
      list.sort((a, b) => (b.fecha > a.fecha ? 1 : -1));
      return json(list.slice(0, 500));
    }

    // Envases retornables y préstamos
    if (r0 === "envases") {
      if (M === "GET") return json(await getJSON("envases", []));
      if (M === "PUT") { if (soloAdmin()) return soloAdmin(); await setJSON("envases", Array.isArray(body) ? body.slice(0, 2000) : []); return json({ ok: true }); }
    }

    // Clientes
    if (r0 === "clients") {
      const clientes = await getJSON("clientes", {});
      if (M === "GET") return json(Object.values(clientes).sort((a, b) => b.total - a.total));
      if (M === "POST" && r1 && r2 === "redeem") {
        if (soloAdmin()) return soloAdmin();
        const c = clientes[r1];
        if (!c) return err("Cliente no encontrado", 404);
        const pts = Math.min(c.puntos, Math.max(0, Math.floor(num(body.puntos))));
        c.puntos -= pts;
        c.redenciones = [...(c.redenciones || []), { fecha: isoLocal(), puntos: pts }];
        await setJSON("clientes", clientes);
        return json(c);
      }
    }

    // Informes
    if (r0 === "report" && M === "GET") {
      if (soloAdmin()) return soloAdmin();
      const desde = str(url.searchParams.get("desde")) || dayKey();
      const hasta = str(url.searchParams.get("hasta")) || desde;
      return json(await informe(desde, hasta));
    }

    // Copia de seguridad
    if (r0 === "backup" && M === "GET") {
      if (soloAdmin()) return soloAdmin();
      const desde = dayKey(new Date(Date.now() - 89 * 86400000)), hasta = dayKey();
      return json({
        app: "licorera-al-dia", generado: isoLocal(),
        config: await getConfig(), products: await getProducts(), clientes: await getJSON("clientes", {}), envases: await getJSON("envases", []),
        orders: await listByDays("orders", desde, hasta), sales: await listByDays("sales", desde, hasta),
      });
    }
    if (r0 === "restore" && M === "POST") {
      if (soloAdmin()) return soloAdmin();
      if (body.app !== "licorera-al-dia") return err("Archivo de respaldo no válido.");
      if (body.config) await setJSON("config", body.config);
      if (Array.isArray(body.products)) await setJSON("products", body.products);
      if (body.clientes) await setJSON("clientes", body.clientes);
      if (Array.isArray(body.envases)) await setJSON("envases", body.envases);
      for (const o of body.orders || []) if (o.id) await setJSON(`orders/${fechaDeId(o.id)}/${o.id}`, o);
      for (const v of body.sales || []) if (v.id) await setJSON(`sales/${fechaDeId(v.id)}/${v.id}`, v);
      return json({ ok: true });
    }

    return err("Ruta no encontrada", 404);
  } catch (e) {
    console.error(e);
    return err("Error del servidor: " + (e?.message || e), 500);
  }
};
