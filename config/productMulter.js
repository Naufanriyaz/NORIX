
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { randomUUID } = require('crypto');

// ==========================================
// UPLOAD DIRECTORIES
// ==========================================

const mainImagePath = path.join(
  __dirname,
  '../public/uploads/products/main'
);

const variantImagePath = path.join(
  __dirname,
  '../public/uploads/products/variants'
);

// Create folders automatically
[mainImagePath, variantImagePath].forEach(folder => {
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }
});

// ==========================================
// FILE STORAGE
// ==========================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'productImages') {
      return cb(null, mainImagePath);
    }

    if (/^variantImages\[\d+\]$/.test(file.fieldname)) {
      return cb(null, variantImagePath);
    }

    return cb(new Error('Invalid image field.'));
  },

  filename: (req, file, cb) => {
    const filename = `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`;
    cb(null, filename);
  }
});

// ==========================================
// FILE TYPE VALIDATION
// ==========================================

const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const fileFilter = (req, file, cb) => {
  if (!allowedTypes.includes(file.mimetype)) {
    return cb(
      new Error('Only JPG, PNG and WEBP images are allowed.')
    );
  }

  cb(null, true);
};

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const uploadProductImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 30
  }
}).any();

// ==========================================
// IMAGE VERIFICATION AND PROCESSING
// ==========================================

const processProductImages = async (req, res, next) => {
  const files = req.files || [];
  const processedFiles = [];

  try {
    const { fileTypeFromFile } = await import('file-type');

    for (const file of files) {
      // Verify actual file content
      const fileType = await fileTypeFromFile(file.path);

      if (!fileType || !allowedTypes.includes(fileType.mime)) {
        throw new Error(
          'Invalid image file. Upload genuine JPG, PNG or WEBP images.'
        );
      }

      // Generate WebP filename
      const filename = `${path.parse(file.filename).name}.webp`;

      const newPath = path.join(
        file.destination,
        filename
      );

      const tempPath = `${newPath}.tmp`;

      // Resize and optimize image
      await sharp(file.path, { failOn: 'error' })
        .rotate()
        .resize({
          width: 1200,
          height: 1200,
          fit: 'inside',
          withoutEnlargement: true
        })
        .webp({
          quality: 82,
          effort: 4
        })
        .toFile(tempPath);

      // Replace original image
      fs.renameSync(tempPath, newPath);
      fs.unlinkSync(file.path);

      // Update file information
      file.filename = filename;
      file.path = newPath;
      file.mimetype = 'image/webp';
      file.url = `/uploads/products/${file.fieldname === 'productImages'
        ? 'main'
        : 'variants'}/${filename}`;

      processedFiles.push(file);
    }

    req.files = processedFiles;

    next();

  } catch (error) {
    console.error('Product image processing error:', error);

    // Remove uploaded and processed files
    for (const file of files) {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }

    for (const file of processedFiles) {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }

    return res.status(400).send(
      'Unable to process images. Please upload valid JPG, PNG or WEBP files.'
    );
  }
};

module.exports = {
  uploadProductImages,
  processProductImages
};
