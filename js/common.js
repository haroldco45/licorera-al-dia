// Utilidades compartidas — Licorera al Día (Vibras Positivas HM)
const LD = (() => {
  const money = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Hora real de Colombia (America/Bogota, UTC-5)
  const bogota = (d = new Date()) => new Date(d.getTime() - 5 * 3600 * 1000);
  const hoy = () => bogota().toISOString().slice(0, 10);
  const diasAtras = (n) => bogota(new Date(Date.now() - n * 86400000)).toISOString().slice(0, 10);
  const fechaBonita = (iso, lang = "es") => {
    if (!iso) return "";
    const d = new Date(iso.length <= 10 ? iso + "T12:00:00Z" : iso + ":00Z");
    return d.toLocaleString(lang === "en" ? "en-US" : "es-CO", { timeZone: "UTC", day: "numeric", month: "short", hour: iso.length > 10 ? "numeric" : undefined, minute: iso.length > 10 ? "2-digit" : undefined });
  };
  const hora12 = (hm) => {
    if (!hm) return "";
    let [h, m] = hm.split(":").map(Number);
    const ap = h >= 12 ? "p. m." : "a. m.";
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, "0")} ${ap}`;
  };
  const km = (a, b) => {
    const R = 6371, r = (x) => (x * Math.PI) / 180;
    const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const mapEmbed = (lat, lng, zoomKm = 0.6) => {
    const d = zoomKm / 111;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
  };
  const mapEmbedTwo = (a, b) => {
    const pad = 0.004;
    const minLat = Math.min(a.lat, b.lat) - pad, maxLat = Math.max(a.lat, b.lat) + pad;
    const minLng = Math.min(a.lng, b.lng) - pad, maxLng = Math.max(a.lng, b.lng) + pad;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng},${minLat},${maxLng},${maxLat}&layer=mapnik&marker=${b.lat},${b.lng}`;
  };
  const gmaps = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const gdir = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
  const waze = (lat, lng) => `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
  const wa = (tel, text) => `https://wa.me/${String(tel).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
  const telCO = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length === 10 ? "57" + d : d; };

  const getGPS = (opts = {}) =>
    new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error("Este equipo no tiene GPS disponible."));
      navigator.geolocation.getCurrentPosition(
        (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) }),
        (e) => rej(new Error(e.code === 1 ? "Permiso de ubicación denegado. Actívelo en el navegador." : "No se pudo obtener la ubicación. Intente al aire libre.")),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000, ...opts }
      );
    });

  async function api(path, { method = "GET", body, token } = {}) {
    const headers = { "content-type": "application/json" };
    const t = token ?? localStorage.getItem("ld_token");
    if (t) headers.authorization = "Bearer " + t;
    const r = await fetch("/api/" + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(data.error || "Error de conexión"); e.status = r.status; throw e; }
    return data;
  }

  const imgUrl = (src, fallback) => {
    if (!src) return fallback || "";
    if (src.startsWith("blob:")) return "/api/img/" + src.slice(5);
    return src;
  };

  function toast(msg, tipo = "") {
    let box = document.getElementById("toasts");
    if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
    const el = document.createElement("div");
    el.className = "toast " + tipo;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.classList.add("out"), 3200);
    setTimeout(() => el.remove(), 3700);
  }

  function beep(freq = 880, ms = 120) {
    try {
      const ctx = (beep.ctx ||= new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = freq; o.type = "sine";
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + ms / 1000);
    } catch {}
  }

  async function resizeImage(file, max = 900, q = 0.82) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return c.toDataURL("image/jpeg", q);
  }

  function downloadFile(name, content, type = "application/json") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Estado de la tienda calculado en el navegador (misma lógica que el servidor)
  function estado(cfg, when = new Date()) {
    const b = bogota(when);
    const local = b.toISOString().slice(0, 16);
    const hm = local.slice(11, 16);
    const dow = b.getUTCDay();
    for (const ls of cfg.leySeca || []) if (ls.desde && ls.hasta && local >= ls.desde && local <= ls.hasta) return { abierto: false, motivo: "leySeca", detalle: ls.motivo, hasta: ls.hasta };
    if (cfg.cerradoManual) return { abierto: false, motivo: "manual" };
    const H = cfg.horario || {}, hoy = H[dow], ayer = H[(dow + 6) % 7];
    if (ayer && !ayer.cerrado && ayer.cierra <= ayer.abre && hm < ayer.cierra) return { abierto: true, cierra: ayer.cierra };
    if (hoy && !hoy.cerrado) {
      const cruza = hoy.cierra <= hoy.abre;
      if (cruza ? hm >= hoy.abre : hm >= hoy.abre && hm < hoy.cierra) return { abierto: true, cierra: hoy.cierra };
    }
    return { abierto: false, motivo: "horario", abre: hoy && !hoy.cerrado ? hoy.abre : null };
  }

  function registerSW() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  return { money, esc, bogota, hoy, diasAtras, fechaBonita, hora12, km, mapEmbed, mapEmbedTwo, gmaps, gdir, waze, wa, telCO, getGPS, api, imgUrl, toast, beep, resizeImage, downloadFile, estado, registerSW };
})();
