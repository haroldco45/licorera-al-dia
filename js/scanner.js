// Escáner de código de barras con la cámara — Licorera al Día
// Usa el lector nativo del navegador (BarcodeDetector) y, si no existe, ZXing.
const Scanner = (() => {
  let stream = null, running = false, zxReader = null, overlay = null;
  const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"];

  function loadZXing() {
    if (window.ZXing) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
      s.onload = res; s.onerror = () => rej(new Error("No se pudo cargar el lector de códigos."));
      document.head.appendChild(s);
    });
  }

  function close() {
    running = false;
    try { zxReader?.reset(); } catch {}
    zxReader = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    overlay?.remove();
    overlay = null;
  }

  /**
   * open({ title, continuous, onCode(code) -> string|void })
   * continuous: sigue escaneando (caja); si no, se cierra al primer código.
   */
  async function open({ title = "Escanee el código de barras", continuous = false, onCode }) {
    close();
    overlay = document.createElement("div");
    overlay.className = "scanner";
    overlay.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="frame"></div>
      <div class="top"><b class="grow">${title}</b><button class="btn sm dark" data-torch>Linterna</button><button class="btn sm red" data-close>Cerrar</button></div>
      <div class="bar">
        <div class="last" data-last>Apunte la cámara al código de barras</div>
        <div class="row"><input data-manual placeholder="O escriba el código" inputmode="numeric" class="grow" style="background:#000c"><button class="btn sm" data-ok>Usar</button></div>
      </div>`;
    document.body.appendChild(overlay);
    const video = overlay.querySelector("video");
    const last = overlay.querySelector("[data-last]");
    overlay.querySelector("[data-close]").onclick = close;
    const manual = overlay.querySelector("[data-manual]");
    const useManual = () => { const v = manual.value.trim(); if (v) { manual.value = ""; hit(v); } };
    overlay.querySelector("[data-ok]").onclick = useManual;
    manual.addEventListener("keydown", (e) => e.key === "Enter" && useManual());

    let lastCode = "", lastTime = 0;
    function hit(code) {
      const now = Date.now();
      if (code === lastCode && now - lastTime < 1800) return;
      lastCode = code; lastTime = now;
      LD.beep(1200, 90);
      navigator.vibrate?.(80);
      const msg = onCode?.(code);
      last.textContent = msg || `Código: ${code}`;
      if (!continuous) close();
    }

    running = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      last.textContent = "No se pudo abrir la cámara. Dé permiso de cámara o escriba el código abajo.";
      return;
    }
    video.srcObject = stream;
    await video.play().catch(() => {});

    const track = stream.getVideoTracks()[0];
    const torchBtn = overlay.querySelector("[data-torch]");
    let torch = false;
    const caps = track.getCapabilities?.() || {};
    if (!caps.torch) torchBtn.classList.add("hidden");
    torchBtn.onclick = async () => { torch = !torch; try { await track.applyConstraints({ advanced: [{ torch }] }); } catch {} };

    let native = null;
    if ("BarcodeDetector" in window) {
      try {
        const sup = await BarcodeDetector.getSupportedFormats();
        native = new BarcodeDetector({ formats: FORMATS.filter((f) => sup.includes(f)) });
      } catch { native = null; }
    }

    if (native) {
      const loop = async () => {
        if (!running) return;
        try {
          if (video.readyState >= 2) {
            const codes = await native.detect(video);
            if (codes.length) hit(codes[0].rawValue);
          }
        } catch {}
        if (running) setTimeout(loop, 160);
      };
      loop();
    } else {
      try {
        await loadZXing();
        const hints = new Map();
        hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
        zxReader = new ZXing.BrowserMultiFormatReader(hints, 200);
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
        zxReader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (res) => {
          if (res && running) hit(res.getText());
        });
      } catch (e) {
        last.textContent = e.message + " Escriba el código abajo.";
      }
    }
  }

  // Busca nombre y foto del producto en Open Food Facts (base mundial abierta)
  async function lookup(code) {
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_es,brands,quantity,image_front_url,image_url,categories`);
      const d = await r.json();
      if (d.status !== 1 || !d.product) return null;
      const p = d.product;
      return {
        nombre: [p.product_name_es || p.product_name, p.brands?.split(",")[0]].filter(Boolean).join(" — "),
        presentacion: p.quantity || "",
        img: p.image_front_url || p.image_url || "",
      };
    } catch { return null; }
  }

  return { open, close, lookup };
})();
