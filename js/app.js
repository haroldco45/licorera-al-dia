// Tienda del cliente — Licorera al Día (Vibras Positivas HM)
(() => {
  const $ = (s) => document.querySelector(s);
  const S = {
    cfg: null, products: [], cat: "", q: "", entrega: "domicilio", gps: null,
    cart: JSON.parse(localStorage.getItem("ld_cart") || "{}"),
    myOrders: JSON.parse(localStorage.getItem("ld_orders") || "[]"),
    slide: 0, trackTimer: null,
  };
  const saveCart = () => localStorage.setItem("ld_cart", JSON.stringify(S.cart));
  const prod = (id) => S.products.find((p) => p.id === id);
  const catImg = () => "https://images.unsplash.com/photo-1665610969769-b334e8bed838?fm=jpg&q=70&w=800&auto=format&fit=crop";
  const isEn = () => getLang() === "en";

  /* ---------- edad ---------- */
  function ageGate() {
    if (localStorage.getItem("ld_age") === "ok") return;
    $("#ageGate").classList.remove("hidden");
    $("#ageYes").onclick = () => {
      const v = $("#birth").value;
      if (!v) return ($("#ageMsg").textContent = t("ageInvalid"));
      const b = new Date(v + "T12:00:00"), now = LD.bogota();
      let age = now.getUTCFullYear() - b.getFullYear();
      const m = now.getUTCMonth() - b.getMonth();
      if (m < 0 || (m === 0 && now.getUTCDate() < b.getDate())) age--;
      if (age < 18 || age > 110) return ($("#ageMsg").textContent = age < 18 ? t("ageDenied") : t("ageInvalid"));
      localStorage.setItem("ld_age", "ok");
      $("#ageGate").classList.add("hidden");
    };
    $("#ageNo").onclick = () => ($("#ageMsg").textContent = t("ageDenied"));
  }

  /* ---------- portada ---------- */
  function hero() {
    const fotos = S.cfg.portadas?.length ? S.cfg.portadas : [catImg()];
    const h = $("#hero");
    h.querySelectorAll(".slide").forEach((s) => s.remove());
    fotos.forEach((f, i) => {
      const d = document.createElement("div");
      d.className = "slide" + (i === 0 ? " active" : "");
      d.style.backgroundImage = `url("${LD.imgUrl(f)}")`;
      h.prepend(d);
    });
    $("#heroDots").innerHTML = fotos.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("");
    clearInterval(S.heroTimer);
    S.heroTimer = setInterval(() => {
      const slides = [...h.querySelectorAll(".slide")].reverse();
      const dots = [...$("#heroDots").children];
      slides[S.slide]?.classList.remove("active"); dots[S.slide]?.classList.remove("on");
      S.slide = (S.slide + 1) % slides.length;
      slides[S.slide]?.classList.add("active"); dots[S.slide]?.classList.add("on");
    }, 5500);
  }

  function textos() {
    const c = S.cfg;
    const [a, ...b] = c.nombre.toUpperCase().split(" ");
    const name = b.length ? `${LD.esc(a)} <span>${LD.esc(b.join(" "))}</span>` : LD.esc(a);
    $("#brand").innerHTML = name;
    document.querySelectorAll("footer .brand").forEach((e) => (e.innerHTML = name));
    $("#heroTitle").innerHTML = name.replace("<span>", "<em>").replace("</span>", "</em>");
    $("#heroSlogan").textContent = isEn() ? c.sloganEn || c.eslogan : c.eslogan;
    const av = (isEn() ? c.avisosEn : c.avisos) || c.avisos || [];
    $("#ticker").innerHTML = [...av, ...av, ...av, ...av].map((x) => `<span>${LD.esc(x)}</span>`).join("");
    $("#footAddr").textContent = `${c.direccion} · ${c.ciudad}`;
    document.title = `${c.nombre} — ${isEn() ? "Liquor delivery" : "Domicilios de licor"}`;
  }

  /* ---------- estado ---------- */
  function estado() {
    const e = LD.estado(S.cfg);
    S.estado = e;
    const pill = $("#statusPill");
    pill.className = "pill " + (e.abierto ? "on" : "off");
    let txt = e.abierto ? `${t("open")} · ${t("closesAt")} ${LD.hora12(e.cierra)}` : t("closed");
    if (!e.abierto && e.motivo === "leySeca") txt = t("drySeason");
    if (!e.abierto && e.motivo === "manual") txt = t("closedManual");
    $("#statusTxt").textContent = txt;
    let ban = "";
    if (!e.abierto) {
      if (e.motivo === "leySeca") ban = `<div class="banner"><b>${t("drySeason")}.</b> ${t("drySeasonUntil")} ${LD.fechaBonita(e.hasta, getLang())}. ${LD.esc(e.detalle || "")}</div>`;
      else ban = `<div class="banner warn">${t("storeClosed")} ${e.abre ? `${t("opensAt")} ${LD.hora12(e.abre)}` : ""}</div>`;
    }
    if (S.demo) ban = `<div class="banner warn">${isEn() ? "Sample view: your order is sent by WhatsApp." : "Vista de muestra: su pedido se envía por WhatsApp."}</div>` + ban;
    $("#stateBanner").innerHTML = ban;
    horario();
  }

  function horario() {
    const H = S.cfg.horario || {}, today = LD.bogota().getUTCDay();
    const order = [1, 2, 3, 4, 5, 6, 0];
    $("#hours").innerHTML = order.map((d) => {
      const h = H[d] || {};
      const v = h.cerrado ? t("closedDay") : `${LD.hora12(h.abre)} – ${LD.hora12(h.cierra)}`;
      const cl = d === today ? ' class="today"' : "";
      return `<span${cl}>${t("days")[d]}</span><span${cl}>${v}</span>`;
    }).join("");
  }

  /* ---------- catálogo ---------- */
  function chips() {
    const cats = S.cfg.categorias.filter((c) => S.products.some((p) => p.categoria === c));
    const extra = [...new Set(S.products.map((p) => p.categoria))].filter((c) => !cats.includes(c));
    const all = [...cats, ...extra];
    $("#chips").innerHTML = [`<button class="chip ${!S.cat ? "on" : ""}" data-c="">${t("all")}</button>`, ...all.map((c) => `<button class="chip ${S.cat === c ? "on" : ""}" data-c="${LD.esc(c)}">${LD.esc(c)}</button>`)].join("");
    $("#chips").querySelectorAll(".chip").forEach((b) => (b.onclick = () => { S.cat = b.dataset.c; chips(); grid(); }));
  }

  function card(p, i) {
    const n = S.cart[p.id] || 0;
    const tags = [];
    if (p.agotado) tags.push(`<span class="tag">${t("soldOut")}</span>`);
    else if (p.precioAntes > p.precio) tags.push(`<span class="tag">-${Math.round((1 - p.precio / p.precioAntes) * 100)}%</span>`);
    else if (p.destacado) tags.push(`<span class="tag gold">Top</span>`);
    const action = p.agotado
      ? `<button class="btn dark" disabled>${t("soldOut")}</button>`
      : n
        ? `<div class="qty"><button data-a="-" data-id="${p.id}">−</button><span>${n}</span><button data-a="+" data-id="${p.id}">+</button></div>`
        : `<button class="btn" data-a="+" data-id="${p.id}">${t("add")}</button>`;
    return `<article class="card ${p.agotado ? "out" : ""}" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <div class="ph"><img loading="lazy" src="${LD.esc(LD.imgUrl(p.img, catImg()))}" alt="${LD.esc(p.nombre)}" onerror="this.src='${catImg()}'">${tags.join("")}</div>
      <div class="body">
        <h3>${LD.esc(p.nombre)}</h3>
        <div class="pres">${LD.esc(p.presentacion || "")}${p.retornable ? ` · ${t("returnable")}` : ""}</div>
        <div class="price">${LD.money(p.precio)}${p.precioAntes > p.precio ? `<s>${LD.money(p.precioAntes)}</s>` : ""}</div>
        ${action}
      </div></article>`;
  }

  function grid() {
    const q = S.q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const list = S.products.filter((p) => (!S.cat || p.categoria === S.cat) && (!q || norm(p.nombre + " " + p.presentacion + " " + p.categoria + " " + (p.codigo || "")).includes(q)));
    list.sort((a, b) => (a.agotado - b.agotado) || (b.destacado - a.destacado));
    const showFeat = !S.cat && !q;
    const feat = S.products.filter((p) => p.destacado && !p.agotado);
    $("#featuredWrap").classList.toggle("hidden", !showFeat || !feat.length);
    $("#featured").innerHTML = feat.map(card).join("");
    $("#catTitle").textContent = S.cat || (q ? `"${S.q}"` : t("all"));
    $("#grid").innerHTML = list.map(card).join("");
    $("#nothing").classList.toggle("hidden", list.length > 0);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const id = b.dataset.id, p = prod(id);
    if (!p) return;
    if (b.dataset.a === "+") {
      if ((S.cart[id] || 0) >= p.stock) return LD.toast(`${p.nombre}: max ${p.stock}`, "bad");
      S.cart[id] = (S.cart[id] || 0) + 1;
      if (S.cart[id] === 1) LD.toast(`${t("addedToCart")}: ${p.nombre}`, "ok");
    } else if (b.dataset.a === "-") {
      S.cart[id] = (S.cart[id] || 0) - 1;
      if (S.cart[id] <= 0) delete S.cart[id];
    } else if (b.dataset.a === "x") delete S.cart[id];
    saveCart(); grid(); cart();
    const c = $("#cartCount"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
  });

  /* ---------- carrito ---------- */
  function lines() {
    return Object.entries(S.cart).map(([id, cant]) => ({ p: prod(id), cant })).filter((x) => x.p && !x.p.agotado);
  }
  function calc() {
    const subtotal = lines().reduce((s, x) => s + x.p.precio * x.cant, 0);
    const d = S.cfg.domicilio;
    let dom = { valor: 0 };
    if (S.entrega === "domicilio") {
      if (d.gratisDesde > 0 && subtotal >= d.gratisDesde) dom = { valor: 0, gratis: true };
      else if (!S.gps) dom = { valor: d.base, confirmar: true };
      else {
        const km = LD.km(d, S.gps);
        if (d.radioKm > 0 && km > d.radioKm) dom = { valor: null, fuera: true, km };
        else dom = { valor: Math.ceil((d.base + Math.max(0, km - d.kmIncluidos) * d.porKm) / (d.redondeo || 500)) * (d.redondeo || 500), km };
      }
    }
    return { subtotal, dom, total: subtotal + (dom.valor || 0) };
  }

  function cart() {
    const ls = lines();
    const n = ls.reduce((s, x) => s + x.cant, 0);
    $("#cartCount").textContent = n;
    $("#fabCount").textContent = n;
    $("#fab").classList.toggle("has", n > 0);
    $("#cartLines").innerHTML = ls.length
      ? ls.map(({ p, cant }) => `<div class="line"><img src="${LD.esc(LD.imgUrl(p.img, catImg()))}" alt=""><div class="info"><b>${LD.esc(p.nombre)}</b><span class="small muted">${LD.esc(p.presentacion || "")} · ${LD.money(p.precio)}</span>
          <div class="qty" style="max-width:150px"><button data-a="-" data-id="${p.id}">−</button><span>${cant}</span><button data-a="+" data-id="${p.id}">+</button></div></div><b>${LD.money(p.precio * cant)}</b></div>`).join("")
      : `<p class="muted">${t("emptyCart")}</p>`;
    const c = calc(), d = S.cfg.domicilio;
    $("#sSub").textContent = LD.money(c.subtotal);
    $("#sDomRow").classList.toggle("hidden", S.entrega !== "domicilio");
    $("#sDom").textContent = c.dom.fuera ? t("outOfZone") : c.dom.gratis ? t("free") : c.dom.confirmar ? `${LD.money(c.dom.valor)} · ${t("toConfirm")}` : LD.money(c.dom.valor);
    $("#sTot").textContent = LD.money(c.total);
    $("#fabTotal").textContent = LD.money(c.total);
    $("#domRules").textContent = S.entrega === "domicilio" ? `${t("minOrder")}: ${LD.money(d.pedidoMinimo)}${d.gratisDesde > 0 ? ` · ${t("freeFrom")} ${LD.money(d.gratisDesde)}` : ""}` : "";
    $("#goCheckout").disabled = !ls.length;
  }

  const openCart = () => { $("#drawer").classList.add("show"); $("#overlay").classList.add("show"); };
  const closeCart = () => { $("#drawer").classList.remove("show"); $("#overlay").classList.remove("show"); };

  function checkoutUI() {
    $("#checkout").classList.remove("hidden");
    $("#goCheckout").classList.add("hidden");
    $("#sendOrder").classList.remove("hidden");
    const me = JSON.parse(localStorage.getItem("ld_me") || "{}");
    ["Nombre", "Tel", "Dir", "Barrio", "Ref"].forEach((k) => { if (me[k] && !$("#f" + k).value) $("#f" + k).value = me[k]; });
    $("#fPago").innerHTML = (S.cfg.pagos || ["Efectivo"]).map((p) => `<option>${LD.esc(p)}</option>`).join("");
    pagoUI();
    $(".drawer .content").scrollTo({ top: 9999, behavior: "smooth" });
  }
  function pagoUI() {
    const p = $("#fPago").value;
    $("#pagaConWrap").classList.toggle("hidden", p !== "Efectivo");
    const n = S.cfg.nequi;
    $("#nequiInfo").classList.toggle("hidden", !(n && /nequi|daviplata|transfer/i.test(p)));
    $("#nequiInfo").textContent = n ? `${p}: ${n}` : "";
  }

  async function usarGPS() {
    $("#gpsInfo").textContent = t("gpsWait");
    try {
      S.gps = await LD.getGPS();
      const d = LD.km(S.cfg.domicilio, S.gps);
      $("#gpsInfo").innerHTML = `<b>${t("gpsOk")}</b> · ${d.toFixed(1)} km ${t("gpsFrom")} · ${t("precision")} ${S.gps.precision} m`;
      const m = $("#gpsMap");
      m.src = LD.mapEmbed(S.gps.lat, S.gps.lng, 0.5);
      m.classList.remove("hidden");
      cart();
    } catch (e) { $("#gpsInfo").textContent = e.message; }
  }

  async function enviar() {
    const st = LD.estado(S.cfg);
    if (!st.abierto) return LD.toast(t("storeClosed"), "bad");
    const f = (k) => $("#f" + k).value.trim();
    if (!f("Nombre") || f("Tel").replace(/\D/g, "").length < 7) return LD.toast(t("required"), "bad");
    if (S.entrega === "domicilio" && !f("Dir") && !S.gps) return LD.toast(t("needAddress"), "bad");
    if (!$("#fMayor").checked) return LD.toast(t("mustConfirm"), "bad");
    const c = calc();
    if (c.dom.fuera) return LD.toast(t("outOfZone"), "bad");
    localStorage.setItem("ld_me", JSON.stringify({ Nombre: f("Nombre"), Tel: f("Tel"), Dir: f("Dir"), Barrio: f("Barrio"), Ref: f("Ref") }));
    const btn = $("#sendOrder");
    btn.disabled = true; btn.textContent = t("sending");
    const ls = lines();
    try {
      const r = S.demo ? { id: "WEB-" + Math.random().toString(36).slice(2, 6).toUpperCase(), total: c.total, domicilio: c.dom.valor || 0 } : await LD.api("orders", {
        method: "POST",
        body: {
          nombre: f("Nombre"), tel: f("Tel"), entrega: S.entrega, direccion: f("Dir"), barrio: f("Barrio"), referencia: f("Ref"),
          pago: $("#fPago").value, pagaCon: Number(f("PagaCon")) || 0, nota: f("Nota"), mayorEdad: true, gps: S.entrega === "domicilio" ? S.gps : null,
          items: ls.map((x) => ({ id: x.p.id, cant: x.cant })), lang: getLang(),
        },
      });
      const msg = [
        `${t("hello")} — ${S.cfg.nombre}`,
        `${t("order")}: *${r.id}*`,
        "",
        ...ls.map((x) => `- ${x.cant} x ${x.p.nombre} (${x.p.presentacion || ""}) = ${LD.money(x.p.precio * x.cant)}`),
        "",
        `${t("subtotal")}: ${LD.money(c.subtotal)}`,
        S.entrega === "domicilio" ? `${t("delivery")}: ${r.domicilio ? LD.money(r.domicilio) : t("free")}${!S.gps ? ` (${t("toConfirm")})` : ""}` : `${t("pickup")}`,
        `*${t("total")}: ${LD.money(r.total)}*`,
        "",
        `${t("name")}: ${f("Nombre")}`,
        `${t("phone")}: ${f("Tel")}`,
        S.entrega === "domicilio" ? `${t("address")}: ${f("Dir")} ${f("Barrio") ? "· " + f("Barrio") : ""} ${f("Ref") ? "· " + f("Ref") : ""}` : "",
        S.gps && S.entrega === "domicilio" ? `${t("location")}: ${LD.gmaps(S.gps.lat, S.gps.lng)}` : "",
        `${t("payment")}: ${$("#fPago").value}${Number(f("PagaCon")) ? ` · ${LD.money(f("PagaCon"))}` : ""}`,
        f("Nota") ? `${t("note")}: ${f("Nota")}` : "",
        "",
        `${t("trackTitle")}: ${location.origin}/?pedido=${r.id}`,
      ].filter((x) => x !== "").join("\n");
      S.myOrders.unshift({ id: r.id, fecha: LD.bogota().toISOString().slice(0, 16), total: r.total, items: ls.map((x) => ({ id: x.p.id, cant: x.cant })) });
      S.myOrders = S.myOrders.slice(0, 10);
      localStorage.setItem("ld_orders", JSON.stringify(S.myOrders));
      S.cart = {}; saveCart(); cart(); grid(); closeCart();
      $("#checkout").classList.add("hidden"); $("#goCheckout").classList.remove("hidden"); $("#sendOrder").classList.add("hidden");
      exito(r, LD.wa(S.cfg.whatsapp, msg));
      misPedidos();
    } catch (e) {
      LD.toast(e.message, "bad");
    } finally {
      btn.disabled = false; btn.textContent = t("send");
    }
  }

  function exito(r, waUrl) {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="box"><div class="pic" style="background-image:url('https://images.unsplash.com/photo-1725834387320-ef89e9478abd?fm=jpg&q=70&w=900&auto=format&fit=crop')"></div><div class="in">
      <h2>${t("orderOk")}</h2><p class="muted">${t("orderOkText")}</p>
      <p style="font-size:2rem;font-weight:800;color:var(--gold2);letter-spacing:2px">${r.id}</p>
      <a class="btn green block" href="${waUrl}" target="_blank" rel="noopener">WhatsApp</a>
      <button class="btn ghost block" style="margin-top:8px">${t("trackTitle")}</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("button").onclick = () => { m.remove(); $("#trackCode").value = r.id; seguir(); location.hash = "seguir"; };
    m.querySelector("a").addEventListener("click", () => setTimeout(() => m.remove(), 400));
    setTimeout(() => { try { window.open(waUrl, "_blank"); } catch {} }, 300);
  }

  /* ---------- seguimiento ---------- */
  function misPedidos() {
    $("#myOrders").innerHTML = S.myOrders.length
      ? `<span class="muted">${t("myOrders")}:</span> ` + S.myOrders.slice(0, 5).map((o) => `<button class="chip" data-track="${o.id}">${o.id}</button><button class="chip" data-repeat="${o.id}">${t("repeat")}</button>`).join("")
      : "";
    $("#myOrders").querySelectorAll("[data-track]").forEach((b) => (b.onclick = () => { $("#trackCode").value = b.dataset.track; seguir(); }));
    $("#myOrders").querySelectorAll("[data-repeat]").forEach((b) => (b.onclick = () => {
      const o = S.myOrders.find((x) => x.id === b.dataset.repeat);
      (o.items || []).forEach((it) => { const p = prod(it.id); if (p && !p.agotado) S.cart[it.id] = Math.min(p.stock, it.cant); });
      saveCart(); cart(); grid(); openCart();
    }));
  }

  async function seguir() {
    const id = $("#trackCode").value.trim().toUpperCase();
    if (!id) return;
    clearInterval(S.trackTimer);
    const run = async () => {
      try {
        const o = await LD.api(`orders/${encodeURIComponent(id)}/public`);
        const pasos = o.entrega === "recoger" ? ["nuevo", "confirmado", "entregado"] : ["nuevo", "confirmado", "en camino", "entregado"];
        const idx = pasos.indexOf(o.estado);
        let html = `<div class="card" style="padding:16px;margin-top:14px;animation:none"><div class="row"><b style="font-size:1.2rem">${o.id}</b><span class="pill ${o.estado === "cancelado" ? "off" : "on"}"><i class="dot"></i>${t("st_" + o.estado)}</span><b class="right">${LD.money(o.total)}</b></div>`;
        html += o.estado === "cancelado" ? "" : `<div class="steps">${pasos.map((p, i) => `<div class="${i <= idx ? "done" : ""}">${t("st_" + p)}</div>`).join("")}</div>`;
        if (o.estado === "en camino" && o.track) {
          html += `<p class="small">${t("trackLive")} (${LD.fechaBonita(o.track.fecha, getLang())})</p>`;
          html += `<iframe class="map" style="height:280px" src="${o.gps ? LD.mapEmbedTwo(o.gps, o.track) : LD.mapEmbed(o.track.lat, o.track.lng)}"></iframe>`;
          if (o.gps) html += `<p class="small muted">${LD.km(o.track, o.gps).toFixed(1)} km</p>`;
        }
        html += `</div>`;
        $("#trackResult").innerHTML = html;
        if (["entregado", "cancelado"].includes(o.estado)) clearInterval(S.trackTimer);
      } catch (e) {
        $("#trackResult").innerHTML = `<p class="muted">${LD.esc(e.message)}</p>`;
        clearInterval(S.trackTimer);
      }
    };
    await run();
    S.trackTimer = setInterval(run, 15000);
  }

  /* ---------- eventos ---------- */
  function bind() {
    $("#q").addEventListener("input", (e) => { S.q = e.target.value.trim(); grid(); });
    $("#openCart").onclick = openCart;
    $("#fab").onclick = (e) => { e.preventDefault(); openCart(); };
    $("#closeCart").onclick = closeCart;
    $("#overlay").onclick = closeCart;
    $("#goCheckout").onclick = checkoutUI;
    $("#sendOrder").onclick = enviar;
    $("#gpsBtn").onclick = usarGPS;
    $("#fPago").onchange = pagoUI;
    $("#trackBtn").onclick = seguir;
    $("#trackCode").addEventListener("keydown", (e) => e.key === "Enter" && seguir());
    $("#entregaSeg").querySelectorAll("button").forEach((b) => (b.onclick = () => {
      S.entrega = b.dataset.v;
      $("#entregaSeg").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      $("#domFields").classList.toggle("hidden", S.entrega !== "domicilio");
      cart();
    }));
    document.querySelectorAll(".langBtn").forEach((b) => (b.onclick = () => { setLang(isEn() ? "es" : "en"); applyI18n(); textos(); estado(); chips(); grid(); cart(); misPedidos(); }));
    let deferred;
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; $("#installBtn").classList.remove("hidden"); });
    $("#installBtn").onclick = async () => { if (deferred) { deferred.prompt(); deferred = null; $("#installBtn").classList.add("hidden"); } };
  }

  async function load() {
    try {
      const d = await LD.api("catalog", { token: "" });
      S.cfg = d.config; S.products = d.products;
      localStorage.setItem("ld_catalog", JSON.stringify(d));
    } catch (e) {
      let cache = JSON.parse(localStorage.getItem("ld_catalog") || "null");
      if (!cache) {
        // Sin servidor (por ejemplo en GitHub Pages): catálogo de muestra y pedidos solo por WhatsApp
        try { cache = await (await fetch("data/catalogo-demo.json")).json(); S.demo = true; } catch { LD.toast(e.message, "bad"); return; }
      }
      S.cfg = cache.config; S.products = cache.products;
    }
    for (const id of Object.keys(S.cart)) if (!prod(id)) delete S.cart[id];
    textos(); hero(); estado(); chips(); grid(); cart(); misPedidos();
  }

  applyI18n();
  ageGate();
  bind();
  load().then(() => {
    const p = new URLSearchParams(location.search).get("pedido");
    if (p) { $("#trackCode").value = p; seguir(); setTimeout(() => $("#seguir").scrollIntoView({ behavior: "smooth" }), 400); }
  });
  setInterval(() => S.cfg && estado(), 60000);
  setInterval(() => { if (document.visibilityState === "visible") load(); }, 180000);
  LD.registerSW();
})();
