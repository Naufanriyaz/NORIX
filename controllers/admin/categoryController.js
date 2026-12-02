
const Category = require('../../models/Category');

// Escape special regex characters in search input
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// GET ALL CATEGORIES
const getCategories = async (req, res) => {
  try {
    const search = req.query.search?.trim() || '';

    const requestedPage = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const limit = 10;

    // Show only categories that are not deleted
    const filter = {
      isDeleted: false
    };

    // Backend search by name and description
    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), 'i');

      filter.$or = [
        { name: searchRegex },
        { description: searchRegex }
      ];
    }

    // Count matching categories
    const totalCategories = await Category.countDocuments(filter);

    const totalPages = Math.ceil(totalCategories / limit);

    // Prevent invalid page numbers
    const currentPage = Math.min(
      requestedPage,
      Math.max(totalPages, 1)
    );

    const skip = (currentPage - 1) * limit;

    // Fetch categories with pagination and descending sorting
    const categories = await Category.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return res.render('admin/categories', {
      title: 'NORIX | Category Management',
      admin: req.admin,
      categories,
      search,
      currentPage,
      totalPages,
      totalCategories,
      success: req.query.success || null,
      error: req.query.error || null
    });

  } catch (error) {
    console.error('Get categories error:', error);
    return res.status(500).send('Unable to load categories');
  }
};


// CREATE CATEGORY

const createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;

    console.log('Category name received:', name);

    if (!name || !name.trim()) {
      return res.redirect('/admin/categories?error=empty');
    }

    const category = await Category.create({
      name: name.trim(),
      description: description?.trim() || ''
    });

    console.log('Category created successfully:', category);

    return res.redirect('/admin/categories?success=created');

  } catch (error) {
    console.error('CREATE CATEGORY ERROR:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    console.error('Key pattern:', error.keyPattern);
    console.error('Key value:', error.keyValue);

    if (error.code === 11000) {
      return res.redirect('/admin/categories?error=duplicate');
    }

    if (error.name === 'ValidationError') {
      return res.redirect('/admin/categories?error=invalid');
    }

    return res.redirect('/admin/categories?error=operation-failed');
  }
};



// UPDATE CATEGORY
const updateCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.redirect('/admin/categories?error=empty');
    }

    const category = await Category.findOne({
      _id: categoryId,
      isDeleted: false
    });

    if (!category) {
      return res.redirect('/admin/categories?error=not-found');
    }

    category.name = name.trim();
    category.description = description?.trim() || '';

    await category.save();

    return res.redirect('/admin/categories?success=updated');

  } catch (error) {
    console.error('Update category error:', error);

    if (error.code === 11000) {
      return res.redirect('/admin/categories?error=duplicate');
    }

    if (error.name === 'ValidationError') {
      return res.redirect('/admin/categories?error=invalid');
    }

    return res.redirect('/admin/categories?error=operation-failed');
  }
};


// LIST / UNLIST CATEGORY
const toggleCategoryStatus = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findOne({
      _id: categoryId,
      isDeleted: false
    });

    if (!category) {
      return res.redirect('/admin/categories?error=not-found');
    }

    // Toggle listing status
    category.isListed = !category.isListed;

    await category.save();

    // Send separate success messages
    const success = category.isListed ? 'listed' : 'unlisted';

    return res.redirect(`/admin/categories?success=${success}`);

  } catch (error) {
    console.error('Toggle category status error:', error);

    return res.redirect('/admin/categories?error=operation-failed');
  }
};


// SOFT DELETE CATEGORY
const deleteCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;

    const category = await Category.findOne({
      _id: categoryId,
      isDeleted: false
    });

    if (!category) {
      return res.redirect('/admin/categories?error=not-found');
    }

    // Soft delete instead of permanently deleting
    category.isDeleted = true;

    await category.save();

    return res.redirect('/admin/categories?success=deleted');

  } catch (error) {
    console.error('Delete category error:', error);

    return res.redirect('/admin/categories?error=operation-failed');
  }
};


module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  toggleCategoryStatus,
  deleteCategory
};
