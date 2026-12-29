# Bakery Website

Online store for a handmade bakery (cakes, cookies, namkeen, breads) with a "Build Your Own Cake" designer.

| Folder | What it is | URL (development) |
| --- | --- | --- |
| `backend/` | Express API, admin panel (EJS views), Swagger docs | http://localhost:5000 |
| `frontend/` | Next.js storefront (App Router, TypeScript, Tailwind, Zustand) | http://localhost:3000 |

## Run it

Two terminals:

```bash
cd backend
npm install
npm run dev        # API + admin on :5000
```

```bash
cd frontend
npm install
npm run dev        # website on :3000
```

- Website: http://localhost:3000
- Admin panel: http://localhost:5000/admin (login with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`)
- API docs (Swagger): http://localhost:5000/api/docs

On the first start the backend creates the admin user and sample content (products, cake options, landing page sections, blog posts). Everything is editable from the admin panel.

### Configuration

- `backend/.env` - copy from `.env.example`. If `MONGO_URI` is empty in development, an embedded MongoDB is started automatically and its data is kept in `backend/.data`.
- `frontend/.env.local` - copy from `.env.example` (`NEXT_PUBLIC_API_URL` points at the backend).
- Razorpay keys, SMTP (email), Cloudinary keys, colours, delivery slots, urgent-order rules and all texts are set in **Admin > Settings**, not in env files.

### Production

```bash
cd backend && NODE_ENV=production npm start
cd frontend && npm run build && npm start     # the backend must be running during the build
```

Set `MONGO_URI`, `JWT_SECRET`, `SESSION_SECRET`, `APP_URL` and `CLIENT_URL` in the backend environment, and `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_SITE_URL` for the frontend. Serve both over HTTPS.

## Backend structure (`backend/src`)

```
config/        env, database connection, Swagger setup
models/        Mongoose models
services/      business logic: pricing, orders, Razorpay, notifications, media, settings
  storage/     image storage drivers (local, cloudinary) - add a new file to support another provider
api/           public REST API: routes.js, validators.js (zod), controllers/
admin/         admin panel: routes.js, controllers/, resources.js (CRUD screens described as data),
               settings.fields.js (settings screens), form.js (form builder)
views/admin/   EJS templates
docs/          OpenAPI YAML used by Swagger
seed/          first-run sample data
public/admin/  admin CSS and JS      public/uploads/  locally stored images
```

Adding a simple admin screen = adding an entry to `admin/resources.js`.

## Frontend structure (`frontend/src`)

```
lib/api-client.ts   the only place that calls fetch (base URL, auth header, error handling)
services/           one service per API area; all of them use the API client
server/queries.ts   cached reads for Server Components (`use cache`, refreshed about every minute)
store/              Zustand stores: cart, auth, UI/preferences
types/              API types
components/         layout, home (landing sections), product, cake (builder + SVG preview),
                    cart, checkout, order, account, ui
app/                routes
```

## How the main features work

- **Landing page** - a list of sections (hero, categories, product rows, offer banner, story, testimonials, blog, gallery, custom HTML). Admin > Landing Page: add, edit, drag to reorder, switch on/off.
- **Cake preview** - the builder shows an interactive 3D cake (three.js, `frontend/src/lib/cake-scene.ts`): drag to rotate, with a cut slice showing sponge and filling. Shapes use the option's preview code (round / square / heart), toppings use theirs (cherries, strawberries, sprinkles, chocochips, drip, flowers, macarons, candles), and a frosting option can set matte / smooth / glossy. Browsers without WebGL get the flat illustration instead.
- **Build your own cake** - options and charges live in Admin > Cake Builder Options. Price = each option (fixed, or per-kg rate x weight) + design fee (+ reference photo fee). The browser shows a live preview and estimate; the server recalculates the price before it goes into the cart and again at checkout. A cake with a reference photo waits for the shop to confirm the price before payment.
- **Delivery** - only to pincodes listed in Admin > Delivery Pincodes (each with its own charge, minimum order and free-delivery limit). Other customers are offered pickup from the shop.
- **Urgent orders** - Admin > Settings > Urgent Orders: charge (fixed or %), fastest delivery time, accepted hours, daily limit, terms. Each product can allow or disallow urgent orders.
- **Payments** - Razorpay (keys in Admin > Settings > Payment; verified on the server by signature, plus a webhook at `/api/v1/payments/webhook`) and cash on delivery.
- **Images** - Admin > Media Library. Stored on the server by default; switch to Cloudinary in Admin > Settings > Image Storage. Uploads are resized and converted to WebP.
- **Notifications** - in-app (live bell with sound in the admin panel, notification list in the customer account) and email through your SMTP account. Wording of every message is editable in Admin > Message Templates; every send is recorded in Admin > Email Log.
- **Admin roles** - Owner (everything), Manager (orders, products, delivery), Content (landing page, blog, photos).

## Not built yet

SMS / WhatsApp notifications, browser push, photo-print cakes, gift hampers, occasion reminders, abandoned-cart reminders, PWA install, multiple branches.
# cake-delivery-application
# cake-delivery-application
