const Auction = require('../models/Auction');
const Product = require('../models/Product');
const User = require('../models/User');
const Bid = require('../models/Bid'); // include bids for closing logic
const { sendAuctionWonEmail } = require('../services/emailService');

const finalizeAuction = async (auction) => {
  const winningBid = await Bid.findOne({ auctionId: auction._id })
    .sort({ bidAmount: auction.auctionType === 'reverse' ? 1 : -1, createdAt: 1 });

  const closedAuction = await Auction.findOneAndUpdate(
    { _id: auction._id, status: "active" },
    {
      $set: {
        status: "closed",
        ...(winningBid ? { highestBid: winningBid.bidAmount } : {})
      }
    },
    { new: true }
  );
  if (!closedAuction) return null;

  await Bid.updateMany({ auctionId: auction._id }, { $set: { isWinningBid: false } });
  if (winningBid) {
    winningBid.isWinningBid = true;
    await winningBid.save();
    Promise.all([
      User.findById(winningBid.userId).select('email name'),
      Product.findById(auction.productId).select('title'),
    ])
      .then(([winner, product]) => {
        if (!winner?.email || !product?.title) {
          console.error(`Auction winner email skipped: missing winner or product for auction ${auction._id}`);
          return;
        }
        return sendAuctionWonEmail({
          email: winner.email,
          name: winner.name,
          productTitle: product.title,
          bidAmount: winningBid.bidAmount,
        });
      })
      .catch((error) => {
        console.error(`Auction winner email failed for auction ${auction._id}:`, error.message);
      });
  }

  return { auction: closedAuction, winningBid };
};

let closingExpiredAuctions = false;
const closeExpiredAuctions = async () => {
  if (closingExpiredAuctions) return;
  closingExpiredAuctions = true;
  try {
    const now = new Date();
    await Auction.updateMany(
      {
        status: 'pending',
        startTime: { $lte: now }
      },
      { $set: { status: 'active' } }
    );

    const expiredAuctions = await Auction.find({
      status: "active",
      endTime: { $lte: now }
    });

    for (const auction of expiredAuctions) {
      await finalizeAuction(auction);
    }
  } finally {
    closingExpiredAuctions = false;
  }
};

// Create auction (with product creation)
const parseOptionalPrice = (value, fieldName) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (!['number', 'string'].includes(typeof value) || (typeof value === 'string' && !value.trim())) {
    throw new Error(`${fieldName} must be a finite non-negative number`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${fieldName} must be a finite non-negative number`);
  }
  return parsed;
};

const parseDate = (value, fallback, fieldName) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (!['string', 'number'].includes(typeof value)) {
    throw new Error(`${fieldName} must be a valid date`);
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }
  return parsed;
};

const createAuction = async (req, res) => {
  let createdProduct;
  try {
    const {
      title,
      description,
      category,
      condition,
      quantity,
      imageUrl,
      images,
      auctionType,
      reservePrice,
      startingBid,
      buyNowPrice,
      bidIncrement,
      startTime,
      endTime,
      autoExtend,
      featured
    } = req.body;

    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: 'Unauthorized: user not found' });
    }
    if (req.user.role !== 'seller') {
      return res.status(403).json({ message: 'Only sellers can create auctions' });
    }

    if (!['traditional', 'reverse', 'sealed'].includes(auctionType)) {
      return res.status(400).json({ message: 'auctionType must be traditional, reverse, or sealed' });
    }

    const parsedStartingBid = parseOptionalPrice(startingBid, 'startingBid');
    if (parsedStartingBid === undefined) {
      return res.status(400).json({ message: 'startingBid must be a positive finite number' });
    }
    if (parsedStartingBid <= 0) {
      return res.status(400).json({ message: 'startingBid must be greater than zero' });
    }
    const parsedReservePrice = parseOptionalPrice(reservePrice, 'reservePrice') ?? parsedStartingBid;
    const parsedBuyNowPrice = parseOptionalPrice(buyNowPrice, 'buyNowPrice');
    const parsedBidIncrement = parseOptionalPrice(bidIncrement, 'bidIncrement');
    if (parsedBidIncrement !== undefined && parsedBidIncrement <= 0) {
      return res.status(400).json({ message: 'bidIncrement must be greater than zero' });
    }
    if (parsedBuyNowPrice !== undefined && parsedBuyNowPrice <= parsedStartingBid) {
      return res.status(400).json({ message: 'buyNowPrice must be greater than startingBid' });
    }
    if (quantity === null ||
      (typeof quantity === 'string' && quantity !== '' && !quantity.trim()) ||
      (quantity !== undefined && quantity !== '' && !['number', 'string'].includes(typeof quantity))) {
      return res.status(400).json({ message: 'quantity must be a finite non-negative integer' });
    }
    const parsedQuantity = quantity === undefined || quantity === '' ? 1 : Number(quantity);
    if (!Number.isFinite(parsedQuantity) || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      return res.status(400).json({ message: 'quantity must be a positive finite integer' });
    }
    const parsedStartTime = parseDate(startTime, new Date(), 'startTime');
    const parsedEndTime = parseDate(endTime, new Date(parsedStartTime.getTime() + 24 * 60 * 60 * 1000), 'endTime');
    if (parsedEndTime <= parsedStartTime) {
      return res.status(400).json({ message: 'endTime must be after startTime' });
    }
    if (parsedEndTime <= new Date()) {
      return res.status(400).json({ message: 'endTime must be in the future' });
    }

    const rawImages = images === undefined ? imageUrl : images;
    const productImages = rawImages === undefined || rawImages === null || rawImages === ''
      ? []
      : (Array.isArray(rawImages) ? rawImages : [rawImages]);

    createdProduct = await Product.create({
      title,
      description,
      category,
      condition,
      quantity: parsedQuantity,
      basePrice: parsedStartingBid,
      images: productImages,
      sellerId: req.user._id
    });

    const auction = await Auction.create({
      productId: createdProduct._id,
      auctionType,
      reservePrice: parsedReservePrice,
      startingBid: parsedStartingBid,
      buyNowPrice: parsedBuyNowPrice,
      bidIncrement: parsedBidIncrement,
      startTime: parsedStartTime,
      endTime: parsedEndTime,
      autoExtend,
      featured,
      status: parsedStartTime > new Date() ? 'pending' : 'active',
      sellerId: req.user._id
    });

    res.status(201).json(auction);
  } catch (err) {
    if (createdProduct) {
      try {
        await Product.findByIdAndDelete(createdProduct._id);
      } catch (cleanupError) {
        console.error('Create auction rollback failed:', cleanupError);
      }
    }
    if (err.message && /must be (a finite non-negative number|a valid date)|must be after|must be in the future|quantity must/.test(err.message)) {
      return res.status(400).json({ message: err.message });
    }
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ message: err.message });
    }
    console.error('Create auction error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get all auctions
const getAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find().populate('productId');
    const bidSummaries = await Promise.all(auctions.map(async (auction) => {
      const [bestBid, bidCount] = await Promise.all([
        Bid.findOne({ auctionId: auction._id })
          .sort({ bidAmount: auction.auctionType === 'reverse' ? 1 : -1 }),
        Bid.countDocuments({ auctionId: auction._id })
      ]);
      return [auction._id.toString(), { bestBid, bidCount }];
    }));
    const summariesByAuction = new Map(bidSummaries);

    for (const auction of auctions) {
      const summary = summariesByAuction.get(auction._id.toString());
      auction.highestBid = auction.auctionType === 'sealed'
        ? 0
        : (summary.bestBid ? summary.bestBid.bidAmount : 0);
    }

    res.json(auctions.map((auction) => {
      const result = auction.toObject();
      result.bidCount = summariesByAuction.get(auction._id.toString()).bidCount;
      return result;
    }));
  } catch (err) {
    console.error("Get auctions error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get single auction
const getAuctionById = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id).populate('productId');
    if (!auction) return res.status(404).json({ message: "Auction not found" });

    const [bestBid, bidCount] = await Promise.all([
      Bid.findOne({ auctionId: auction._id })
        .sort({ bidAmount: auction.auctionType === 'reverse' ? 1 : -1 }),
      Bid.countDocuments({ auctionId: auction._id })
    ]);
    auction.highestBid = auction.auctionType === 'sealed'
      ? 0
      : (bestBid ? bestBid.bidAmount : 0);
    const result = auction.toObject();
    result.bidCount = bidCount;
    res.json(result);
  } catch (err) {
    console.error("Get auction by ID error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Close auction (mark winning bid)
const closeAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ message: "Auction not found" });
    if (req.user.role !== "seller" || auction.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to end this auction" });
    }
    if (auction.status !== "active") {
      return res.status(400).json({ message: "Only active auctions can be ended" });
    }

    const result = await finalizeAuction(auction);
    if (!result) {
      return res.status(409).json({ message: "Auction is no longer active" });
    }

    res.json({ message: "Auction closed", ...result });
  } catch (err) {
    console.error("Close auction error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

const cancelAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ message: "Auction not found" });
    if (req.user.role !== "seller" || auction.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to cancel this auction" });
    }
    if (auction.status !== "active") {
      return res.status(400).json({ message: "Only active auctions can be cancelled" });
    }

    const cancelledAuction = await Auction.findOneAndUpdate(
      { _id: auction._id, status: "active" },
      { $set: { status: "cancelled" } },
      { new: true }
    );
    if (!cancelledAuction) {
      return res.status(409).json({ message: "Auction is no longer active" });
    }
    await Bid.updateMany({ auctionId: auction._id }, { $set: { isWinningBid: false } });

    res.json({ message: "Auction cancelled", auction: cancelledAuction });
  } catch (err) {
    console.error("Cancel auction error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Activate auction
const activateAuction = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) return res.status(404).json({ message: "Auction not found" });
    if (req.user.role !== 'seller' || auction.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to activate this auction' });
    }
    if (new Date(auction.endTime) <= new Date()) {
      return res.status(400).json({ message: 'Auction endTime must be in the future' });
    }

    auction.status = "active";
    await auction.save();

    res.json({ message: "Auction activated", auction });
  } catch (err) {
    console.error("Activate auction error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ✅ Get auctions for logged-in seller
const getSellerAuctions = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: "Unauthorized: user not found" });
    }

    const auctions = await Auction.find({ sellerId: req.user._id }).populate('productId');
    const winningBids = await Bid.find({
      auctionId: { $in: auctions.map((auction) => auction._id) },
      isWinningBid: true
    }).select('auctionId bidAmount userId');
    const bidCounts = await Promise.all(auctions.map((auction) =>
      Bid.countDocuments({ auctionId: auction._id })
    ));
    const winningBidsByAuction = new Map(
      winningBids.map((bid) => [bid.auctionId.toString(), bid])
    );

    res.json(auctions.map((auction, index) => {
      const result = {
        ...auction.toObject(),
        bidCount: bidCounts[index],
        winningBid: winningBidsByAuction.get(auction._id.toString()) || null
      };
      if (auction.auctionType === 'sealed' && auction.status !== 'closed') {
        delete result.highestBid;
        delete result.winningBid;
      }
      return result;
    }));
  } catch (err) {
    console.error("Get seller auctions error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  createAuction,
  getAuctions,
  getAuctionById,
  closeAuction,
  cancelAuction,
  closeExpiredAuctions,
  activateAuction,
  getSellerAuctions
};
