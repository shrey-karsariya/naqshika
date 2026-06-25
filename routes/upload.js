const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let uploadPath = uploadsDir;
        
        if (file.fieldname === 'productImages') {
            uploadPath = path.join(uploadsDir, 'products');
        } else if (file.fieldname === 'embroideryDesign') {
            uploadPath = path.join(uploadsDir, 'embroidery');
        } else if (file.fieldname === 'userAvatar') {
            uploadPath = path.join(uploadsDir, 'avatars');
        }
        
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Check file type
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Upload product images (admin only)
router.post('/product-images', authenticateToken, requireAdmin, upload.array('productImages', 10), (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'No files uploaded' });
        }

        const uploadedFiles = req.files.map(file => ({
            filename: file.filename,
            originalName: file.originalname,
            url: `/uploads/products/${file.filename}`,
            size: file.size
        }));

        res.json({
            message: 'Product images uploaded successfully',
            files: uploadedFiles
        });
    } catch (error) {
        console.error('Product image upload error:', error);
        res.status(500).json({ message: 'Server error uploading images' });
    }
});

// Upload embroidery design
router.post('/embroidery-design', authenticateToken, upload.single('embroideryDesign'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const uploadedFile = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            url: `/uploads/embroidery/${req.file.filename}`,
            size: req.file.size
        };

        res.json({
            message: 'Embroidery design uploaded successfully',
            file: uploadedFile
        });
    } catch (error) {
        console.error('Embroidery design upload error:', error);
        res.status(500).json({ message: 'Server error uploading design' });
    }
});

// Upload user avatar
router.post('/avatar', authenticateToken, upload.single('userAvatar'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const uploadedFile = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            url: `/uploads/avatars/${req.file.filename}`,
            size: req.file.size
        };

        res.json({
            message: 'Avatar uploaded successfully',
            file: uploadedFile
        });
    } catch (error) {
        console.error('Avatar upload error:', error);
        res.status(500).json({ message: 'Server error uploading avatar' });
    }
});

// Delete uploaded file (admin only)
router.delete('/file/:filename', authenticateToken, requireAdmin, (req, res) => {
    try {
        const { filename } = req.params;
        const { folder } = req.query; // products, embroidery, or avatars
        
        const filePath = path.join(uploadsDir, folder || '', filename);
        
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            res.json({ message: 'File deleted successfully' });
        } else {
            res.status(404).json({ message: 'File not found' });
        }
    } catch (error) {
        console.error('Delete file error:', error);
        res.status(500).json({ message: 'Server error deleting file' });
    }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ message: 'File too large. Maximum size is 5MB.' });
        }
        if (error.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({ message: 'Too many files. Maximum is 10 files.' });
        }
    }
    
    if (error.message === 'Only image files are allowed') {
        return res.status(400).json({ message: 'Only image files are allowed' });
    }
    
    next(error);
});

module.exports = router;
