# Licorera al Día

App (PWA) para licoreras de **Vibras Positivas HM**: tienda con domicilios por GPS, caja con escáner de código de barras, inventario, envases, clientes con puntos e informes. Los datos del administrador se guardan en **Netlify Blobs** por medio de **Netlify Functions**.

## Partes

| Página | Para quién | Qué hace |
|---|---|---|
| `/` | Clientes | Verificación de mayoría de edad, catálogo con fotos, combos, carrito, domicilio con GPS y tarifa por kilómetros, pedido por WhatsApp, seguimiento del pedido en el mapa, español e inglés |
| `/admin.html` | Dueño y domiciliario | Pedidos con aviso sonoro, caja con escáner, productos, inventario, envases, clientes, informes, domicilios con GPS en vivo y ajustes |

## Publicar en Netlify

1. En Netlify: **Add new site → Import from GitHub → haroldco45/licorera-al-dia**.
2. No hay que poner comando de compilación. Netlify lee el `netlify.toml`, instala `@netlify/blobs` y publica la función `/api/*`.
3. Abra `/admin.html`. La primera vez pide **crear la clave del administrador**.
4. En **Ajustes**: nombre, WhatsApp, horario según el decreto municipal vigente, ley seca, ubicación del local con el GPS (estando en el local) y tarifas de domicilio.

## Escáner de código de barras

- Usa la cámara del celular (lector nativo del navegador y, si no existe, ZXing).
- También funciona con lector USB o Bluetooth: escanee dentro del buscador de la caja.
- Al crear un producto, busca el nombre y la foto en la base mundial abierta Open Food Facts.
- Sirve para vender en la caja, crear productos, entrada de mercancía y conteo físico.

## GPS

- El cliente comparte su ubicación: la app calcula la distancia al local, el valor del domicilio y si está dentro de la zona.
- El dueño abre la ubicación del cliente en Google Maps o Waze.
- El domiciliario entra con su propia clave, toca **Salir con este pedido** y el cliente ve en el mapa por dónde va.

## Datos (Netlify Blobs)

Almacén `licorera`: `config`, `products`, `clientes`, `envases`, `auth`, `orders/AAAA-MM-DD/…`, `sales/AAAA-MM-DD/…`, `moves/AAAA-MM-DD/…`, `track/…`. Fotos en el almacén `licorera-img`. Desde Ajustes se descarga y restaura una copia de seguridad.

Hora: siempre la de Colombia (America/Bogota, UTC-5).

---
Hecho por Vibras Positivas HM · Caucasia, Antioquia
