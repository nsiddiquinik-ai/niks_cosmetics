const express = require('express');
const multer = require('multer');
const { uploadBuffer } = require('../config/cloudinary');
const requireAdmin = require('../middleware/adminAuth');

const router = express.Router();

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 95 * 1024 * 1024 }, // Cloudinary free plan caps video at 100MB
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.includes(file.mimetype) || VIDEO_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Unsupported file type'));
  },
});

// POST /api/upload - admin only - uploads one image/video to Cloudinary.
// Response shape matches the old local-disk upload route ({ type, src })
// so the admin UI needs no changes beyond pointing at this endpoint.
router.post('/', requireAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided (field name: file)' });
    const result = await uploadBuffer(req.file.buffer);
    const type = VIDEO_TYPES.includes(req.file.mimetype) ? 'video' : 'image';
    res.json({ type, src: result.secure_url, publicId: result.public_id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message === 'Unsupported file type' ? err.message : 'Upload failed' });
  }
});

module.exports = router;
