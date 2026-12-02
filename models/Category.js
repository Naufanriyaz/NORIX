
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    minlength: 2,
    maxlength: 50
  },

  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true
  },

  description: {
    type: String,
    trim: true,
    maxlength: 300,
    default: ''
  },

  image: {
    type: String,
    default: ''
  },

  isListed: {
    type: Boolean,
    default: true
  },

  isDeleted: {
    type: Boolean,
    default: false
  }

}, { timestamps: true });


// Generate slug automatically before validation
categorySchema.pre('validate', function () {
  if (this.isModified('name') && this.name) {
    this.slug = this.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
});


module.exports = mongoose.model('Category', categorySchema);
