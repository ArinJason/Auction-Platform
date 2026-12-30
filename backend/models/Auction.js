const mongoose = require('mongoose');

const auctionSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  sellerId: {   // ✅ add seller reference
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  auctionType: {
    type: String,
    required: true,
    enum: ['traditional', 'reverse', 'sealed']
  },
  reservePrice: {
    type: Number,
    required: true,
    validate: (value) => Number.isFinite(value) && value >= 0
  },
  startingBid: { type: Number, validate: (value) => value === undefined || (Number.isFinite(value) && value >= 0) },
  buyNowPrice: { type: Number, validate: (value) => value === undefined || (Number.isFinite(value) && value >= 0) },
  bidIncrement: { type: Number, validate: (value) => value === undefined || (Number.isFinite(value) && value >= 0) },
  highestBid: {
    type: Number,
    default: 0
  },
  startTime: {
    type: Date,
    default: Date.now
  },
  endTime: {
    type: Date,
    required: true,
    validate: {
      validator(value) {
        return value instanceof Date && Number.isFinite(value.getTime()) &&
          (!this.startTime || value > this.startTime);
      },
      message: 'endTime must be a valid date after startTime'
    }
  },
  autoExtend: { type: Boolean, default: false },
  featured: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ["pending", "active", "closed", "cancelled"],
    default: "pending"
  },
  bids: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bid'
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('Auction', auctionSchema);
