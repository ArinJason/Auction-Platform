const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const Product = require('../models/Product');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');

const unsplashImage = (photo) =>
  `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1200&q=85`;

const demoUsers = [
  { name: 'AuctionX Demo Seller', email: 'demo-seller@auctionx.local', role: 'seller' },
  { name: 'AuctionX Demo Seller Two', email: 'demo-seller-2@auctionx.local', role: 'seller' },
  { name: 'AuctionX Demo Buyer', email: 'demo-buyer@auctionx.local', role: 'buyer' },
  { name: 'AuctionX Collector', email: 'demo-collector@auctionx.local', role: 'buyer' },
  { name: 'AuctionX Demo Buyer Three', email: 'demo-buyer-3@auctionx.local', role: 'buyer' },
  { name: 'AuctionX Demo Buyer Four', email: 'demo-buyer-4@auctionx.local', role: 'buyer' },
  { name: 'AuctionX Demo Buyer Five', email: 'demo-buyer-5@auctionx.local', role: 'buyer' },
];

const listings = [
  {
    title: 'Demo · Vintage 35mm Film Camera',
    imageUrl: unsplashImage('photo-1516035069371-29a1b244cc32'),
    category: 'Collectibles',
    condition: 'Good',
    description: 'A beautifully preserved classic film camera, cleaned and ready for its next collector.',
    auctionType: 'traditional',
    startingBid: 5000,
    bidIncrement: 250,
    offerAmounts: [5500, 6250],
    offerUsers: [0, 1],
    endInDays: 3,
    featured: true,
  },
  {
    title: 'Demo · Studio Wireless Headphones',
    imageUrl: unsplashImage('photo-1505740420928-5e560c06d30e'),
    category: 'Electronics',
    condition: 'Like new',
    description: 'Comfortable over-ear headphones with detailed sound and a long-lasting battery.',
    auctionType: 'reverse',
    startingBid: 8000,
    bidIncrement: 500,
    offerAmounts: [7500, 7000],
    offerUsers: [1, 0],
    endInDays: 4,
  },
  {
    title: 'Demo · Heritage Automatic Watch',
    imageUrl: unsplashImage('photo-1523275335684-37898b6baf30'),
    category: 'Fashion',
    condition: 'Good',
    description: 'An elegant automatic timepiece offered through private, sealed bids.',
    auctionType: 'sealed',
    startingBid: 12000,
    bidIncrement: 500,
    offerAmounts: [14800, 13750],
    offerUsers: [1, 0],
    endInDays: 2,
  },
  {
    title: 'Demo · Mid-century Table Lamp',
    imageUrl: unsplashImage('photo-1507473885765-e6ed057f782c'),
    category: 'Home',
    condition: 'Fair',
    description: 'A warm mid-century accent lamp with a timeless silhouette.',
    auctionType: 'traditional',
    startingBid: 2400,
    bidIncrement: 100,
    offerAmounts: [2600],
    offerUsers: [0],
    endInDays: -1,
    closed: true,
    winningUser: 0,
  },
  {
    title: 'Demo · Artisan Ceramic Vase',
    imageUrl: unsplashImage('photo-1578500494198-246f612d3b3d'),
    category: 'Home',
    condition: 'New',
    description: 'A hand-finished ceramic vase from a small independent studio.',
    auctionType: 'traditional',
    startingBid: 3200,
    bidIncrement: 100,
    offerAmounts: [3600, 3900],
    offerUsers: [2, 3],
    endInDays: 3,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Designer Desk Chair',
    imageUrl: unsplashImage('photo-1503602642458-232111445657'),
    category: 'Home',
    condition: 'Good',
    description: 'An ergonomic designer chair offered in a reverse auction.',
    auctionType: 'reverse',
    startingBid: 9000,
    bidIncrement: 500,
    offerAmounts: [8500, 8000],
    offerUsers: [4, 2],
    endInDays: 5,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Retro Portable Typewriter',
    imageUrl: unsplashImage('reserve/LJIZlzHgQ7WPSh5KVTCB_Typewriter.jpg'),
    category: 'Collectibles',
    condition: 'Good',
    description: 'A compact mechanical typewriter with a clean, classic profile.',
    auctionType: 'traditional',
    startingBid: 3500,
    bidIncrement: 100,
    offerAmounts: [3700, 4000],
    offerUsers: [3, 0],
    endInDays: 4,
  },
  {
    title: 'Demo · Handwoven Leather Satchel',
    imageUrl: unsplashImage('photo-1605733513597-a8f8341084e6'),
    category: 'Fashion',
    condition: 'Good',
    description: 'A sturdy handwoven leather carryall with a naturally aged finish.',
    auctionType: 'reverse',
    startingBid: 6500,
    bidIncrement: 500,
    offerAmounts: [6000, 5500],
    offerUsers: [2, 4],
    endInDays: 6,
  },
  {
    title: 'Demo · Art Deco Desk Clock',
    imageUrl: unsplashImage('photo-1415604934674-561df9abf539'),
    category: 'Collectibles',
    condition: 'Fair',
    description: 'A geometric Art Deco clock, offered through private sealed bids.',
    auctionType: 'sealed',
    startingBid: 4800,
    bidIncrement: 200,
    offerAmounts: [5600, 6200],
    offerUsers: [1, 3],
    endInDays: 3,
  },
  {
    title: 'Demo · Classic Vinyl Turntable',
    imageUrl: unsplashImage('photo-1616714109948-c74fe5029a4d'),
    category: 'Electronics',
    condition: 'Good',
    description: 'A classic belt-drive turntable for a warm analog listening setup.',
    auctionType: 'traditional',
    startingBid: 7200,
    bidIncrement: 300,
    offerAmounts: [7500, 8100],
    offerUsers: [4, 2],
    endInDays: 5,
  },
  {
    title: 'Demo · Silver Filigree Pendant',
    imageUrl: unsplashImage('photo-1588444968576-f8fe92ce56fd'),
    category: 'Fashion',
    condition: 'New',
    description: 'A detailed filigree pendant with a refined, lightweight setting.',
    auctionType: 'reverse',
    startingBid: 9000,
    bidIncrement: 500,
    offerAmounts: [8500, 8000],
    offerUsers: [3, 1],
    endInDays: 4,
  },
  {
    title: "Demo · Collector's Edition Globe",
    imageUrl: unsplashImage('photo-1593632717071-218c1d85c663'),
    category: 'Home',
    condition: 'Like new',
    description: 'A decorative globe with a warm finish and finely printed map details.',
    auctionType: 'traditional',
    startingBid: 6000,
    bidIncrement: 250,
    offerAmounts: [6250, 6750],
    offerUsers: [0, 4],
    endInDays: 7,
  },
  {
    title: 'Demo · Oak Writing Desk',
    imageUrl: unsplashImage('photo-1497366754035-f200968a6e72'),
    category: 'Home',
    condition: 'Good',
    description: 'A compact oak writing desk with a generous work surface.',
    auctionType: 'traditional',
    startingBid: 12500,
    bidIncrement: 500,
    offerAmounts: [13000, 14000],
    offerUsers: [2, 0],
    endInDays: 6,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Studio Desk Microphone',
    imageUrl: unsplashImage('photo-1531651008558-ed1740375b39'),
    category: 'Electronics',
    condition: 'Like new',
    description: 'A clear-sounding studio microphone for home recording and streaming.',
    auctionType: 'sealed',
    startingBid: 8500,
    bidIncrement: 250,
    offerAmounts: [9000, 9500],
    offerUsers: [4, 1],
    endInDays: 4,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Hand-painted Ceramic Bowl',
    imageUrl: unsplashImage('photo-1567763745030-bfe9c51bec27'),
    category: 'Home',
    condition: 'New',
    description: 'A hand-painted serving bowl with a one-of-a-kind glaze pattern.',
    auctionType: 'reverse',
    startingBid: 4200,
    bidIncrement: 300,
    offerAmounts: [3900, 3600],
    offerUsers: [3, 2],
    endInDays: 5,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Brass Floor Lamp',
    imageUrl: unsplashImage('photo-1759647020559-2f91a4290ae4'),
    category: 'Home',
    condition: 'Good',
    description: 'A sculptural brass floor lamp with a soft ambient shade.',
    auctionType: 'traditional',
    startingBid: 5600,
    bidIncrement: 200,
    offerAmounts: [5800, 6200],
    offerUsers: [0, 3],
    endInDays: 3,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Mechanical Wristwatch',
    imageUrl: unsplashImage('photo-1547996160-81dfa63595aa'),
    category: 'Fashion',
    condition: 'Like new',
    description: 'A finely detailed mechanical watch offered as a sealed-bid lot.',
    auctionType: 'sealed',
    startingBid: 18000,
    bidIncrement: 1000,
    offerAmounts: [19500, 21000],
    offerUsers: [1, 4],
    endInDays: 6,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Retro Game Console',
    imageUrl: unsplashImage('photo-1606144042614-b2417e99c4e3'),
    category: 'Electronics',
    condition: 'Good',
    description: 'A nostalgic console bundle, tested and ready for a new collection.',
    auctionType: 'traditional',
    startingBid: 9500,
    bidIncrement: 500,
    offerAmounts: [10000, 11000],
    offerUsers: [2, 0],
    endInDays: 5,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Wool Lounge Chair',
    imageUrl: unsplashImage('photo-1580480055273-228ff5388ef8'),
    category: 'Home',
    condition: 'Fair',
    description: 'A comfortable lounge chair with a textured wool upholstery.',
    auctionType: 'reverse',
    startingBid: 14500,
    bidIncrement: 1000,
    offerAmounts: [13500, 12500],
    offerUsers: [3, 1],
    endInDays: 7,
    sellerIndex: 1,
  },
  {
    title: 'Demo · Abstract Canvas Artwork',
    imageUrl: unsplashImage('photo-1579783902614-a3fb3927b6a5'),
    category: 'Art',
    condition: 'New',
    description: 'An expressive abstract canvas from an independent artist.',
    auctionType: 'traditional',
    startingBid: 11000,
    bidIncrement: 500,
    offerAmounts: [11500, 12500],
    offerUsers: [4, 2],
    endInDays: 4,
    sellerIndex: 1,
  },
];

const getLocalMongoHost = () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required to seed demo data.');
  const uri = new URL(process.env.MONGO_URI);
  return ['localhost', '127.0.0.1', '::1'].includes(uri.hostname);
};

const createDemoUser = async ({ name, email, role }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) return { user: existingUser, password: null };

  const password = crypto.randomBytes(18).toString('base64').replace(/[+/=]/g, 'x');
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, role, passwordHash });
  return { user, password };
};

const createListing = async (seller, buyers, listing) => {
  let product = await Product.findOne({ sellerId: seller._id, title: listing.title });
  if (!product) {
    product = await Product.create({
      sellerId: seller._id,
      title: listing.title,
      description: listing.description,
      category: listing.category,
      condition: listing.condition,
      quantity: 1,
      basePrice: listing.startingBid,
      images: [listing.imageUrl],
    });
  } else if (
    listing.imageUrl &&
    (!product.images?.length || product.images[0] === 'uploads/auction.jpg')
  ) {
    product.images = [listing.imageUrl];
    await product.save();
  }

  let auction = await Auction.findOne({ sellerId: seller._id, productId: product._id });
  if (!auction) {
    const now = Date.now();
    const startOffset = listing.closed ? 4 * 24 * 60 * 60 * 1000 : 60 * 60 * 1000;
    const startTime = new Date(now - startOffset);
    const endTime = new Date(now + listing.endInDays * 24 * 60 * 60 * 1000);
    auction = await Auction.create({
      sellerId: seller._id,
      productId: product._id,
      auctionType: listing.auctionType,
      reservePrice: listing.startingBid,
      startingBid: listing.startingBid,
      bidIncrement: listing.bidIncrement,
      startTime,
      endTime,
      status: listing.closed ? 'closed' : 'active',
      featured: Boolean(listing.featured),
    });
  }

  if (await Bid.exists({ auctionId: auction._id })) return;

  const bids = listing.offerAmounts.map((bidAmount, index) => ({
    auctionId: auction._id,
    userId: buyers[listing.offerUsers[index]]._id,
    bidAmount,
    isWinningBid: Boolean(listing.closed && listing.winningUser === listing.offerUsers[index]),
  }));
  await Bid.insertMany(bids);
  const bestAmount = listing.auctionType === 'reverse'
    ? Math.min(...listing.offerAmounts)
    : Math.max(...listing.offerAmounts);
  auction.highestBid = bestAmount;
  await auction.save();
};

const seedDemoData = async () => {
  if (!getLocalMongoHost()) {
    throw new Error('Refusing to seed a non-local MongoDB URI. Use a local development database only.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const accounts = {};
  const newCredentials = [];
  for (const details of demoUsers) {
    const created = await createDemoUser(details);
    accounts[details.email] = created.user;
    if (created.password) newCredentials.push({ email: details.email, password: created.password });
  }

  const sellers = [
    accounts['demo-seller@auctionx.local'],
    accounts['demo-seller-2@auctionx.local'],
  ];
  const buyers = [
    accounts['demo-buyer@auctionx.local'],
    accounts['demo-collector@auctionx.local'],
    accounts['demo-buyer-3@auctionx.local'],
    accounts['demo-buyer-4@auctionx.local'],
    accounts['demo-buyer-5@auctionx.local'],
  ];
  for (const listing of listings) {
    await createListing(sellers[listing.sellerIndex || 0], buyers, listing);
  }

  console.log(`Demo data ready: ${listings.length} auctions (10 per seller), 5 buyers, and 2 sellers.`);
  for (const account of newCredentials) {
    console.log(`Demo login ${account.email} / ${account.password}`);
  }
  if (newCredentials.length) {
    console.log('Save the new-account passwords shown above; existing demo passwords were preserved.');
  } else {
    console.log('Existing demo account passwords were preserved.');
  }
};

seedDemoData()
  .catch((error) => {
    console.error('Demo data seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
