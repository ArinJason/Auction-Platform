# Auction Platform

A local-development auction platform with a React/Vite frontend and an Express,
MongoDB, and Mongoose backend.

## Features

- Buyer and seller registration and login
- Traditional auctions (offers meet or exceed the opening price and outbid the current high)
- Reverse auctions (offers start at or below the opening ceiling; the lowest offer wins)
- Sealed auctions (one private offer per buyer; competing offers are never shown publicly)
- Buyer dashboard with a chronological bid log and bid-progression chart
- Seller inventory management with product create, read, update, delete, and stock tracking
- Auction listing, bidding, and seller auction management
- Auction winner selection when an auction is ended or reaches its end time
- Optional auction-win email notifications through Brevo's transactional email API
- Server-side validation for bid amounts, auction timing, auction ownership, and inventory

## Requirements

- Node.js and npm
- MongoDB, either local or hosted

## Setup

1. Configure the backend environment:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Set `MONGO_URI` to your MongoDB connection string, replace `JWT_SECRET`
   with a private, randomly generated value, and set `FRONTEND_URL` to
   `http://localhost:5173`.

2. Install and start the backend:

   ```powershell
   cd backend
   npm install
   npm start
   ```

   The API listens on port `5000` by default.

   To populate a local MongoDB database with review content, run this from
   `backend` in a separate terminal:

   ```powershell
   node scripts\seedDemoData.js
   ```

   The seed includes twenty listings (ten per seller), examples of all three
   auction formats with public Unsplash image links, competing offers,
   completed sale history, five buyers, and two sellers. Every buyer has bid
   activity. The command refuses non-local MongoDB hosts and prints credentials
   only for accounts it creates.
   Rerunning it preserves existing demo-account passwords.

3. In a second terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   The frontend uses the API at `http://localhost:5000/api` by default.
   `frontend/.env.example` documents the optional `VITE_API_URL` override.

Demo listing photos are served from Unsplash URLs, so the interface needs an
internet connection to display them. Sellers can provide their own public
image URLs when creating or editing listings.

## Demo accounts and review walkthrough

The local seed creates these seven demo accounts. The `.local` email addresses
are placeholders and cannot receive email.

| Role | Demo account | Login email |
| --- | --- | --- |
| Seller | AuctionX Demo Seller | `demo-seller@auctionx.local` |
| Seller | AuctionX Demo Seller Two | `demo-seller-2@auctionx.local` |
| Buyer | AuctionX Demo Buyer | `demo-buyer@auctionx.local` |
| Buyer | AuctionX Collector | `demo-collector@auctionx.local` |
| Buyer | AuctionX Demo Buyer Three | `demo-buyer-3@auctionx.local` |
| Buyer | AuctionX Demo Buyer Four | `demo-buyer-4@auctionx.local` |
| Buyer | AuctionX Demo Buyer Five | `demo-buyer-5@auctionx.local` |

For the already-seeded local demo database, all seven accounts use the password
`12345678`. This is an intentionally public, disposable demo credential; never
use it for a deployed service. When seeding a fresh database, the script
generates a random password for each newly created account and prints it in the
seed command output. Save those credentials privately. Rerunning the seed
preserves passwords already set on existing accounts. The seed refuses
non-local MongoDB hosts.

### Try the seller experience

1. Sign in with either seller email and its local demo password.
2. Open the seller dashboard to review that seller's ten seeded listings,
   inventory quantities, auction status, and sales summary.
3. Open a listing to edit its details or image URL, or create a new listing
   with an Unsplash or other public image URL.
4. Sellers can manage only their own products. A product with bid history
   cannot be deleted.

### Try the buyer experience

1. Sign in with any of the five buyer emails above. Each buyer has seeded bid
   activity.
2. Browse active auctions and open a listing to review its image, opening
   amount, current activity, and auction format.
3. For a traditional auction, submit an amount at least equal to the opening
   price; after the first bid, meet the current bid plus the listed increment.
4. For a reverse auction, start at or below the opening ceiling; later offers
   must undercut the current lowest offer by the required increment.
5. For a sealed auction, submit one private offer. Competing offers and their
   amounts stay hidden.
6. Visit the buyer dashboard to review the bid timeline and progression chart,
   active offers, and any won auctions. The seed includes a completed auction
   so the win-history view has an example.

## Email notifications

The backend sends an auction-win notification using Brevo when a winning bid is
selected. Configure `BREVO_API_KEY` and a verified `BREVO_SENDER_EMAIL` in
`backend/.env` or the deployment environment. `BREVO_SENDER_NAME` is optional.
Email delivery is skipped with a server warning if Brevo is not configured;
auction closing is not blocked by an email-provider failure. Never commit API
keys or local `.env` files.

## Auction and inventory rules

- Traditional first bids must be at least the opening price; later bids must
  exceed the current high by the configured increment.
- Reverse first bids cannot exceed the opening ceiling; later bids must
  undercut the current low by the configured increment. The lowest offer wins.
- Sealed auctions accept one offer per buyer. Offers and offer amounts are not
  exposed by public auction or bid-history endpoints.
- Only buyers can bid, sellers cannot bid on their own listings, and bids must
  be positive finite amounts placed while the auction is active.
- Sellers can update inventory they own. Products with bid history cannot be
  deleted; unbid auctions are removed with their product.

## Deploy with Netlify and Render

The repository includes `netlify.toml` and `render.yaml` for deployment from
GitHub. Push the repository to GitHub, then:

1. In Render, create a Blueprint from the repository and apply `render.yaml`.
   Set `MONGO_URI` to your hosted MongoDB connection string. Render generates
   `JWT_SECRET`; keep it private.
2. After Render deploys, copy the backend service URL, such as
   `https://auction-platform-api.onrender.com`.
3. In Netlify, import the same GitHub repository. Netlify reads `netlify.toml`
   and builds the `frontend` directory. Set the `VITE_API_URL` environment
   variable to the Render backend URL (without `/api`), then deploy.
4. Copy the Netlify site URL and set Render's `FRONTEND_URL` environment
   variable to that exact origin (for example, `https://your-site.netlify.app`).
   If using more than one frontend origin, separate the origins with commas.
   Redeploy the Render service after changing environment variables.

Keep credentials in Render environment settings, Netlify build settings, or
ignored local `.env` files—never commit them to GitHub. MongoDB Atlas must also
allow connections from the deployed backend; configure its Network Access
rules for your deployment.

Render's local filesystem is ephemeral, so files written to `backend/uploads`
may not persist across deploys or restarts. Use persistent storage or an
external object-storage service if the application needs durable uploads.

## Validation

From `frontend`, run `npm run build` to create a production build and
`npm run lint` to run ESLint.

## Environment and credentials

Never commit `.env` files, tokens, database credentials, or private keys.
`backend/.env.example` contains placeholders only. Configure deployment
secrets through the hosting provider's environment settings.
