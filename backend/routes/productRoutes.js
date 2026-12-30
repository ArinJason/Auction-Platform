const express = require('express');
const router = express.Router();
const {
  createProduct,
  getProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');
const authMiddleware = require('../middleware/authMiddleware');

// Create product
router.post('/', authMiddleware, createProduct);

// Get all products
router.get('/', getProducts);

// ✅ IMPORTANT: /seller must come BEFORE /:id
router.get('/seller', authMiddleware, getSellerProducts);

// Get product by ID
router.get('/:id', getProductById);

// Update product
router.put('/:id', authMiddleware, updateProduct);

// Delete product
router.delete('/:id', authMiddleware, deleteProduct);

module.exports = router;
