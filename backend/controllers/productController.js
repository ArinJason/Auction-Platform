const Product = require('../models/Product');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');

const sellerOnly = (req, res) => {
  if (!req.user || !req.user._id) {
    res.status(401).json({ message: 'Unauthorized: user not found' });
    return false;
  }
  if (req.user.role !== 'seller') {
    res.status(403).json({ message: 'Only sellers can manage products' });
    return false;
  }
  return true;
};

const sendError = (res, err) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: err.message });
  }
  return res.status(500).json({ message: err.message });
};

const productFields = ['title', 'description', 'images', 'basePrice', 'category', 'condition', 'quantity'];
const productDataFrom = (body) => {
  const data = {};
  for (const field of productFields) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  if (data.images === undefined && body.imageUrl !== undefined) {
    data.images = body.imageUrl === '' || body.imageUrl === null
      ? []
      : (Array.isArray(body.imageUrl) ? body.imageUrl : [body.imageUrl]);
  } else if (data.images !== undefined && !Array.isArray(data.images)) {
    data.images = data.images === '' || data.images === null ? [] : [data.images];
  }
  return data;
};

const createProduct = async (req, res) => {
  if (!sellerOnly(req, res)) return;
  try {
    const data = productDataFrom(req.body);
    const product = await Product.create({ ...data, sellerId: req.user._id });
    res.status(201).json(product);
  } catch (err) {
    sendError(res, err);
  }
};

const getProducts = async (req, res) => {
  try {
    const products = await Product.find().populate('sellerId', 'name email');
    res.json(products);
  } catch (err) {
    sendError(res, err);
  }
};

const getSellerProducts = async (req, res) => {
  if (!sellerOnly(req, res)) return;
  try {
    const products = await Product.find({ sellerId: req.user._id });
    res.json(products);
  } catch (err) {
    sendError(res, err);
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('sellerId', 'name email');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    sendError(res, err);
  }
};

const updateProduct = async (req, res) => {
  if (!sellerOnly(req, res)) return;
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const data = productDataFrom(req.body);
    for (const [field, value] of Object.entries(data)) product[field] = value;
    await product.save();
    res.json(product);
  } catch (err) {
    sendError(res, err);
  }
};

const deleteProduct = async (req, res) => {
  if (!sellerOnly(req, res)) return;
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.sellerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const linkedAuctions = await Auction.find({ productId: product._id }).select('_id');
    const linkedAuctionIds = linkedAuctions.map((auction) => auction._id);
    if (linkedAuctionIds.length && await Bid.exists({ auctionId: { $in: linkedAuctionIds } })) {
      return res.status(409).json({ message: 'Products with bid history cannot be deleted' });
    }
    if (linkedAuctionIds.length) await Auction.deleteMany({ _id: { $in: linkedAuctionIds } });
    await product.deleteOne();
    res.json({ message: 'Product deleted' });
  } catch (err) {
    sendError(res, err);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct
};
