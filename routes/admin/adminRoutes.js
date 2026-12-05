
const express = require('express');
const router = express.Router();

// ==========================================
// ADMIN CONTROLLER
// ==========================================

const {
  adminLogin,
  adminLogout,
  getUsers,
  toggleUserStatus
} = require('../../controllers/admin/adminController');

// ==========================================
// CATEGORY CONTROLLER
// ==========================================

const {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  deleteCategory
} = require('../../controllers/admin/categoryController');

// ==========================================
// PRODUCT CONTROLLER
// ==========================================

const {
  getProducts,
  getAddProduct,
  createProduct,
  toggleProductStatus,
  getViewProduct,
  getEditProduct,
  updateProduct,
  deleteProduct,
  updateProductStock
} = require('../../controllers/admin/productController');

// ==========================================
// MIDDLEWARE
// ==========================================

const { requireAdmin } = require('../../middlewares/auth');

const {
  uploadProductImages,
  processProductImages
} = require('../../config/productMulter');


// ==========================================
// ADMIN AUTHENTICATION
// ==========================================

// Admin login page
router.get('/login', (req, res) => {
  if (req.session && req.session.adminId) {
    return res.redirect('/admin/dashboard');
  }

  return res.render('admin/login', {
    title: 'NORIX | Admin Login',
    error: req.query.error || null
  });
});

// Admin login submission
router.post('/login', adminLogin);

// Admin logout
router.post('/logout', requireAdmin, adminLogout);


// ==========================================
// ADMIN DASHBOARD
// ==========================================

router.get('/dashboard', requireAdmin, (req, res) => {
  return res.render('admin/dashboard', {
    title: 'NORIX | Admin Dashboard',
    admin: req.admin
  });
});


// ==========================================
// USER MANAGEMENT
// ==========================================

// View users
router.get('/users', requireAdmin, getUsers);

// Block / Unblock customer
router.post(
  '/users/:userId/toggle-status',
  requireAdmin,
  toggleUserStatus
);


// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

// View categories
router.get('/categories', requireAdmin, getCategories);

// Create category
router.post('/categories', requireAdmin, createCategory);

// Update category
router.post(
  '/categories/:categoryId/update',
  requireAdmin,
  updateCategory
);

// List / Unlist category
router.post(
  '/categories/:categoryId/toggle-status',
  requireAdmin,
  toggleCategoryStatus
);

// Soft delete category
router.post(
  '/categories/:categoryId/delete',
  requireAdmin,
  deleteCategory
);


// ==========================================
// PRODUCT MANAGEMENT
// ==========================================

// View products
router.get('/products', requireAdmin, getProducts);

// Add product page
router.get('/products/add', requireAdmin, getAddProduct);

// Create product with image upload and processing
router.post(
  '/products/add',
  requireAdmin,
  uploadProductImages,
  processProductImages,
  createProduct
);

// List / Unlist product
router.post(
  '/products/:productId/toggle-status',
  requireAdmin,
  toggleProductStatus
);

// View product details
router.get(
  '/products/:productId/view',
  requireAdmin,
  getViewProduct
);

// Edit product page
router.get(
  '/products/:productId/edit',
  requireAdmin,
  getEditProduct
);

// Update product with image upload and processing
router.post(
  '/products/:productId/edit',
  requireAdmin,
  uploadProductImages,
  processProductImages,
  updateProduct
);

// Soft delete product
router.post(
  '/products/:productId/delete',
  requireAdmin,
  deleteProduct
);

// Update individual variant stock
router.post(
  '/products/:productId/update-stock',
  requireAdmin,
  updateProductStock
);


// ==========================================
// DEFAULT ADMIN ROUTE
// ==========================================

router.get('/', (req, res) => {
  return res.redirect('/admin/login');
});


// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
