
const mongoose = require('mongoose');


// ==========================================
// IMAGE SCHEMA
// ==========================================

const imageSchema = new mongoose.Schema({
  filename: {
    type: String,
    required: true,
    trim: true
  },

  url: {
    type: String,
    required: true,
    trim: true
  },

  alt: {
    type: String,
    trim: true,
    default: ''
  },

  isPrimary: {
    type: Boolean,
    default: false
  },

  order: {
    type: Number,
    default: 0,
    min: 0
  }

}, { _id: true });


// ==========================================
// VARIANT ATTRIBUTE SCHEMA
// ==========================================

const attributeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  value: {
    type: String,
    required: true,
    trim: true
  }

}, { _id: false });


// ==========================================
// PRODUCT VARIANT SCHEMA
// ==========================================

const variantSchema = new mongoose.Schema({
  sku: {
    type: String,
    required: true,
    trim: true,
    uppercase: true
  },

  attributes: {
    type: [attributeSchema],
    default: []
  },

  price: {
    type: Number,
    required: true,
    min: 0.01
  },

  regularPrice: {
    type: Number,
    required: true,
    min: 0.01
  },

  stock: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Stock must be a whole number'
    }
  },

  images: {
    type: [imageSchema],
    default: []
  },

  isActive: {
    type: Boolean,
    default: true
  }

}, { timestamps: true });


// ==========================================
// PRODUCT SPECIFICATION SCHEMA
// ==========================================

const specificationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  value: {
    type: String,
    required: true,
    trim: true
  }

}, { _id: true });


// ==========================================
// MAIN PRODUCT SCHEMA
// ==========================================

const productSchema = new mongoose.Schema({

  // BASIC PRODUCT INFORMATION

  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 150
  },

  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },

  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 3000
  },



  // CATEGORY RELATIONSHIP

  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },


  // PRODUCT IMAGES

  images: {
    type: [imageSchema],
    default: [],
    validate: {
      validator: function (images) {
        return images.length >= 1;
      },
      message: 'At least one product image is required'
    }
  },


  // TECHNICAL SPECIFICATIONS

  specifications: {
    type: [specificationSchema],
    default: []
  },


  // PRODUCT VARIANTS

  variants: {
    type: [variantSchema],
    required: true,
    validate: [
      {
        validator: function (variants) {
          return variants.length >= 1;
        },
        message: 'At least one product variant is required'
      },
      {
        validator: function (variants) {
          const skus = variants.map(variant =>
            variant.sku.trim().toUpperCase()
          );

          return new Set(skus).size === skus.length;
        },
        message: 'Duplicate SKUs are not allowed within a product'
      }
    ]
  },


  // PRODUCT STATUS

  isListed: {
    type: Boolean,
    default: true
  },

  isDeleted: {
    type: Boolean,
    default: false
  }

}, {
  timestamps: true
});


// ==========================================
// SLUG GENERATION
// ==========================================

productSchema.pre('validate', function () {

  if (this.isModified('name') && this.name) {

    this.slug = this.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  }

});


// ==========================================
// VARIANT PRICE VALIDATION
// ==========================================

variantSchema.pre('validate', function () {

  if (
    this.price != null &&
    this.regularPrice != null &&
    this.regularPrice < this.price
  ) {
    this.invalidate(
      'regularPrice',
      'Regular price cannot be lower than selling price'
    );
  }

});


// ==========================================
// DATABASE INDEXES
// ==========================================

// Unique product URL
productSchema.index(
  { slug: 1 },
  { unique: true, name: 'product_slug_unique' }
);

// Unique SKU across different products
productSchema.index(
  { 'variants.sku': 1 },
  { unique: true, name: 'product_variant_sku_unique' }
);

// Product listing and filtering
productSchema.index(
  { category: 1, isListed: 1, isDeleted: 1 }
);

productSchema.index(
  { isListed: 1, isDeleted: 1 }
);

// Newest products first
productSchema.index(
  { createdAt: -1 }
);


// ==========================================
// EXPORT MODEL
// ==========================================

module.exports = mongoose.model('Product', productSchema);
