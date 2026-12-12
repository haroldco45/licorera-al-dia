// Panel de administración — Licorera al Día (Vibras Positivas HM)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = LD.esc, M = LD.money;
  const FALLBACK = "https://images.unsplash.com/photo-1665610969769-b334e8bed838?fm=jpg&q=70&w=600&auto=format&fit=crop";

  const A = { rol: null, cfg: null, products: [], orders: [], tab: null, seen: new Set(JSON.parse(localStorage.getItem("ld_seen") || "[]")), pos: { items: {}, descuento: 0 }, timers: {} };

  /* ---------- idioma del panel ---------- */
  const W = {
    es: { pedidos: "Pedidos", caja: "Caja", productos: "Productos", inventario: "Inventario", envases: "Envases", clientes: "Clientes", informes: "Informes", domicilios: "Domicilios", ajustes: "Ajustes", salir: "Salir", tienda: "Tienda", guardar: "Guardar", cancelar: "Cancelar", escanear: "Escanear código", nuevo: "Nuevo producto", buscar: "Buscar...", cobrar: "Cobrar", total: "Total", hoy: "Hoy", semana: "7 días", mes: "Este mes", abierto: "Abierto", cerrado: "Cerrado", leySeca: "Ley seca" },
    en: { pedidos: "Orders", caja: "Register", productos: "Products", inventario: "Inventory", envases: "Bottles", clientes: "Customers", informes: "Reports", domicilios: "Deliveries", ajustes: "Settings", salir: "Log out", tienda: "Store", guardar: "Save", cancelar: "Cancel", escanear: "Scan barcode", nuevo: "New product", buscar: "Search...", cobrar: "Charge", total: "Total", hoy: "Today", semana: "7 days", mes: "This month", abierto: "Open", cerrado: "Closed", leySeca: "Dry law" },
  };
  const w = (k) => (W[getLang()] || W.es)[k] || W.es[k] || k;

  /* ---------- ingreso ---------- */
  async function init() {
    const tok = localStorage.getItem("ld_token");
    if (tok) {
      try { const me = await LD.api("me"); A.rol = me.rol; return start(); } catch { localStorage.removeItem("ld_token"); }
    }
    showLogin();
  }

  async function showLogin() {
    $("#login").classList.remove("hidden");
    if (location.hostname.endsWith("github.io")) {
      $("#loginTxt").innerHTML = "El administrador guarda los datos en Netlify, por eso solo funciona en la dirección de Netlify de la app (…netlify.app/admin.html), no en GitHub Pages.";
      $("#loginBtn").disabled = true;
      return;
    }
    $("#app").classList.add("hidden");
    let setup = false;
    try { setup = !(await LD.api("auth/status", { token: "" })).configurado; } catch {}
    if (setup) {
      $("#loginTxt").textContent = "Primera vez: cree la clave del administrador (mínimo 4 caracteres). Guárdela bien.";
      $("#pin2").classList.remove("hidden");
      $("#loginBtn").textContent = "Crear clave y entrar";
    }
    const go = async () => {
      const pin = $("#pin").value.trim();
      if (setup && pin !== $("#pin2").value.trim()) return LD.toast("Las claves no coinciden.", "bad");
      try {
        const r = await LD.api(setup ? "auth/setup" : "auth/login", { method: "POST", body: { pin }, token: "" });
        localStorage.setItem("ld_token", r.token);
        A.rol = r.rol;
        $("#login").classList.add("hidden");
        start();
      } catch (e) { LD.toast(e.message, "bad"); }
    };
    $("#loginBtn").onclick = go;
    $("#pin").onkeydown = $("#pin2").onkeydown = (e) => e.key === "Enter" && go();
  }

  async function start() {
    $("#app").classList.remove("hidden");
    $("#logout").onclick = () => { localStorage.removeItem("ld_token"); stopTracking(); location.reload(); };
    $("#aLang").onclick = () => { setLang(getLang() === "en" ? "es" : "en"); header(); render(); };
    await refreshBase();
    header();
    go(A.rol === "repartidor" ? "domicilios" : localStorage.getItem("ld_tab") || "pedidos");
    pollOrders();
    A.timers.poll = setInterval(pollOrders, 20000);
    LD.registerSW();
  }

  async function refreshBase() {
    const [cfg, products] = await Promise.all([LD.api("config"), LD.api("products")]);
    A.cfg = cfg; A.products = products;
  }

  function header() {
    $("#aLang").textContent = getLang() === "en" ? "Español" : "English";
    $("#logout").textContent = w("salir");
    const [a, ...b] = (A.cfg?.nombre || "Licorera al Día").toUpperCase().split(" ");
    $("#aBrand").innerHTML = `${E(a)} <span>${E(b.join(" "))}</span>`;
    const e = LD.estado(A.cfg);
    $("#aStatus").className = "pill " + (e.abierto ? "on" : "off");
    $("#aStatus b").textContent = e.abierto ? w("abierto") : e.motivo === "leySeca" ? w("leySeca") : w("cerrado");
    const tabs = A.rol === "repartidor" ? ["domicilios"] : ["pedidos", "caja", "productos", "inventario", "envases", "clientes", "informes", "domicilios", "ajustes"];
    $("#tabs").innerHTML = tabs.map((t) => `<button data-t="${t}" class="${A.tab === t ? "on" : ""}">${w(t)}${t === "pedidos" ? '<span class="badge hidden" id="newBadge"></span>' : ""}</button>`).join("");
    $$("#tabs button").forEach((b) => (b.onclick = () => go(b.dataset.t)));
    badge();
  }

  function go(tab) {
    A.tab = tab;
    localStorage.setItem("ld_tab", tab);
    $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === tab));
    render();
    window.scrollTo({ top: 0 });
  }
  function render() {
    const fn = VIEWS[A.tab] || VIEWS.pedidos;
    fn($("#view"));
    $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === A.tab));
  }

  /* ---------- pedidos (con aviso sonoro) ---------- */
  async function pollOrders() {
    try {
      const list = await LD.api("orders?dias=3");
      const nuevos = list.filter((o) => o.estado === "nuevo" && !A.seen.has(o.id));
      A.orders = list;
      if (nuevos.length) {
        LD.beep(880, 160); setTimeout(() => LD.beep(1320, 220), 200);
        navigator.vibrate?.([120, 80, 120]);
        if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification("Nuevo pedido", { body: nuevos.map((o) => `${o.id} · ${o.nombre} · ${M(o.total)}`).join("\n") });
      }
      badge();
      if (["pedidos", "domicilios"].includes(A.tab) && !document.querySelector(".edit")) render();
    } catch (e) { if (e.status === 401) { localStorage.removeItem("ld_token"); location.reload(); } }
  }
  function badge() {
    const n = A.orders.filter((o) => o.estado === "nuevo").length;
    const b = $("#newBadge");
    if (b) { b.textContent = n; b.classList.toggle("hidden", !n); }
    document.title = (n ? `(${n}) ` : "") + "Administrador — " + (A.cfg?.nombre || "Licorera al Día");
  }

  const ESTADOS = ["nuevo", "confirmado", "en camino", "entregado", "cancelado"];
  const estadoTxt = { nuevo: "Nuevo", confirmado: "Confirmado", "en camino": "En camino", entregado: "Entregado", cancelado: "Cancelado" };

  function waCliente(o, tipo) {
    const n = A.cfg.nombre;
    const txt = {
      confirmado: `Hola ${o.nombre}, ${n} confirma su pedido ${o.id} por ${M(o.total)}. ${o.entrega === "domicilio" ? "Pronto sale el domicilio." : "Puede pasar a recogerlo."} Siga su pedido aquí: ${location.origin}/?pedido=${o.id}`,
      "en camino": `Hola ${o.nombre}, su pedido ${o.id} de ${n} va en camino. Véalo en el mapa: ${location.origin}/?pedido=${o.id}. Tenga a mano su cédula, por favor.`,
      entregado: `Gracias por su compra en ${n}, ${o.nombre}. Lo esperamos pronto.`,
      cancelado: `Hola ${o.nombre}, lamentamos informarle que su pedido ${o.id} de ${n} fue cancelado. Escríbanos si desea ayuda.`,
    }[tipo] || `Hola ${o.nombre}, le escribimos de ${n} por su pedido ${o.id}.`;
    return LD.wa(LD.telCO(o.tel), txt);
  }

  function orderCard(o) {
    const loc = o.gps ? `<div class="row small" style="margin-top:6px">
        <span class="muted">GPS: ${o.km != null ? o.km.toFixed(1) + " km" : ""} · precisión ${o.gps.precision ?? "?"} m</span>
        <a class="btn sm dark" target="_blank" href="${LD.gmaps(o.gps.lat, o.gps.lng)}">Mapa</a>
        <a class="btn sm dark" target="_blank" href="${LD.gdir(o.gps.lat, o.gps.lng)}">Google Maps</a>
        <a class="btn sm dark" target="_blank" href="${LD.waze(o.gps.lat, o.gps.lng)}">Waze</a></div>` : "";
    const next = { nuevo: ["confirmado", "cancelado"], confirmado: o.entrega === "domicilio" ? ["en camino", "entregado", "cancelado"] : ["entregado", "cancelado"], "en camino": ["entregado", "cancelado"], entregado: [], cancelado: [] }[o.estado] || [];
    return `<div class="panel order ${o.estado.replace(" ", "-")}" data-id="${o.id}">
      <div class="row"><b style="font-size:1.15rem">${o.id}</b><span class="pill ${o.estado === "cancelado" ? "off" : "on"}"><i class="dot"></i>${estadoTxt[o.estado]}</span>
        <span class="muted small">${LD.fechaBonita(o.fecha)}</span><b class="right" style="font-size:1.2rem;color:var(--gold2)">${M(o.total)}</b></div>
      <div style="margin-top:6px"><b>${E(o.nombre)}</b> · <a href="tel:${E(o.tel)}">${E(o.tel)}</a> · <a target="_blank" href="${waCliente(o, "")}">WhatsApp</a></div>
      <div class="small">${o.entrega === "recoger" ? "<b>Recoge en el local</b>" : `<b>Domicilio:</b> ${E(o.direccion)} ${o.barrio ? "· " + E(o.barrio) : ""} ${o.referencia ? "· " + E(o.referencia) : ""}`}</div>
      ${loc}
      <ul class="items">${o.items.map((i) => `<li><span>${i.cant} x ${E(i.nombre)} <span class="muted">${E(i.presentacion || "")}</span></span><b>${M(i.precio * i.cant)}</b></li>`).join("")}
        ${o.entrega === "domicilio" ? `<li><span>Domicilio ${o.domicilioPorConfirmar ? '<b class="low">(por confirmar)</b>' : ""}</span><b>${M(o.domicilio)}</b></li>` : ""}</ul>
      <div class="small">Pago: <b>${E(o.pago)}</b>${o.pagaCon ? ` · paga con ${M(o.pagaCon)} · cambio ${M(o.pagaCon - o.total)}` : ""}${o.nota ? ` · Nota: <i>${E(o.nota)}</i>` : ""}</div>
      <div class="row" style="margin-top:10px">
        <label class="check" style="margin:0"><input type="checkbox" data-cedula ${o.cedulaVerificada ? "checked" : ""}> Cédula verificada (mayor de edad)</label>
      </div>
      <div class="row" style="margin-top:10px">
        ${next.map((s) => `<button class="btn sm ${s === "cancelado" ? "red" : s === "entregado" ? "green" : ""}" data-estado="${s}">${estadoTxt[s]}</button>`).join("")}
        ${o.domicilioPorConfirmar && o.estado !== "cancelado" ? `<button class="btn sm dark" data-dom>Ajustar domicilio</button>` : ""}
        <button class="btn sm ghost" data-print>Imprimir</button>
      </div></div>`;
  }

  async function cambiarEstado(id, estado, extra = {}) {
    try {
      const o = await LD.api(`orders/${id}`, { method: "PATCH", body: { estado, ...extra } });
      A.orders = A.orders.map((x) => (x.id === id ? o : x));
      if (["confirmado", "en camino", "entregado", "cancelado"].includes(estado)) {
        if (confirm(`Pedido ${estadoTxt[estado].toLowerCase()}. ¿Avisar al cliente por WhatsApp?`)) window.open(waCliente(o, estado), "_blank");
      }
      A.products = await LD.api("products");
      render(); badge();
      return o;
    } catch (e) { LD.toast(e.message, "bad"); }
  }

  function bindOrders(root) {
    $$("[data-id]", root).forEach((card) => {
      const id = card.dataset.id;
      const o = A.orders.find((x) => x.id === id);
      A.seen.add(id);
      $$("[data-estado]", card).forEach((b) => (b.onclick = () => {
        if (b.dataset.estado === "cancelado" && !confirm("¿Cancelar este pedido? Si ya se había descontado, el inventario vuelve.")) return;
        if (b.dataset.estado === "entregado" && !o.cedulaVerificada && !confirm("No ha marcado la cédula como verificada. ¿Entregar de todos modos?")) return;
        cambiarEstado(id, b.dataset.estado);
      }));
      const ced = $("[data-cedula]", card);
      if (ced) ced.onchange = async () => { const r = await LD.api(`orders/${id}`, { method: "PATCH", body: { cedulaVerificada: ced.checked } }); A.orders = A.orders.map((x) => (x.id === id ? r : x)); };
      const dom = $("[data-dom]", card);
      if (dom) dom.onclick = async () => {
        const v = prompt("Valor del domicilio:", o.domicilio);
        if (v === null) return;
        const r = await LD.api(`orders/${id}`, { method: "PATCH", body: { domicilio: Number(v) || 0 } });
        A.orders = A.orders.map((x) => (x.id === id ? r : x)); render();
      };
      $("[data-print]", card).onclick = () => imprimir(ticketPedido(o));
    });
    localStorage.setItem("ld_seen", JSON.stringify([...A.seen].slice(-300)));
  }

  /* ---------- impresión de tirilla ---------- */
  function imprimir(html) {
    $("#printArea").innerHTML = html;
    window.print();
  }
  const head = () => `<div style="text-align:center"><b style="font-size:15px">${E(A.cfg.nombre)}</b><br>${E(A.cfg.direccion)}<br>${E(A.cfg.ciudad)}<br>WhatsApp ${E(A.cfg.whatsapp)}</div><hr>`;
  const foot = () => `<hr><div style="text-align:center">El exceso de alcohol es perjudicial para la salud.<br>Prohíbese el expendio de bebidas embriagantes a menores de edad.<br>Gracias por su compra</div>`;
  const itemsTxt = (items) => items.map((i) => `<div>${i.cant} x ${E(i.nombre)}<span style="float:right">${M(i.precio * i.cant)}</span></div>`).join("");
  function ticketPedido(o) {
    return head() + `Pedido: <b>${o.id}</b><br>${LD.fechaBonita(o.fecha)}<br>Cliente: ${E(o.nombre)} ${E(o.tel)}<br>${o.entrega === "domicilio" ? "Dir: " + E(o.direccion + " " + (o.barrio || "")) : "Recoge en el local"}<hr>` +
      itemsTxt(o.items) + (o.domicilio ? `<div>Domicilio<span style="float:right">${M(o.domicilio)}</span></div>` : "") +
      `<hr><b>TOTAL<span style="float:right">${M(o.total)}</span></b><br>Pago: ${E(o.pago)}${o.pagaCon ? ` · Paga con ${M(o.pagaCon)}` : ""}` + foot();
  }
  function ticketVenta(v) {
    return head() + `Venta: <b>${v.id}</b><br>${LD.fechaBonita(v.fecha)}<hr>` + itemsTxt(v.items) +
      (v.descuento ? `<div>Descuento<span style="float:right">-${M(v.descuento)}</span></div>` : "") +
      `<hr><b>TOTAL<span style="float:right">${M(v.total)}</span></b><br>Pago: ${E(v.pago)}${v.pago === "Efectivo" && v.recibido ? `<br>Recibido ${M(v.recibido)} · Cambio ${M(v.cambio)}` : ""}` + foot();
  }

  /* ---------- formularios auxiliares ---------- */
  function modal(html, onMount) {
    const m = document.createElement("div");
    m.className = "edit";
    m.innerHTML = `<div class="box">${html}</div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => { if (e.target === m) m.remove(); });
    onMount?.(m);
    return m;
  }
  const pImg = (p) => LD.imgUrl(p.img, FALLBACK);
  const byCode = (code) => A.products.find((p) => p.codigo && p.codigo === String(code).trim());

  /* ======================= VISTAS ======================= */
  const VIEWS = {};

  VIEWS.pedidos = (root) => {
    const f = A.filtroPed || "activos";
    const list = A.orders.filter((o) => (f === "activos" ? ["nuevo", "confirmado", "en camino"].includes(o.estado) : f === "todos" ? true : o.estado === f));
    const hoy = A.orders.filter((o) => o.fecha.startsWith(LD.hoy()) && o.estado === "entregado");
    root.innerHTML = `<div class="view-head"><h2>${w("pedidos")}</h2>
        <span class="muted small">Se actualiza solo cada 20 s · hora de Colombia</span>
        <button class="btn sm dark right" id="notif">Activar avisos</button></div>
      <div class="kpis">
        <div class="kpi"><b>${A.orders.filter((o) => o.estado === "nuevo").length}</b><span>Nuevos</span></div>
        <div class="kpi"><b>${A.orders.filter((o) => ["confirmado", "en camino"].includes(o.estado)).length}</b><span>En proceso</span></div>
        <div class="kpi"><b>${hoy.length}</b><span>Entregados hoy</span></div>
        <div class="kpi"><b>${M(hoy.reduce((s, o) => s + o.total, 0))}</b><span>Vendido a domicilio hoy</span></div>
      </div>
      <div class="chips">${["activos", ...ESTADOS, "todos"].map((s) => `<button class="chip ${f === s ? "on" : ""}" data-f="${s}">${s === "activos" ? "Activos" : s === "todos" ? "Todos (3 días)" : estadoTxt[s]}</button>`).join("")}</div>
      <div id="olist">${list.length ? list.map(orderCard).join("") : '<p class="muted">No hay pedidos en esta vista.</p>'}</div>`;
    $$("[data-f]", root).forEach((b) => (b.onclick = () => { A.filtroPed = b.dataset.f; render(); }));
    $("#notif").onclick = () => "Notification" in window && Notification.requestPermission().then((p) => LD.toast(p === "granted" ? "Avisos activados" : "Avisos no permitidos"));
    bindOrders(root);
  };

  /* ---------- CAJA / punto de venta ---------- */
  VIEWS.caja = (root) => {
    const P = A.pos;
    root.innerHTML = `<div class="view-head"><h2>${w("caja")}</h2>
        <button class="btn" id="scanPos">${w("escanear")}</button>
        <span class="muted small">También sirve un lector USB o Bluetooth: escanee en el buscador.</span></div>
      <div class="pos">
        <div class="panel">
          <input id="posQ" placeholder="Buscar producto o escanear código..." autocomplete="off" />
          <div class="quick" id="quick" style="margin-top:10px"></div>
        </div>
        <div class="panel">
          <h3>Venta actual</h3>
          <div id="posLines"></div>
          <div class="grid2">
            <div><label>Descuento</label><input id="posDesc" type="number" inputmode="numeric" value="${P.descuento || ""}"></div>
            <div><label>Forma de pago</label><select id="posPago">${A.cfg.pagos.map((p) => `<option ${P.pago === p ? "selected" : ""}>${E(p)}</option>`).join("")}</select></div>
          </div>
          <div id="recWrap"><label>Recibido en efectivo</label><input id="posRec" type="number" inputmode="numeric"></div>
          <div class="grid2">
            <div><label>Celular del cliente (puntos)</label><input id="posTel" type="tel" inputmode="tel"></div>
            <div><label>Nombre</label><input id="posNom"></div>
          </div>
          <div class="row" style="margin-top:14px"><div><span class="muted small">${w("total")}</span><div class="big-total" id="posTot">$0</div><div class="small" id="posCambio"></div></div>
            <div class="right row"><button class="btn ghost" id="posClear">Limpiar</button><button class="btn green" id="posPay">${w("cobrar")}</button></div></div>
        </div>
      </div>
      <div class="panel"><div class="row"><h3 style="margin:0">Ventas de hoy</h3><b class="right" id="ventasHoyTot"></b></div><div id="ventasHoy" class="tscroll"></div></div>`;

    const quick = (q = "") => {
      const n = q.toLowerCase();
      const list = A.products.filter((p) => !n || (p.nombre + " " + p.presentacion + " " + (p.codigo || "")).toLowerCase().includes(n)).slice(0, 60);
      $("#quick").innerHTML = list.map((p) => `<button data-add="${p.id}"><img src="${E(pImg(p))}" onerror="this.src='${FALLBACK}'"><span>${E(p.nombre)}</span><small>${M(p.precio)} · ${p.stock} und</small></button>`).join("") || '<p class="muted">Sin resultados</p>';
      $$("[data-add]", root).forEach((b) => (b.onclick = () => addPos(b.dataset.add)));
    };
    const addPos = (id, n = 1) => {
      const p = A.products.find((x) => x.id === id);
      if (!p) return;
      P.items[id] = (P.items[id] || 0) + n;
      if (P.items[id] <= 0) delete P.items[id];
      if (P.items[id] > p.stock) LD.toast(`Ojo: solo hay ${p.stock} de ${p.nombre} en inventario`, "bad");
      lines();
      return p;
    };
    const total = () => {
      const sub = Object.entries(P.items).reduce((s, [id, c]) => s + (A.products.find((p) => p.id === id)?.precio || 0) * c, 0);
      return { sub, tot: Math.max(0, sub - (Number($("#posDesc").value) || 0)) };
    };
    const lines = () => {
      const ents = Object.entries(P.items);
      $("#posLines").innerHTML = ents.length ? `<ul class="items">${ents.map(([id, c]) => { const p = A.products.find((x) => x.id === id); return `<li><span><button class="btn sm dark" data-m="${id}">−</button> <b>${c}</b> <button class="btn sm dark" data-p="${id}">+</button> ${E(p?.nombre)}</span><b>${M((p?.precio || 0) * c)}</b></li>`; }).join("")}</ul>` : '<p class="muted">Escanee o toque productos para agregarlos.</p>';
      $$("[data-m]", root).forEach((b) => (b.onclick = () => addPos(b.dataset.m, -1)));
      $$("[data-p]", root).forEach((b) => (b.onclick = () => addPos(b.dataset.p, 1)));
      const { tot } = total();
      $("#posTot").textContent = M(tot);
      const rec = Number($("#posRec").value) || 0;
      $("#posCambio").textContent = $("#posPago").value === "Efectivo" && rec ? `Cambio: ${M(rec - tot)}` : "";
      $("#recWrap").classList.toggle("hidden", $("#posPago").value !== "Efectivo");
    };
    const onCode = (code) => {
      const p = byCode(code);
      if (!p) { LD.beep(300, 250); return `Código ${code} no está registrado. Créelo en Productos.`; }
      addPos(p.id);
      return `Agregado: ${p.nombre} (${P.items[p.id]})`;
    };
    $("#scanPos").onclick = () => Scanner.open({ title: "Caja: escanee los productos", continuous: true, onCode });
    $("#posQ").oninput = (e) => quick(e.target.value.trim());
    $("#posQ").onkeydown = (e) => {
      if (e.key !== "Enter") return;
      const v = e.target.value.trim();
      const p = byCode(v);
      if (p) { addPos(p.id); LD.beep(1200, 80); e.target.value = ""; quick(); }
    };
    ["posDesc", "posRec"].forEach((id) => ($("#" + id).oninput = () => { P.descuento = Number($("#posDesc").value) || 0; lines(); }));
    $("#posPago").onchange = () => { P.pago = $("#posPago").value; lines(); };
    $("#posClear").onclick = () => { P.items = {}; P.descuento = 0; render(); };
    $("#posPay").onclick = async () => {
      const items = Object.entries(P.items).map(([id, cant]) => ({ id, cant }));
      if (!items.length) return LD.toast("La venta está vacía.", "bad");
      const { tot } = total();
      const pago = $("#posPago").value, rec = Number($("#posRec").value) || 0;
      if (pago === "Efectivo" && rec && rec < tot) return LD.toast("El efectivo recibido no alcanza.", "bad");
      try {
        const v = await LD.api("sales", { method: "POST", body: { items, descuento: Number($("#posDesc").value) || 0, pago, recibido: rec, cliente: { tel: $("#posTel").value, nombre: $("#posNom").value } } });
        LD.toast(`Venta ${v.id} por ${M(v.total)}${v.cambio ? ` · cambio ${M(v.cambio)}` : ""}`, "ok");
        LD.beep(1500, 120);
        A.pos = { items: {}, descuento: 0, pago };
        A.products = await LD.api("products");
        if (confirm("Venta registrada. ¿Imprimir tirilla?")) imprimir(ticketVenta(v));
        render();
      } catch (e) { LD.toast(e.message, "bad"); }
    };
    quick(); lines(); ventasHoy();
  };

  async function ventasHoy() {
    try {
      const list = await LD.api(`sales?desde=${LD.hoy()}`);
      $("#ventasHoyTot").textContent = `${list.length} ventas · ${M(list.reduce((s, v) => s + v.total, 0))}`;
      $("#ventasHoy").innerHTML = list.length ? `<table class="t"><tr><th>Hora</th><th>Venta</th><th>Productos</th><th>Pago</th><th class="n">Total</th><th></th></tr>${list.map((v) => `<tr><td>${v.fecha.slice(11)}</td><td>${v.id}</td><td>${v.items.map((i) => `${i.cant} ${E(i.nombre)}`).join(", ")}</td><td>${E(v.pago)}</td><td class="n"><b>${M(v.total)}</b></td><td><button class="btn sm ghost" data-pr="${v.id}">Tirilla</button> <button class="btn sm red" data-an="${v.id}">Anular</button></td></tr>`).join("")}</table>` : '<p class="muted">Aún no hay ventas hoy.</p>';
      $$("[data-pr]").forEach((b) => (b.onclick = () => imprimir(ticketVenta(list.find((v) => v.id === b.dataset.pr)))));
      $$("[data-an]").forEach((b) => (b.onclick = async () => {
        if (!confirm("¿Anular esta venta? El inventario se devuelve.")) return;
        await LD.api(`sales/${b.dataset.an}`, { method: "DELETE" });
        A.products = await LD.api("products");
        render();
      }));
    } catch (e) { LD.toast(e.message, "bad"); }
  }

  /* ---------- PRODUCTOS ---------- */
  VIEWS.productos = (root) => {
    root.innerHTML = `<div class="view-head"><h2>${w("productos")}</h2>
        <button class="btn" id="newP">${w("nuevo")}</button>
        <button class="btn dark" id="scanFind">${w("escanear")}</button>
        <button class="btn ghost" id="csvP">Exportar Excel (CSV)</button></div>
      <div class="panel"><input id="pq" placeholder="${w("buscar")}" />
      <div class="tscroll"><table class="t" id="ptable"></table></div></div>`;
    const table = (q = "") => {
      const n = q.toLowerCase();
      const list = A.products.filter((p) => !n || (p.nombre + p.categoria + (p.codigo || "")).toLowerCase().includes(n));
      $("#ptable").innerHTML = `<tr><th></th><th>Producto</th><th>Categoría</th><th>Código</th><th class="n">Costo</th><th class="n">Precio</th><th class="n">Margen</th><th class="n">Stock</th><th></th></tr>` +
        list.map((p) => `<tr><td><img class="thumb" src="${E(pImg(p))}" onerror="this.src='${FALLBACK}'"></td><td><b>${E(p.nombre)}</b><br><span class="small muted">${E(p.presentacion || "")}${p.visible === false ? " · oculto" : ""}${p.destacado ? " · destacado" : ""}</span></td><td>${E(p.categoria)}</td><td class="small">${E(p.codigo || "—")}</td><td class="n">${M(p.costo)}</td><td class="n"><b>${M(p.precio)}</b></td><td class="n">${p.precio ? Math.round(((p.precio - p.costo) / p.precio) * 100) : 0}%</td><td class="n ${p.stock <= p.stockMin ? "low" : ""}">${p.stock}</td><td><button class="btn sm dark" data-ed="${p.id}">Editar</button></td></tr>`).join("");
      $$("[data-ed]", root).forEach((b) => (b.onclick = () => editProduct(A.products.find((p) => p.id === b.dataset.ed))));
    };
    $("#pq").oninput = (e) => table(e.target.value.trim());
    $("#newP").onclick = () => editProduct(null);
    $("#scanFind").onclick = () => Scanner.open({ title: "Buscar o crear producto", onCode: (code) => { const p = byCode(code); setTimeout(() => editProduct(p || null, p ? null : code), 50); } });
    $("#csvP").onclick = () => {
      const rows = [["Nombre", "Presentación", "Categoría", "Código", "Costo", "Precio", "Stock", "Stock mínimo"], ...A.products.map((p) => [p.nombre, p.presentacion, p.categoria, p.codigo, p.costo, p.precio, p.stock, p.stockMin])];
      LD.downloadFile(`productos-${LD.hoy()}.csv`, "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\n"), "text/csv");
    };
    table();
  };

  function editProduct(p, codigoNuevo) {
    const nuevo = !p;
    p = p || { nombre: "", categoria: A.cfg.categorias[0], presentacion: "", precio: 0, costo: 0, stockMin: A.cfg.stockMinimoGeneral || 6, codigo: codigoNuevo || "", img: "", visible: true, destacado: false, precioAntes: 0, retornable: false };
    const cats = [...new Set([...A.cfg.categorias, ...A.products.map((x) => x.categoria)])];
    modal(`<div class="row"><h2 style="font-family:var(--display);margin:0;font-size:2rem">${nuevo ? w("nuevo") : "Editar producto"}</h2><button class="x" data-close>X</button></div>
      <label>Código de barras</label>
      <div class="row"><input id="eCod" class="grow" value="${E(p.codigo)}" placeholder="Escanee o escriba"><button class="btn sm" id="eScan">${w("escanear")}</button><button class="btn sm dark" id="eLook">Buscar datos</button></div>
      <p class="small muted" id="eLookMsg"></p>
      <label>Nombre</label><input id="eNom" value="${E(p.nombre)}">
      <div class="grid2"><div><label>Presentación</label><input id="ePres" value="${E(p.presentacion)}" placeholder="Botella 750 ml"></div>
        <div><label>Categoría</label><input id="eCat" list="catlist" value="${E(p.categoria)}"><datalist id="catlist">${cats.map((c) => `<option>${E(c)}</option>`).join("")}</datalist></div></div>
      <div class="grid3"><div><label>Costo</label><input id="eCosto" type="number" value="${p.costo}"></div>
        <div><label>Precio de venta</label><input id="ePrecio" type="number" value="${p.precio}"></div>
        <div><label>Precio antes (promo)</label><input id="eAntes" type="number" value="${p.precioAntes || ""}"></div></div>
      <div class="grid2"><div><label>Stock mínimo (alerta)</label><input id="eMin" type="number" value="${p.stockMin}"></div>
        ${nuevo ? `<div><label>Stock inicial</label><input id="eIni" type="number" value="0"></div>` : `<div><label>Stock actual</label><input disabled value="${p.stock}"><span class="small muted">Se cambia en Inventario</span></div>`}</div>
      <label>Foto</label>
      <img class="preview" id="ePrev" src="${E(pImg(p))}" onerror="this.src='${FALLBACK}'">
      <div class="row" style="margin-top:8px"><label class="btn sm" style="margin:0;color:#1a0f05">Tomar o subir foto<input type="file" accept="image/*" capture="environment" id="eFile" hidden></label>
        <input id="eImg" class="grow" value="${E(p.img)}" placeholder="o pegue un enlace de imagen"></div>
      <label>Descripción</label><textarea id="eDesc" rows="2">${E(p.descripcion || "")}</textarea>
      <div class="row" style="margin-top:12px">
        <label class="check" style="margin:0"><input type="checkbox" id="eVis" ${p.visible !== false ? "checked" : ""}> Visible en la tienda</label>
        <label class="check" style="margin:0"><input type="checkbox" id="eDest" ${p.destacado ? "checked" : ""}> Destacado</label>
        <label class="check" style="margin:0"><input type="checkbox" id="eRet" ${p.retornable ? "checked" : ""}> Envase retornable</label></div>
      <div class="row" style="margin-top:16px">${nuevo ? "" : `<button class="btn red" id="eDel">Eliminar</button>`}<div class="right row"><button class="btn ghost" data-close>${w("cancelar")}</button><button class="btn" id="eSave">${w("guardar")}</button></div></div>`,
      (m) => {
        $$("[data-close]", m).forEach((b) => (b.onclick = () => m.remove()));
        const look = async () => {
          const code = $("#eCod", m).value.trim();
          if (!code) return;
          const dup = byCode(code);
          if (dup && dup.id !== p.id) { $("#eLookMsg", m).textContent = `Ese código ya es de "${dup.nombre}".`; return; }
          $("#eLookMsg", m).textContent = "Buscando el producto en la base mundial Open Food Facts...";
          const r = await Scanner.lookup(code);
          if (!r) { $("#eLookMsg", m).textContent = "No se encontró en la base mundial. Escriba los datos y tome la foto."; return; }
          if (!$("#eNom", m).value) $("#eNom", m).value = r.nombre;
          if (!$("#ePres", m).value) $("#ePres", m).value = r.presentacion;
          if (r.img && !$("#eImg", m).value) { $("#eImg", m).value = r.img; $("#ePrev", m).src = r.img; }
          $("#eLookMsg", m).textContent = `Encontrado: ${r.nombre}. Revise y ponga sus precios.`;
        };
        $("#eLook", m).onclick = look;
        $("#eScan", m).onclick = () => Scanner.open({ title: "Escanee el código del producto", onCode: (c) => { $("#eCod", m).value = c; look(); } });
        if (codigoNuevo) look();
        $("#eImg", m).oninput = (e) => ($("#ePrev", m).src = LD.imgUrl(e.target.value.trim(), FALLBACK));
        $("#eFile", m).onchange = async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try {
            LD.toast("Subiendo foto...");
            const dataUrl = await LD.resizeImage(f, 900);
            $("#ePrev", m).src = dataUrl;
            const r = await LD.api("upload", { method: "POST", body: { dataUrl } });
            $("#eImg", m).value = "blob:" + r.key;
            LD.toast("Foto guardada", "ok");
          } catch (er) { LD.toast(er.message, "bad"); }
        };
        $("#eSave", m).onclick = async () => {
          const body = {
            id: p.id, nombre: $("#eNom", m).value, presentacion: $("#ePres", m).value, categoria: $("#eCat", m).value, codigo: $("#eCod", m).value,
            costo: Number($("#eCosto", m).value) || 0, precio: Number($("#ePrecio", m).value) || 0, precioAntes: Number($("#eAntes", m).value) || 0,
            stockMin: Number($("#eMin", m).value) || 0, stockInicial: nuevo ? Number($("#eIni", m).value) || 0 : 0, img: $("#eImg", m).value.trim(),
            descripcion: $("#eDesc", m).value, visible: $("#eVis", m).checked, destacado: $("#eDest", m).checked, retornable: $("#eRet", m).checked,
          };
          if (body.precio < body.costo && !confirm("El precio de venta es menor que el costo. ¿Guardar igual?")) return;
          try {
            await LD.api("products", { method: "POST", body });
            if (body.categoria && !A.cfg.categorias.includes(body.categoria)) { A.cfg.categorias.push(body.categoria); await LD.api("config", { method: "PUT", body: { categorias: A.cfg.categorias } }); }
            A.products = await LD.api("products");
            m.remove(); render(); LD.toast("Producto guardado", "ok");
          } catch (er) { LD.toast(er.message, "bad"); }
        };
        const del = $("#eDel", m);
        if (del) del.onclick = async () => {
          if (!confirm(`¿Eliminar "${p.nombre}"?`)) return;
          await LD.api(`products/${p.id}`, { method: "DELETE" });
          A.products = await LD.api("products"); m.remove(); render();
        };
      });
  }

  /* ---------- INVENTARIO ---------- */
  VIEWS.inventario = (root) => {
    const low = A.products.filter((p) => p.stock <= p.stockMin);
    const costo = A.products.reduce((s, p) => s + Math.max(0, p.stock) * p.costo, 0);
    const venta = A.products.reduce((s, p) => s + Math.max(0, p.stock) * p.precio, 0);
    root.innerHTML = `<div class="view-head"><h2>${w("inventario")}</h2>
        <button class="btn" id="entrada">Entrada de mercancía (escáner)</button>
        <button class="btn dark" id="conteo">Conteo físico (escáner)</button></div>
      <div class="kpis">
        <div class="kpi"><b>${A.products.reduce((s, p) => s + Math.max(0, p.stock), 0)}</b><span>Unidades en bodega</span></div>
        <div class="kpi"><b>${M(costo)}</b><span>Inventario al costo</span></div>
        <div class="kpi"><b>${M(venta)}</b><span>Inventario a precio de venta</span></div>
        <div class="kpi"><b class="${low.length ? "low" : ""}">${low.length}</b><span>Productos por pedir</span></div>
      </div>
      ${low.length ? `<div class="panel"><div class="row"><h3 style="margin:0">Por pedir al proveedor</h3><button class="btn sm right" id="pedidoProv">Enviar lista por WhatsApp</button></div>
        <ul class="items">${low.map((p) => `<li><span>${E(p.nombre)} <span class="muted">${E(p.presentacion || "")}</span></span><b class="low">${p.stock} / mín ${p.stockMin}</b></li>`).join("")}</ul></div>` : ""}
      <div class="panel"><input id="iq" placeholder="${w("buscar")}" /><div class="tscroll"><table class="t" id="itable"></table></div></div>
      <div class="panel"><h3>Movimientos de los últimos 7 días</h3><div class="tscroll" id="moves"><p class="muted">Cargando...</p></div></div>`;
    const table = (q = "") => {
      const n = q.toLowerCase();
      $("#itable").innerHTML = `<tr><th>Producto</th><th class="n">Stock</th><th>Ajustar</th></tr>` + A.products.filter((p) => !n || (p.nombre + (p.codigo || "")).toLowerCase().includes(n)).map((p) =>
        `<tr><td><b>${E(p.nombre)}</b> <span class="small muted">${E(p.presentacion || "")}</span></td><td class="n ${p.stock <= p.stockMin ? "low" : ""}" style="font-size:1.1rem">${p.stock}</td>
         <td><div class="row" style="gap:6px"><input type="number" style="width:90px" data-q="${p.id}" placeholder="+/-"><button class="btn sm" data-adj="${p.id}">Aplicar</button></div></td></tr>`).join("");
      $$("[data-adj]", root).forEach((b) => (b.onclick = async () => {
        const v = Number($(`[data-q="${b.dataset.adj}"]`).value);
        if (!v) return;
        const motivo = prompt("Motivo del ajuste (compra, rotura, regalo, consumo...):", v > 0 ? "Compra a proveedor" : "Rotura");
        if (motivo === null) return;
        A.products = await LD.api("inventory/adjust", { method: "POST", body: { id: b.dataset.adj, delta: v, motivo } });
        LD.toast("Inventario actualizado", "ok"); render();
      }));
    };
    $("#iq").oninput = (e) => table(e.target.value.trim());
    table();
    const pp = $("#pedidoProv");
    if (pp) pp.onclick = () => {
      const txt = `Pedido de ${A.cfg.nombre} (${LD.hoy()}):\n` + low.map((p) => `- ${p.nombre} ${p.presentacion || ""}: ${Math.max(p.stockMin * 2 - p.stock, 1)} und`).join("\n");
      window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
    };
    $("#entrada").onclick = () => sesionEscaneo("entrada");
    $("#conteo").onclick = () => sesionEscaneo("conteo");
    LD.api("moves").then((list) => {
      $("#moves").innerHTML = list.length ? `<table class="t"><tr><th>Fecha</th><th>Producto</th><th class="n">Cambio</th><th class="n">Queda</th><th>Motivo</th></tr>${list.map((m) => `<tr><td class="small">${LD.fechaBonita(m.fecha)}</td><td>${E(m.nombre)}</td><td class="n" style="color:${m.delta > 0 ? "var(--green)" : "#ff8a8a"}">${m.delta > 0 ? "+" : ""}${m.delta}</td><td class="n">${m.stock}</td><td class="small">${E(m.motivo)} ${E(m.ref || "")}</td></tr>`).join("")}</table>` : '<p class="muted">Sin movimientos.</p>';
    }).catch(() => {});
  };

  function sesionEscaneo(modo) {
    const conteo = {};
    const pintar = (m) => {
      const ents = Object.entries(conteo);
      $("#scanList", m).innerHTML = ents.length ? `<ul class="items">${ents.map(([id, c]) => { const p = A.products.find((x) => x.id === id); return `<li><span>${E(p.nombre)} ${modo === "conteo" ? `<span class="muted">(sistema: ${p.stock})</span>` : ""}</span><span class="row" style="gap:6px"><input type="number" value="${c}" data-c="${id}" style="width:80px"></span></li>`; }).join("")}</ul>` : '<p class="muted">Aún no ha escaneado productos.</p>';
      $$("[data-c]", m).forEach((i) => (i.onchange = () => { conteo[i.dataset.c] = Number(i.value) || 0; }));
    };
    modal(`<div class="row"><h2 style="font-family:var(--display);margin:0;font-size:2rem">${modo === "entrada" ? "Entrada de mercancía" : "Conteo físico"}</h2><button class="x" data-close>X</button></div>
      <p class="muted small">${modo === "entrada" ? "Cada escaneo suma 1 unidad. Puede corregir la cantidad antes de guardar." : "Escanee cada unidad que hay en estantes y bodega. Al guardar, el stock queda igual al conteo."}</p>
      <div class="row"><button class="btn" id="sGo">${w("escanear")}</button><input id="sMan" class="grow" placeholder="Código manual o lector USB"></div>
      <div id="scanList" style="margin-top:10px"></div>
      <div class="row" style="margin-top:14px"><button class="btn ghost" data-close>${w("cancelar")}</button><button class="btn right" id="sSave">${w("guardar")}</button></div>`,
      (m) => {
        $$("[data-close]", m).forEach((b) => (b.onclick = () => m.remove()));
        const add = (code) => {
          const p = byCode(code);
          if (!p) { LD.beep(300, 250); return `Código ${code} no registrado`; }
          conteo[p.id] = (conteo[p.id] || 0) + 1;
          pintar(m);
          return `${p.nombre}: ${conteo[p.id]}`;
        };
        $("#sGo", m).onclick = () => Scanner.open({ title: modo === "entrada" ? "Entrada: escanee cada unidad" : "Conteo: escanee cada unidad", continuous: true, onCode: add });
        $("#sMan", m).onkeydown = (e) => { if (e.key === "Enter") { const r = add(e.target.value.trim()); LD.toast(r); e.target.value = ""; } };
        $("#sSave", m).onclick = async () => {
          const items = Object.entries(conteo).map(([id, cant]) => ({ id, cant }));
          if (!items.length) return m.remove();
          try {
            A.products = await LD.api("inventory/adjust", { method: "POST", body: { items, modo: modo === "conteo" ? "conteo" : "ajuste", motivo: modo === "conteo" ? "Conteo físico" : "Entrada de mercancía" } });
            m.remove(); render(); LD.toast("Inventario guardado", "ok");
          } catch (e) { LD.toast(e.message, "bad"); }
        };
        pintar(m);
      });
  }

  /* ---------- ENVASES ---------- */
  VIEWS.envases = async (root) => {
    root.innerHTML = `<div class="view-head"><h2>${w("envases")}</h2><button class="btn" id="newEnv">Prestar envases</button></div><div id="envList"><p class="muted">Cargando...</p></div>`;
    let list = [];
    try { list = await LD.api("envases"); } catch {}
    const save = async () => { await LD.api("envases", { method: "PUT", body: list }); draw(); };
    const draw = () => {
      const pend = list.filter((x) => !x.devuelto);
      const totales = {};
      pend.forEach((x) => (totales[x.tipo] = (totales[x.tipo] || 0) + x.cant));
      $("#envList").innerHTML = `<div class="kpis">${Object.entries(totales).map(([k, v]) => `<div class="kpi"><b>${v}</b><span>${E(k)} por devolver</span></div>`).join("") || '<div class="kpi"><b>0</b><span>Envases prestados</span></div>'}</div>
        <div class="panel tscroll"><table class="t"><tr><th>Fecha</th><th>Cliente</th><th>Envase</th><th class="n">Cant.</th><th class="n">Depósito</th><th></th></tr>
        ${list.slice().reverse().map((x) => `<tr style="${x.devuelto ? "opacity:.5" : ""}"><td class="small">${LD.fechaBonita(x.fecha)}</td><td>${E(x.cliente)}<br><span class="small muted">${E(x.tel)}</span></td><td>${E(x.tipo)}</td><td class="n">${x.cant}</td><td class="n">${M(x.deposito)}</td>
          <td>${x.devuelto ? `Devuelto ${LD.fechaBonita(x.devuelto)}` : `<button class="btn sm green" data-dev="${x.id}">Devolvió</button> <a class="btn sm dark" target="_blank" href="${LD.wa(LD.telCO(x.tel), `Hola ${x.cliente}, le recordamos de ${A.cfg.nombre} que tiene pendiente por devolver ${x.cant} ${x.tipo}. ¡Gracias!`)}">Recordar</a>`}</td></tr>`).join("")}</table></div>`;
      $$("[data-dev]").forEach((b) => (b.onclick = () => { const x = list.find((y) => y.id === b.dataset.dev); x.devuelto = LD.bogota().toISOString().slice(0, 16); save(); }));
    };
    $("#newEnv").onclick = () => modal(`<h2 style="font-family:var(--display);margin:0">Prestar envases</h2>
        <label>Cliente</label><input id="nC"><label>Celular</label><input id="nT" type="tel">
        <div class="grid3"><div><label>Envase</label><input id="nTipo" list="tipos" value="Canasta"><datalist id="tipos"><option>Canasta</option><option>Botella</option><option>Envase de vidrio</option><option>Cava / nevera</option></datalist></div>
        <div><label>Cantidad</label><input id="nCant" type="number" value="1"></div><div><label>Depósito</label><input id="nDep" type="number" value="0"></div></div>
        <div class="row" style="margin-top:14px"><button class="btn ghost" data-close>${w("cancelar")}</button><button class="btn right" id="nOk">${w("guardar")}</button></div>`, (m) => {
      $$("[data-close]", m).forEach((b) => (b.onclick = () => m.remove()));
      $("#nOk", m).onclick = () => {
        list.push({ id: "E" + Date.now().toString(36), fecha: LD.bogota().toISOString().slice(0, 16), cliente: $("#nC", m).value, tel: $("#nT", m).value, tipo: $("#nTipo", m).value, cant: Number($("#nCant", m).value) || 1, deposito: Number($("#nDep", m).value) || 0, devuelto: null });
        m.remove(); save();
      };
    });
    draw();
  };

  /* ---------- CLIENTES ---------- */
  VIEWS.clientes = async (root) => {
    root.innerHTML = `<div class="view-head"><h2>${w("clientes")}</h2><input id="cq" placeholder="${w("buscar")}" style="max-width:280px"></div><div id="cl"><p class="muted">Cargando...</p></div>`;
    const list = await LD.api("clients").catch(() => []);
    const vp = A.cfg.puntos?.valorPunto || 0;
    const draw = (q = "") => {
      const n = q.toLowerCase();
      const f = list.filter((c) => !n || (c.nombre + c.tel).toLowerCase().includes(n));
      $("#cl").innerHTML = `<div class="kpis"><div class="kpi"><b>${list.length}</b><span>Clientes</span></div><div class="kpi"><b>${M(list.reduce((s, c) => s + c.total, 0))}</b><span>Compras acumuladas</span></div></div>
        <div class="panel tscroll"><table class="t"><tr><th>Cliente</th><th class="n">Compras</th><th class="n">Total</th><th class="n">Puntos</th><th>Última</th><th></th></tr>
        ${f.map((c) => `<tr><td><b>${E(c.nombre || "Sin nombre")}</b><br><span class="small muted">${E(c.tel)} · ${E(c.direccion || "")}</span></td><td class="n">${c.compras}</td><td class="n">${M(c.total)}</td><td class="n"><b>${c.puntos}</b><br><span class="small muted">${M(c.puntos * vp)}</span></td><td class="small">${LD.fechaBonita(c.ultima)}</td>
          <td><a class="btn sm dark" target="_blank" href="${LD.wa(LD.telCO(c.tel), `Hola ${c.nombre}, en ${A.cfg.nombre} tiene ${c.puntos} puntos (${M(c.puntos * vp)} para redimir). Pida aquí: ${location.origin}`)}">WhatsApp</a> <button class="btn sm" data-red="${c.tel}">Redimir</button></td></tr>`).join("")}</table></div>`;
      $$("[data-red]").forEach((b) => (b.onclick = async () => {
        const c = list.find((x) => x.tel === b.dataset.red);
        const v = prompt(`Puntos a redimir (tiene ${c.puntos}, cada punto vale ${M(vp)}):`, c.puntos);
        if (!v) return;
        const r = await LD.api(`clients/${c.tel}/redeem`, { method: "POST", body: { puntos: Number(v) } });
        Object.assign(c, r); draw($("#cq").value);
        LD.toast(`Redimidos: descuente ${M(Number(v) * vp)} en la venta`, "ok");
      }));
    };
    $("#cq").oninput = (e) => draw(e.target.value.trim());
    draw();
  };

  /* ---------- INFORMES ---------- */
  VIEWS.informes = async (root) => {
    const rango = A.rango || { desde: LD.hoy(), hasta: LD.hoy() };
    root.innerHTML = `<div class="view-head"><h2>${w("informes")}</h2>
        <button class="btn sm dark" data-r="hoy">${w("hoy")}</button><button class="btn sm dark" data-r="sem">${w("semana")}</button><button class="btn sm dark" data-r="mes">${w("mes")}</button>
        <input type="date" id="rD" value="${rango.desde}" style="width:auto"><input type="date" id="rH" value="${rango.hasta}" style="width:auto"><button class="btn sm" id="rGo">Ver</button>
        <button class="btn sm ghost right" id="rCsv">Exportar ventas (CSV)</button><button class="btn sm ghost" id="rPrint">Imprimir cierre</button></div>
      <div id="rep"><p class="muted">Calculando...</p></div>`;
    const set = (d, h) => { A.rango = { desde: d, hasta: h }; render(); };
    $$("[data-r]", root).forEach((b) => (b.onclick = () => {
      const r = b.dataset.r;
      if (r === "hoy") set(LD.hoy(), LD.hoy());
      if (r === "sem") set(LD.diasAtras(6), LD.hoy());
      if (r === "mes") set(LD.hoy().slice(0, 8) + "01", LD.hoy());
    }));
    $("#rGo").onclick = () => set($("#rD").value, $("#rH").value);
    let r;
    try { r = await LD.api(`report?desde=${rango.desde}&hasta=${rango.hasta}`); } catch (e) { $("#rep").innerHTML = `<p class="muted">${E(e.message)}</p>`; return; }
    const max = (o) => Math.max(1, ...Object.values(o));
    const bars = (o, fmt = (k) => k) => `<div class="bars">${Object.entries(o).sort().map(([k, v]) => `<div class="b"><span>${E(fmt(k))}</span><i style="width:${(v / max(o)) * 100}%"></i><b>${M(v)}</b></div>`).join("") || '<p class="muted">Sin datos</p>'}</div>`;
    const horas = Array.from({ length: 24 }, (_, h) => r.porHora[String(h).padStart(2, "0")] || 0);
    const mh = Math.max(1, ...horas);
    $("#rep").innerHTML = `<div class="kpis">
        <div class="kpi"><b>${M(r.ventas)}</b><span>Ventas totales</span></div>
        <div class="kpi"><b>${r.transacciones}</b><span>Transacciones</span></div>
        <div class="kpi"><b>${M(r.transacciones ? r.ventas / r.transacciones : 0)}</b><span>Ticket promedio</span></div>
        <div class="kpi"><b>${M(r.costo)}</b><span>Costo de lo vendido</span></div>
        <div class="kpi"><b style="color:var(--green)">${M(r.utilidad)}</b><span>Utilidad bruta</span></div>
        <div class="kpi"><b>${M(r.domicilios)}</b><span>Cobrado en domicilios</span></div>
      </div>
      <div class="grid2"><div class="panel"><h3>Por forma de pago</h3>${bars(r.porPago)}</div><div class="panel"><h3>Caja vs. domicilios</h3>${bars(r.porCanal)}</div></div>
      <div class="panel"><h3>Ventas por día</h3>${bars(r.porDia, (k) => LD.fechaBonita(k))}</div>
      <div class="panel"><h3>Horas de más venta</h3><div class="hourgrid">${horas.map((v, i) => `<i title="${i}:00 · ${M(v)}" style="height:${(v / mh) * 100}%;animation-delay:${i * 20}ms"></i>`).join("")}</div>
        <div class="row small muted" style="justify-content:space-between"><span>12 a. m.</span><span>6 a. m.</span><span>12 m.</span><span>6 p. m.</span><span>11 p. m.</span></div></div>
      <div class="panel"><h3>Productos más vendidos</h3><table class="t"><tr><th>Producto</th><th class="n">Unidades</th><th class="n">Total</th></tr>${r.top.map((x) => `<tr><td>${E(x.nombre)}</td><td class="n">${x.cant}</td><td class="n">${M(x.total)}</td></tr>`).join("")}</table></div>
      <div class="grid2"><div class="panel"><h3>Inventario valorizado</h3><p>Al costo: <b>${M(r.inventarioCosto)}</b><br>A precio de venta: <b>${M(r.inventarioVenta)}</b></p></div>
        <div class="panel"><h3>Bajo stock</h3>${r.bajoStock.map((p) => `<div class="small"><span class="low">${p.stock}</span> ${E(p.nombre)}</div>`).join("") || '<p class="muted">Todo en orden</p>'}</div></div>`;
    $("#rCsv").onclick = async () => {
      const ventas = await LD.api(`sales?desde=${rango.desde}&hasta=${rango.hasta}`);
      const rows = [["Fecha", "Venta", "Producto", "Cantidad", "Precio", "Subtotal", "Pago"]];
      ventas.forEach((v) => v.items.forEach((i) => rows.push([v.fecha, v.id, i.nombre, i.cant, i.precio, i.cant * i.precio, v.pago])));
      A.orders.filter((o) => o.estado === "entregado" && o.fecha.slice(0, 10) >= rango.desde && o.fecha.slice(0, 10) <= rango.hasta).forEach((o) => o.items.forEach((i) => rows.push([o.fecha, o.id + " (domicilio)", i.nombre, i.cant, i.precio, i.cant * i.precio, o.pago])));
      LD.downloadFile(`ventas-${rango.desde}-a-${rango.hasta}.csv`, "﻿" + rows.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n"), "text/csv");
    };
    $("#rPrint").onclick = () => imprimir(head() + `<b>CIERRE ${rango.desde === rango.hasta ? rango.desde : rango.desde + " a " + rango.hasta}</b><hr>` +
      Object.entries(r.porPago).map(([k, v]) => `<div>${E(k)}<span style="float:right">${M(v)}</span></div>`).join("") +
      `<hr><b>TOTAL<span style="float:right">${M(r.ventas)}</span></b><br>Transacciones: ${r.transacciones}<br>Utilidad bruta: ${M(r.utilidad)}<br>Impreso: ${LD.bogota().toISOString().slice(0, 16).replace("T", " ")} (hora Colombia)`);
  };

  /* ---------- DOMICILIOS (modo domiciliario con GPS) ---------- */
  let watchId = null, wakeLock = null, lastSent = 0, activeOrder = localStorage.getItem("ld_track") || null;
  function stopTracking() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    wakeLock?.release?.().catch(() => {});
    wakeLock = null;
    activeOrder = null;
    localStorage.removeItem("ld_track");
  }
  async function startTracking(id) {
    stopTracking();
    activeOrder = id;
    localStorage.setItem("ld_track", id);
    try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
    watchId = navigator.geolocation.watchPosition(async (p) => {
      const now = Date.now();
      const el = $("#trackInfo");
      if (el) el.textContent = `Enviando ubicación · precisión ${Math.round(p.coords.accuracy)} m · ${new Date().toLocaleTimeString("es-CO", { timeZone: "America/Bogota" })}`;
      if (now - lastSent < 12000) return;
      lastSent = now;
      try { await LD.api(`track/${id}`, { method: "POST", body: { lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) } }); } catch {}
    }, (e) => LD.toast("GPS: " + e.message, "bad"), { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }

  VIEWS.domicilios = (root) => {
    const list = A.orders.filter((o) => o.entrega === "domicilio" && ["confirmado", "en camino"].includes(o.estado));
    if (activeOrder && watchId == null && list.some((o) => o.id === activeOrder && o.estado === "en camino")) startTracking(activeOrder);
    root.innerHTML = `<div class="view-head"><h2>${w("domicilios")}</h2><span class="muted small">Al salir con un pedido, el cliente ve su ubicación en el mapa. Deje esta pantalla abierta.</span></div>
      ${activeOrder ? `<div class="banner warn"><b>Recorrido activo: ${activeOrder}</b><br><span class="small" id="trackInfo">Esperando GPS...</span></div>` : ""}
      ${list.length ? list.map((o) => `<div class="panel order ${o.estado.replace(" ", "-")}">
        <div class="row"><b style="font-size:1.2rem">${o.id}</b><span class="pill on"><i class="dot"></i>${estadoTxt[o.estado]}</span><b class="right" style="color:var(--gold2)">${M(o.total)}</b></div>
        <p style="margin:6px 0"><b>${E(o.nombre)}</b> · <a href="tel:${E(o.tel)}">${E(o.tel)}</a><br>${E(o.direccion)} ${E(o.barrio || "")} ${o.referencia ? "· " + E(o.referencia) : ""}</p>
        <div class="small">Cobrar: <b>${M(o.total)}</b> en ${E(o.pago)}${o.pagaCon ? ` · lleve cambio de ${M(o.pagaCon - o.total)}` : ""}</div>
        ${o.gps ? `<iframe class="map" loading="lazy" src="${LD.mapEmbed(o.gps.lat, o.gps.lng, 0.7)}"></iframe>
          <div class="row" style="margin-top:8px"><a class="btn sm dark" target="_blank" href="${LD.gdir(o.gps.lat, o.gps.lng)}">Google Maps</a><a class="btn sm dark" target="_blank" href="${LD.waze(o.gps.lat, o.gps.lng)}">Waze</a></div>` : '<p class="small muted">El cliente no compartió GPS: guíese por la dirección.</p>'}
        <div class="row" style="margin-top:10px">
          ${o.estado === "confirmado" ? `<button class="btn" data-salir="${o.id}">Salir con este pedido</button>` : ""}
          ${o.estado === "en camino" && activeOrder !== o.id ? `<button class="btn dark" data-salir="${o.id}">Reanudar GPS</button>` : ""}
          <label class="check" style="margin:0"><input type="checkbox" data-ced="${o.id}" ${o.cedulaVerificada ? "checked" : ""}> Cédula verificada</label>
          <button class="btn green right" data-ent="${o.id}">Entregado</button></div></div>`).join("") : '<p class="muted">No hay domicilios pendientes. Esta pantalla se actualiza sola.</p>'}`;
    $$("[data-salir]", root).forEach((b) => (b.onclick = async () => {
      const o = A.orders.find((x) => x.id === b.dataset.salir);
      if (o.estado !== "en camino") await cambiarEstado(o.id, "en camino");
      await startTracking(o.id);
      render();
    }));
    $$("[data-ced]", root).forEach((c) => (c.onchange = async () => { const r = await LD.api(`orders/${c.dataset.ced}`, { method: "PATCH", body: { cedulaVerificada: c.checked } }); A.orders = A.orders.map((x) => (x.id === r.id ? r : x)); }));
    $$("[data-ent]", root).forEach((b) => (b.onclick = async () => {
      const o = A.orders.find((x) => x.id === b.dataset.ent);
      if (!o.cedulaVerificada && !confirm("No ha verificado la cédula del cliente. ¿Entregar de todos modos?")) return;
      if (activeOrder === o.id) stopTracking();
      await cambiarEstado(o.id, "entregado");
    }));
  };

  /* ---------- AJUSTES ---------- */
  VIEWS.ajustes = (root) => {
    const c = A.cfg, d = c.domicilio;
    const H = c.horario;
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    root.innerHTML = `<div class="view-head"><h2>${w("ajustes")}</h2><button class="btn right" id="saveCfg">${w("guardar")} cambios</button></div>
      <div class="panel"><h3>Datos del negocio</h3>
        <div class="grid2"><div><label>Nombre</label><input id="cNom" value="${E(c.nombre)}"></div><div><label>WhatsApp de pedidos (con 57)</label><input id="cWa" value="${E(c.whatsapp)}"></div></div>
        <div class="grid2"><div><label>Dirección</label><input id="cDir" value="${E(c.direccion)}"></div><div><label>Ciudad</label><input id="cCiu" value="${E(c.ciudad)}"></div></div>
        <div class="grid2"><div><label>Eslogan</label><input id="cEs" value="${E(c.eslogan)}"></div><div><label>Eslogan en inglés</label><input id="cEn" value="${E(c.sloganEn || "")}"></div></div>
        <label>Número Nequi / Daviplata / cuenta (se muestra al pagar)</label><input id="cNeq" value="${E(c.nequi || "")}">
        <div class="grid2"><div><label>Avisos que se mueven (uno por línea)</label><textarea id="cAv" rows="4">${E((c.avisos || []).join("\n"))}</textarea></div>
          <div><label>Avisos en inglés</label><textarea id="cAvEn" rows="4">${E((c.avisosEn || []).join("\n"))}</textarea></div></div>
        <div class="grid2"><div><label>Categorías (una por línea, en orden)</label><textarea id="cCat" rows="5">${E(c.categorias.join("\n"))}</textarea></div>
          <div><label>Formas de pago (una por línea)</label><textarea id="cPag" rows="5">${E(c.pagos.join("\n"))}</textarea></div></div>
      </div>
      <div class="panel"><h3>Fotos de portada (reales)</h3><div class="photos" id="ports"></div>
        <div class="row" style="margin-top:8px"><label class="btn sm" style="margin:0;color:#1a0f05">Subir foto<input type="file" accept="image/*" id="portFile" hidden></label><input id="portUrl" class="grow" placeholder="o pegue el enlace de una foto"><button class="btn sm dark" id="portAdd">Agregar</button></div></div>
      <div class="panel"><h3>Horario y ley seca</h3>
        <p class="small muted">Ajuste el horario al decreto municipal vigente para venta de licor. La tienda deja de recibir pedidos sola fuera de horario y en ley seca (hora de Colombia).</p>
        <label class="check"><input type="checkbox" id="cCerr" ${c.cerradoManual ? "checked" : ""}> Cerrar la tienda ahora (manual)</label>
        <div class="hgrid" style="margin-top:10px">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<b>${dias[i]}</b><input type="time" data-ab="${i}" value="${H[i]?.abre || "09:00"}"><input type="time" data-ci="${i}" value="${H[i]?.cierra || "22:00"}"><label class="check" style="margin:0"><input type="checkbox" data-ce="${i}" ${H[i]?.cerrado ? "checked" : ""}> Cerrado</label>`).join("")}</div>
        <h4>Ley seca (fechas de restricción)</h4><div id="lsList"></div>
        <div class="grid3"><input type="datetime-local" id="lsD"><input type="datetime-local" id="lsH"><input id="lsM" placeholder="Motivo (elecciones, decreto...)"></div>
        <button class="btn sm dark" id="lsAdd" style="margin-top:8px">Agregar ley seca</button></div>
      <div class="panel"><h3>Domicilios y GPS</h3>
        <div class="row"><span class="small">Ubicación del local: <b id="locTxt">${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}</b></span><button class="btn sm" id="locGps">Fijar con el GPS (estando en el local)</button><a class="btn sm dark" target="_blank" href="${LD.gmaps(d.lat, d.lng)}">Ver en el mapa</a></div>
        <iframe class="map" id="locMap" src="${LD.mapEmbed(d.lat, d.lng, 1.5)}"></iframe>
        <div class="grid3"><div><label>Valor base</label><input type="number" id="dBase" value="${d.base}"></div><div><label>Km incluidos en la base</label><input type="number" step="0.5" id="dKmI" value="${d.kmIncluidos}"></div><div><label>Valor por km adicional</label><input type="number" id="dKm" value="${d.porKm}"></div></div>
        <div class="grid3"><div><label>Radio máximo (km)</label><input type="number" step="0.5" id="dRad" value="${d.radioKm}"></div><div><label>Pedido mínimo</label><input type="number" id="dMin" value="${d.pedidoMinimo}"></div><div><label>Domicilio gratis desde (0 = nunca)</label><input type="number" id="dGr" value="${d.gratisDesde}"></div></div></div>
      <div class="panel"><h3>Puntos para clientes frecuentes</h3>
        <label class="check"><input type="checkbox" id="pAct" ${c.puntos.activo ? "checked" : ""}> Activar puntos</label>
        <div class="grid2"><div><label>1 punto por cada $</label><input type="number" id="pCada" value="${c.puntos.cadaPesos}"></div><div><label>Valor de cada punto al redimir $</label><input type="number" id="pVal" value="${c.puntos.valorPunto}"></div></div></div>
      <div class="panel"><h3>Claves de acceso</h3>
        <div class="grid3"><div><label>Clave actual</label><input type="password" id="kAct"></div><div><label>Nueva clave admin</label><input type="password" id="kNew"></div><div><label>Clave del domiciliario</label><input type="password" id="kRep" placeholder="vacío = sin cambio"></div></div>
        <div class="row" style="margin-top:8px"><button class="btn sm" id="kSave">Cambiar claves</button><button class="btn sm red" id="kOut">Cerrar sesión en todos los equipos</button></div>
        <p class="small muted">El domiciliario entra con su clave y solo ve la pestaña de domicilios.</p></div>
      <div class="panel"><h3>Compartir la tienda</h3>
        <div class="row"><img id="qr" alt="QR" style="width:150px;height:150px;background:#fff;border-radius:12px;padding:6px" src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(location.origin)}">
          <div><p>Enlace de la tienda:<br><b>${E(location.origin)}</b></p><button class="btn sm" id="copyLink">Copiar enlace</button></div></div></div>
      <div class="panel"><h3>Copia de seguridad</h3>
        <p class="small muted">Los datos se guardan en Netlify Blobs. Descargue una copia de vez en cuando.</p>
        <div class="row"><button class="btn sm" id="bDown">Descargar copia</button><label class="btn sm dark" style="margin:0">Restaurar copia<input type="file" accept="application/json" id="bUp" hidden></label></div></div>`;

    let ports = [...(c.portadas || [])], ley = [...(c.leySeca || [])];
    const drawPorts = () => {
      $("#ports").innerHTML = ports.map((p, i) => `<div><img src="${E(LD.imgUrl(p))}"><button class="btn sm red" data-pd="${i}">X</button></div>`).join("") || '<p class="muted">Sin fotos</p>';
      $$("[data-pd]").forEach((b) => (b.onclick = () => { ports.splice(Number(b.dataset.pd), 1); drawPorts(); }));
    };
    const drawLey = () => {
      $("#lsList").innerHTML = ley.map((l, i) => `<div class="row small" style="margin:4px 0"><span>${LD.fechaBonita(l.desde)} → ${LD.fechaBonita(l.hasta)} · ${E(l.motivo)}</span><button class="btn sm red" data-ld="${i}">Quitar</button></div>`).join("") || '<p class="small muted">Sin fechas de ley seca.</p>';
      $$("[data-ld]").forEach((b) => (b.onclick = () => { ley.splice(Number(b.dataset.ld), 1); drawLey(); }));
    };
    drawPorts(); drawLey();
    $("#portAdd").onclick = () => { const u = $("#portUrl").value.trim(); if (u) { ports.push(u); $("#portUrl").value = ""; drawPorts(); } };
    $("#portFile").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const dataUrl = await LD.resizeImage(f, 1600, 0.8); const r = await LD.api("upload", { method: "POST", body: { dataUrl } }); ports.push("blob:" + r.key); drawPorts(); } catch (er) { LD.toast(er.message, "bad"); }
    };
    $("#lsAdd").onclick = () => { const a = $("#lsD").value, b = $("#lsH").value; if (!a || !b || b <= a) return LD.toast("Revise las fechas.", "bad"); ley.push({ desde: a, hasta: b, motivo: $("#lsM").value }); drawLey(); };
    let loc = { lat: d.lat, lng: d.lng };
    $("#locGps").onclick = async () => {
      try { const g = await LD.getGPS(); loc = { lat: g.lat, lng: g.lng }; $("#locTxt").textContent = `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)} (±${g.precision} m)`; $("#locMap").src = LD.mapEmbed(g.lat, g.lng, 0.8); LD.toast("Ubicación tomada. Guarde los cambios.", "ok"); }
      catch (e) { LD.toast(e.message, "bad"); }
    };
    const lines = (id) => $(id).value.split("\n").map((x) => x.trim()).filter(Boolean);
    $("#saveCfg").onclick = async () => {
      const horario = {};
      for (let i = 0; i < 7; i++) horario[i] = { abre: $(`[data-ab="${i}"]`).value, cierra: $(`[data-ci="${i}"]`).value, cerrado: $(`[data-ce="${i}"]`).checked };
      const body = {
        nombre: $("#cNom").value.trim() || "Licorera al Día", whatsapp: $("#cWa").value.replace(/\D/g, ""), direccion: $("#cDir").value, ciudad: $("#cCiu").value,
        eslogan: $("#cEs").value, sloganEn: $("#cEn").value, nequi: $("#cNeq").value, avisos: lines("#cAv"), avisosEn: lines("#cAvEn"), categorias: lines("#cCat"), pagos: lines("#cPag"),
        portadas: ports, horario, leySeca: ley, cerradoManual: $("#cCerr").checked,
        domicilio: { lat: loc.lat, lng: loc.lng, base: +$("#dBase").value || 0, kmIncluidos: +$("#dKmI").value || 0, porKm: +$("#dKm").value || 0, radioKm: +$("#dRad").value || 0, pedidoMinimo: +$("#dMin").value || 0, gratisDesde: +$("#dGr").value || 0 },
        puntos: { activo: $("#pAct").checked, cadaPesos: +$("#pCada").value || 1000, valorPunto: +$("#pVal").value || 0 },
      };
      try { A.cfg = await LD.api("config", { method: "PUT", body }); header(); LD.toast("Ajustes guardados", "ok"); } catch (e) { LD.toast(e.message, "bad"); }
    };
    $("#kSave").onclick = async () => {
      const body = { actual: $("#kAct").value };
      if ($("#kNew").value) body.nueva = $("#kNew").value;
      if ($("#kRep").value) body.repartidor = $("#kRep").value;
      try { const r = await LD.api("auth/change", { method: "POST", body }); localStorage.setItem("ld_token", r.token); LD.toast("Claves actualizadas", "ok"); ["#kAct", "#kNew", "#kRep"].forEach((k) => ($(k).value = "")); } catch (e) { LD.toast(e.message, "bad"); }
    };
    $("#kOut").onclick = async () => {
      const actual = prompt("Escriba su clave actual para cerrar la sesión en todos los equipos:");
      if (!actual) return;
      try { const r = await LD.api("auth/change", { method: "POST", body: { actual, cerrarSesiones: true } }); localStorage.setItem("ld_token", r.token); LD.toast("Listo: los demás equipos deben volver a entrar", "ok"); } catch (e) { LD.toast(e.message, "bad"); }
    };
    $("#copyLink").onclick = () => navigator.clipboard?.writeText(location.origin).then(() => LD.toast("Enlace copiado", "ok"));
    $("#bDown").onclick = async () => { const b = await LD.api("backup"); LD.downloadFile(`licorera-respaldo-${LD.hoy()}.json`, JSON.stringify(b, null, 1)); };
    $("#bUp").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (!confirm("Restaurar reemplaza productos, ajustes y clientes con los de la copia. ¿Continuar?")) return;
      try { await LD.api("restore", { method: "POST", body: JSON.parse(await f.text()) }); await refreshBase(); LD.toast("Copia restaurada", "ok"); render(); } catch (er) { LD.toast(er.message, "bad"); }
    };
  };

  init();
})();
