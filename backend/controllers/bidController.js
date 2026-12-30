const mongoose = require('mongoose');
const Bid = require('../models/Bid');
const Auction = require('../models/Auction');

exports.placeBid = async (req, res) => {
  try {
    const { auctionId, bidAmount: rawBidAmount } = req.body;
    const bidAmount = typeof rawBidAmount === 'number' || typeof rawBidAmount === 'string'
      ? Number(rawBidAmount)
      : NaN;
    const userId = req.user._id;

    if (req.user.role !== 'buyer') {
      return res.status(403).json({ message: 'Only buyers can place bids' });
    }
    if (!mongoose.isValidObjectId(auctionId)) {
      return res.status(400).json({ message: 'A valid auctionId is required' });
    }
    if (!Number.isFinite(bidAmount) || bidAmount <= 0) {
      return res.status(400).json({ message: 'bidAmount must be a positive finite number' });
    }

    const auction = await Auction.findById(auctionId);
    if (!auction) return res.status(404).json({ message: 'Auction not found' });
    if (auction.sellerId && auction.sellerId.toString() === userId.toString()) {
      return res.status(403).json({ message: 'Sellers cannot bid on their own auctions' });
    }
    if (auction.status !== 'active') {
      return res.status(400).json({ message: 'Auction is not active' });
    }
    const now = new Date();
    if (auction.startTime && auction.startTime > now) {
      return res.status(400).json({ message: 'Auction has not started yet' });
    }
    if (!auction.endTime || auction.endTime <= now) {
      return res.status(400).json({ message: 'Auction has ended' });
    }

    if (!['traditional', 'reverse', 'sealed'].includes(auction.auctionType)) {
      return res.status(400).json({ message: 'Unsupported auction type' });
    }

    const myExistingBid = auction.auctionType === 'sealed'
      ? await Bid.findOne({ auctionId, userId })
      : null;
    if (myExistingBid) {
      return res.status(409).json({ message: 'A sealed auction allows one bid per buyer' });
    }

    const sort = { bidAmount: auction.auctionType === 'reverse' ? 1 : -1 };
    const bestBid = await Bid.findOne({ auctionId }).sort(sort);
    const hasBids = Boolean(bestBid);
    const startingBid = Number(auction.startingBid);
    if (!Number.isFinite(startingBid) || startingBid < 0) {
      return res.status(400).json({ message: 'Auction starting bid is invalid' });
    }

    if (auction.auctionType === 'traditional') {
      if (!hasBids && bidAmount < startingBid) {
        return res.status(400).json({ message: `Bid must be at least the starting bid (${startingBid})` });
      }
      if (hasBids && bidAmount <= bestBid.bidAmount) {
        return res.status(400).json({ message: `Bid must be higher than the current highest bid (${bestBid.bidAmount})` });
      }
      if (hasBids && auction.bidIncrement && bidAmount < bestBid.bidAmount + auction.bidIncrement) {
        return res.status(400).json({
          message: `Bid must be at least ${bestBid.bidAmount + auction.bidIncrement}`
        });
      }
    } else if (auction.auctionType === 'reverse') {
      if (!hasBids && bidAmount > startingBid) {
        return res.status(400).json({ message: `Bid must not exceed the starting bid (${startingBid})` });
      }
      if (hasBids && bidAmount >= bestBid.bidAmount) {
        return res.status(400).json({ message: `Bid must be lower than the current lowest bid (${bestBid.bidAmount})` });
      }
      if (hasBids && auction.bidIncrement && bidAmount > bestBid.bidAmount - auction.bidIncrement) {
        return res.status(400).json({
          message: `Bid must be at most ${bestBid.bidAmount - auction.bidIncrement}`
        });
      }
    } else if (bidAmount < startingBid) {
      return res.status(400).json({ message: `Bid must be at least the starting bid (${startingBid})` });
    }

    const bid = await Bid.create({ auctionId, userId, bidAmount });
    if (auction.auctionType !== 'sealed') {
      auction.highestBid = bidAmount;
      await auction.save();
    }

    res.status(201).json({ message: 'Bid placed successfully', bid });
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message });
  }
};

exports.getBidsForAuction = async (req, res) => {
  try {
    const { auctionId } = req.params;
    if (!mongoose.isValidObjectId(auctionId)) {
      return res.status(400).json({ message: 'A valid auctionId is required' });
    }
    const auction = await Auction.findById(auctionId).select('auctionType');
    if (!auction) return res.status(404).json({ message: 'Auction not found' });

    // Keep the existing array response while ensuring sealed bid details are never public.
    if (auction.auctionType === 'sealed') return res.json([]);

    const bids = await Bid.find({ auctionId })
      .populate('userId', 'name email')
      .sort({ bidAmount: auction.auctionType === 'reverse' ? 1 : -1 });
    res.json(bids);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getUserBids = async (req, res) => {
  try {
    const bids = await Bid.find({ userId: req.user._id })
      .populate({
        path: 'auctionId',
        select: 'auctionType endTime status highestBid startingBid bidIncrement productId',
        populate: {
          path: 'productId',
          select: 'title images category quantity condition'
        }
      })
      .sort({ createdAt: -1 });

    res.json(bids.map((bid) => {
      const result = bid.toObject();
      if (result.auctionId && result.auctionId.auctionType === 'sealed') {
        delete result.auctionId.highestBid;
      }
      return result;
    }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
