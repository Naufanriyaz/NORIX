
const mongoose = require('mongoose');
const fs = require('fs');
const qs = require('qs');

const Product = require('../../models/Product');
const Category = require('../../models/Category');

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const validId = id => mongoose.Types.ObjectId.isValid(id);
const asArray = value => value == null ? [] : Array.isArray(value) ? value : [value];
const filesOf = req => Array.isArray(req.files) ? req.files : [];

const parsedBody = body => qs.parse(qs.stringify(body || {}));

const cleanupFiles = files => {
  files.forEach(file => {
    if (file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (error) {
        console.error('Image cleanup error:', error);
      }
    }
  });
};

const makeImage = (file, alt, order) => ({
  filename: file.filename,
  url: file.url,
  alt,
  isPrimary: order === 0,
  order
});


// ==========================================
// GET PRODUCT LIST
// ==========================================

const getProducts = async (req, res) => {
  try {
    const search = req.query.search?.trim() || '';
    const category = req.query.category || '';
    const status = req.query.status || '';
    const sort = req.query.sort || 'newest';
    const pageRequested = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 9;

    const filter = { isDeleted: false };

    // Search by product name and SKU only
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');

      filter.$or = [
        { name: regex },
        { 'variants.sku': regex }
      ];
    }

    if (category) {
      if (!validId(category)) {
        return res.redirect('/admin/products');
      }

      filter.category = category;
    }

    if (status === 'listed') filter.isListed = true;
    if (status === 'unlisted') filter.isListed = false;

    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      priceLow: { 'variants.price': 1 },
      priceHigh: { 'variants.price': -1 },
      nameAZ: { name: 1 },
      nameZA: { name: -1 }
    };

    const totalProducts = await Product.countDocuments(filter);
    const totalPages = Math.ceil(totalProducts / limit);
    const currentPage = Math.min(pageRequested, Math.max(totalPages, 1));

    const [products, categories] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name slug')
        .sort(sortOptions[sort] || sortOptions.newest)
        .skip((currentPage - 1) * limit)
        .limit(limit)
        .lean(),

      Category.find({
        isDeleted: false,
        isListed: true
      })
        .select('name')
        .sort({ name: 1 })
        .lean()
    ]);

    return res.render('admin/products', {
      title: 'NORIX | Product Management',
      admin: req.admin,
      products,
      categories,
      search,
      selectedCategory: category,
      selectedStatus: status,
      selectedSort: sort,
      currentPage,
      totalPages,
      totalProducts,
      success: req.query.success || null,
      error: req.query.error || null
    });

  } catch (error) {
    console.error('Get products error:', error);
    return res.status(500).send('Unable to load products');
  }
};


// ==========================================
// GET ADD PRODUCT PAGE
// ==========================================

const getAddProduct = async (req, res) => {
  try {
    const categories = await Category.find({
      isDeleted: false,
      isListed: true
    })
      .select('name')
      .sort({ name: 1 })
      .lean();

    return res.render('admin/add-product', {
      title: 'NORIX | Add Product',
      admin: req.admin,
      categories,
      error: req.query.error || null
    });

  } catch (error) {
    console.error('Get add product page error:', error);
    return res.status(500).send('Unable to load add product page');
  }
};


// ==========================================
// CREATE PRODUCT
// ==========================================

const createProduct = async (req, res) => {
  const files = filesOf(req);

  try {
    const body = parsedBody(req.body);
    const { name, description, category } = body;
    const isListed = String(body.isListed).toLowerCase() === 'true';

    if (
      !name?.trim() ||
      !description?.trim() ||
      !category
    ) {
      cleanupFiles(files);

      return res.redirect(
        '/admin/products/add?error=Please fill all required details'
      );
    }

    if (!validId(category)) {
      cleanupFiles(files);
      return res.redirect('/admin/products/add?error=Invalid category');
    }

    const selectedCategory = await Category.findOne({
      _id: category,
      isDeleted: false,
      isListed: true
    });

    if (!selectedCategory) {
      cleanupFiles(files);

      return res.redirect(
        '/admin/products/add?error=Selected category is unavailable'
      );
    }

    const mainImages = files
      .filter(file => file.fieldname === 'productImages')
      .map((file, index) => makeImage(file, name.trim(), index));

    if (!mainImages.length) {
      cleanupFiles(files);

      return res.redirect(
        '/admin/products/add?error=Upload at least one product image'
      );
    }

    const variants = asArray(body.variants);

    if (!variants.length) {
      cleanupFiles(files);

      return res.redirect(
        '/admin/products/add?error=Add at least one variant'
      );
    }

    const formattedVariants = variants.map((variant, index) => ({
      sku: variant.sku,
      price: Number(variant.price),
      regularPrice: Number(variant.regularPrice),
      stock: Number(variant.stock),

      attributes: asArray(variant.attributes).filter(
        item => item?.name?.trim() && item?.value?.trim()
      ),

      images: files
        .filter(file => file.fieldname === `variantImages[${index}]`)
        .map((file, imageIndex) =>
          makeImage(
            file,
            `${name.trim()} variant ${index + 1}`,
            imageIndex
          )
        ),

      isActive: true
    }));

    const specifications = asArray(body.specifications)
      .filter(item => item?.name?.trim() && item?.value?.trim())
      .map(item => ({
        name: item.name.trim(),
        value: item.value.trim()
      }));

   const product = new Product({
  name: name.trim(),
  description: description.trim(),
  category,
  images: mainImages,
  specifications,
  variants: formattedVariants,
  isListed: isListed,
  isDeleted: false
});

    await product.save();

    return res.redirect(
      '/admin/products?success=Product created successfully'
    );

  } catch (error) {
    console.error('Create product error:', error);
    cleanupFiles(files);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];

      const message = field === 'slug'
        ? 'A product with a similar name already exists'
        : field === 'variants.sku'
          ? 'One or more SKU values already exist'
          : 'Duplicate product information';

      return res.redirect(
        `/admin/products/add?error=${encodeURIComponent(message)}`
      );
    }

    if (error.name === 'ValidationError') {
      const message = Object.values(error.errors)
        .map(item => item.message)
        .join(', ');

      return res.redirect(
        `/admin/products/add?error=${encodeURIComponent(message)}`
      );
    }

    return res.redirect(
      '/admin/products/add?error=Unable to create product'
    );
  }
};


// ==========================================
// LIST / UNLIST PRODUCT
// ==========================================

const toggleProductStatus = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!validId(productId)) {
      return res.redirect('/admin/products?error=Invalid product');
    }

    const product = await Product.findOne({
      _id: productId,
      isDeleted: false
    });

    if (!product) {
      return res.redirect('/admin/products?error=Product not found');
    }

    product.isListed = !product.isListed;
    await product.save();

    const message = product.isListed
      ? 'Product listed successfully'
      : 'Product unlisted successfully';

    return res.redirect(
      `/admin/products?success=${encodeURIComponent(message)}`
    );

  } catch (error) {
    console.error('Toggle product status error:', error);

    return res.redirect(
      '/admin/products?error=Unable to update product status'
    );
  }
};


// ==========================================
// VIEW PRODUCT PAGE
// ==========================================

const getViewProduct = async (req, res) => {
  try {
    if (!validId(req.params.productId)) {
      return res.redirect('/admin/products?error=Invalid product');
    }

    const product = await Product.findOne({
      _id: req.params.productId,
      isDeleted: false
    })
      .populate('category', 'name slug')
      .lean();

    if (!product) {
      return res.redirect('/admin/products?error=Product not found');
    }

    return res.render('admin/view-product', {
      title: `NORIX | ${product.name}`,
      admin: req.admin,
      product
    });

  } catch (error) {
    console.error('View product error:', error);

    return res.redirect(
      '/admin/products?error=Unable to open product'
    );
  }
};


// ==========================================
// EDIT PRODUCT PAGE
// ==========================================

const getEditProduct = async (req, res) => {
  try {
    if (!validId(req.params.productId)) {
      return res.redirect('/admin/products?error=Invalid product');
    }

    const [product, categories] = await Promise.all([
      Product.findOne({
        _id: req.params.productId,
        isDeleted: false
      }).populate('category', 'name slug'),

      Category.find({
        isDeleted: false,
        isListed: true
      })
        .select('name')
        .sort({ name: 1 })
        .lean()
    ]);

    if (!product) {
      return res.redirect('/admin/products?error=Product not found');
    }

    return res.render('admin/edit-product', {
      title: `NORIX | Edit ${product.name}`,
      admin: req.admin,
      product,
      categories,
      error: req.query.error || null
    });

  } catch (error) {
    console.error('Get edit product page error:', error);

    return res.redirect(
      '/admin/products?error=Unable to open edit page'
    );
  }
};


// ==========================================
// UPDATE PRODUCT
// ==========================================

const updateProduct = async (req, res) => {
  const files = filesOf(req);
  const editUrl = `/admin/products/${req.params.productId}/edit`;

  try {
    const { productId } = req.params;

    if (!validId(productId)) {
      cleanupFiles(files);
      return res.redirect('/admin/products?error=Invalid product');
    }

    const product = await Product.findOne({
      _id: productId,
      isDeleted: false
    });

    if (!product) {
      cleanupFiles(files);
      return res.redirect('/admin/products?error=Product not found');
    }

    const body = parsedBody(req.body);
    const { name, description, category } = body;

    if (
      !name?.trim() ||
      !description?.trim() ||
      !validId(category)
    ) {
      cleanupFiles(files);

      return res.redirect(
        `${editUrl}?error=Please complete all required fields`
      );
    }

    const selectedCategory = await Category.findOne({
      _id: category,
      isDeleted: false,
      isListed: true
    });

    if (!selectedCategory) {
      cleanupFiles(files);

      return res.redirect(
        `${editUrl}?error=Selected category is unavailable`
      );
    }

    const retainedImages = asArray(body.existingImages)
      .filter(image => image?.filename && image?.url)
      .map((image, index) => ({
        filename: image.filename,
        url: image.url,
        alt: image.alt || name.trim(),
        isPrimary: index === 0,
        order: index
      }));

    const newImages = files
      .filter(file => file.fieldname === 'productImages')
      .map((file, index) =>
        makeImage(file, name.trim(), retainedImages.length + index)
      );

    const images = [...retainedImages, ...newImages];

    if (!images.length) {
      cleanupFiles(files);

      return res.redirect(
        `${editUrl}?error=At least one product image is required`
      );
    }

    images.forEach((image, index) => {
      image.order = index;
      image.isPrimary = index === 0;
    });

    const variants = asArray(body.variants);

    if (!variants.length) {
      cleanupFiles(files);

      return res.redirect(
        `${editUrl}?error=At least one variant is required`
      );
    }

    const formattedVariants = variants.map((variant, index) => {
      const retainedVariantImages = asArray(variant.existingImages)
        .filter(image => image?.filename && image?.url)
        .map((image, imageIndex) => ({
          filename: image.filename,
          url: image.url,
          alt: image.alt || `${name.trim()} variant ${index + 1}`,
          isPrimary: imageIndex === 0,
          order: imageIndex
        }));

      const newVariantImages = files
        .filter(file => file.fieldname === `variantImages[${index}]`)
        .map((file, imageIndex) =>
          makeImage(
            file,
            `${name.trim()} variant ${index + 1}`,
            retainedVariantImages.length + imageIndex
          )
        );

      return {
        sku: variant.sku,
        price: Number(variant.price),
        regularPrice: Number(variant.regularPrice),
        stock: Number(variant.stock),

        attributes: asArray(variant.attributes).filter(
          item => item?.name?.trim() && item?.value?.trim()
        ),

        images: [...retainedVariantImages, ...newVariantImages],
        isActive: variant.isActive !== 'false'
      };
    });

    const specifications = asArray(body.specifications)
      .filter(item => item?.name?.trim() && item?.value?.trim())
      .map(item => ({
        name: item.name.trim(),
        value: item.value.trim()
      }));

    product.name = name.trim();
    product.description = description.trim();
    product.category = category;
    product.images = images;
    product.variants = formattedVariants;
    product.specifications = specifications;
    product.isListed = String(body.isListed).toLowerCase() === 'true';

    await product.save();

    return res.redirect(
      '/admin/products?success=Product updated successfully'
    );

  } catch (error) {
    console.error('Update product error:', error);
    cleanupFiles(files);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];

      const message = field === 'slug'
        ? 'A product with a similar name already exists'
        : field === 'variants.sku'
          ? 'One or more SKU values already exist'
          : 'Duplicate product information';

      return res.redirect(
        `${editUrl}?error=${encodeURIComponent(message)}`
      );
    }

    if (error.name === 'ValidationError') {
      const message = Object.values(error.errors)
        .map(item => item.message)
        .join(', ');

      return res.redirect(
        `${editUrl}?error=${encodeURIComponent(message)}`
      );
    }

    return res.redirect(
      `${editUrl}?error=Unable to update product`
    );
  }
};


// ==========================================
// SOFT DELETE PRODUCT
// ==========================================

const deleteProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!validId(productId)) {
      return res.redirect('/admin/products?error=Invalid product');
    }

    const product = await Product.findOne({
      _id: productId,
      isDeleted: false
    });

    if (!product) {
      return res.redirect('/admin/products?error=Product not found');
    }

    product.isDeleted = true;
    product.isListed = false;

    await product.save();

    return res.redirect(
      '/admin/products?success=Product deleted successfully'
    );

  } catch (error) {
    console.error('Delete product error:', error);

    return res.redirect(
      '/admin/products?error=Unable to delete product'
    );
  }
};


// ==========================================
// UPDATE PRODUCT STOCK
// ==========================================

const updateProductStock = async (req, res) => {
  try {
    const { productId } = req.params;
    const { variantId, stock } = req.body;

    const newStock = Number(stock);

    if (
      !mongoose.Types.ObjectId.isValid(productId) ||
      !mongoose.Types.ObjectId.isValid(variantId) ||
      stock === '' ||
      !Number.isSafeInteger(newStock) ||
      newStock < 0
    ) {
      return res.redirect('/admin/products?error=Invalid stock details');
    }

    const product = await Product.findOne({
      _id: productId,
      isDeleted: false
    });

    if (!product) {
      return res.redirect('/admin/products?error=Product not found');
    }

    const variant = product.variants.id(variantId);

    if (!variant) {
      return res.redirect('/admin/products?error=Variant not found');
    }

    variant.stock = newStock;

    await product.save();

    return res.redirect(
      '/admin/products?success=Stock updated successfully'
    );

  } catch (error) {
    console.error('Update product stock error:', error);

    return res.redirect(
      '/admin/products?error=Unable to update stock'
    );
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getProducts,
  getAddProduct,
  createProduct,
  toggleProductStatus,
  getViewProduct,
  getEditProduct,
  updateProduct,
  deleteProduct,
  updateProductStock
};
