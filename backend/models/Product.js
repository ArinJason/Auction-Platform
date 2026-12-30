const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String },
  images: [String],
  basePrice: {
    type: Number,
    required: true,
    validate: (value) => Number.isFinite(value) && value >= 0
  },
  category: { type: String },
  condition: { type: String, default: 'unspecified' },
  quantity: {
    type: Number,
    required: true,
    min: 0,
    default: 1,
    validate: (value) => Number.isFinite(value) && Number.isInteger(value) && value >= 0
  }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
