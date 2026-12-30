# AuctionX frontend

The AuctionX web application is built with React, React Router, and Vite.

## Run locally

From this directory:

```powershell
npm install
npm run dev
```

The development server starts at `http://localhost:5173`. The API defaults to
`http://localhost:5000`; copy `.env.example` to `.env` and set `VITE_API_URL`
to override the API origin.

## Available screens

- Public landing page and searchable auction catalogue
- Auction details with bid forms adapted to traditional, reverse, and sealed
  auction rules
- Buyer dashboard with active offers, win notifications, and a bid-history
  timeline/chart
- Seller dashboard with inventory editing, stock levels, active auctions, and
  sales summaries
- Seller listing form with pricing, schedule, image, inventory, and auction
  format fields

## Checks

```powershell
npm run build
npm run lint
```

See the repository [README](../README.md) for backend setup, the full demo
account list and review walkthrough, auction rules, and deployment
configuration.
