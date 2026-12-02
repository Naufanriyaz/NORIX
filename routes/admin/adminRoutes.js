
const express = require('express');
const router = express.Router();

const {
  adminLogin,
  adminLogout,
  getUsers,
  toggleUserStatus
} = require('../../controllers/admin/adminController');

const { requireAdmin } = require('../../middlewares/auth');

const {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  deleteCategory
} = require('../../controllers/admin/categoryController');

// Admin login page
router.get('/login', (req, res) => {
  if (req.session && req.session.adminId) {
    return res.redirect('/admin/dashboard');
  }

  res.render('admin/login', {
    title: 'NORIX | Admin Login',
    error: req.query.error || null
  });
});

// Admin login submission
router.post('/login', adminLogin);

// Admin logout
router.post('/logout', requireAdmin, adminLogout);

// Protected admin dashboard
router.get('/dashboard', requireAdmin, (req, res) => {
  res.render('admin/dashboard', {
    title: 'NORIX | Admin Dashboard',
    admin: req.admin
  });
});

// Admin user management
router.get('/users', requireAdmin, getUsers);

// Admin category management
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



// Block / Unblock customer
router.post(
  '/users/:userId/toggle-status',
  requireAdmin,
  toggleUserStatus
);



router.get('/', (req, res) => {
  return res.redirect('/admin/login');
});


module.exports = router;
