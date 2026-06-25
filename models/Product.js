const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    category: {
        type: String,
        required: true,
        enum: ['kurtas', 'kurtis', 'sarees', 'blouses', 'mens-kurtas', 'accessories', 'dupattas']
    },
    subcategory: {
        type: String,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    originalPrice: {
        type: Number,
        min: 0
    },
    discount: {
        type: Number,
        min: 0,
        max: 100,
        default: 0
    },
    images: [{
        url: String,
        alt: String,
        isPrimary: {
            type: Boolean,
            default: false
        }
    }],
    colors: [{
        name: String,
        code: String,
        images: [String]
    }],
    sizes: [{
        size: {
            type: String,
            enum: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size']
        },
        stock: {
            type: Number,
            default: 0,
            min: 0
        },
        measurements: {
            chest: Number,
            waist: Number,
            hip: Number,
            length: Number,
            sleeve: Number
        }
    }],
    fabric: {
        type: String,
        trim: true
    },
    embroideryType: {
        type: String,
        enum: ['chikankari', 'zari', 'phulkari', 'banjara', 'mirror-work', 'thread-work', 'none'],
        default: 'none'
    },
    careInstructions: [String],
    features: [String],
    isCustomizable: {
        type: Boolean,
        default: false
    },
    customizationOptions: {
        embroidery: {
            available: Boolean,
            additionalCost: Number,
            placements: [String]
        },
        sizing: {
            available: Boolean,
            additionalCost: Number
        }
    },
    tags: [String],
    sku: {
        type: String,
        unique: true,
        required: true
    },
    weight: Number,
    dimensions: {
        length: Number,
        width: Number,
        height: Number
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isFeatured: {
        type: Boolean,
        default: false
    },
    isNewArrival: {
        type: Boolean,
        default: false
    },
    isBestseller: {
        type: Boolean,
        default: false
    },
    rating: {
        average: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },
        count: {
            type: Number,
            default: 0
        }
    },
    reviews: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        comment: String,
        images: [String],
        isVerifiedPurchase: {
            type: Boolean,
            default: false
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    seoTitle: String,
    seoDescription: String,
    seoKeywords: [String]
}, {
    timestamps: true
});

// Indexes for better performance
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ price: 1 });
productSchema.index({ 'rating.average': -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ sku: 1 });

// Calculate total stock
productSchema.virtual('totalStock').get(function() {
    return this.sizes.reduce((total, size) => total + size.stock, 0);
});

// Calculate discounted price
productSchema.virtual('discountedPrice').get(function() {
    if (this.discount > 0) {
        return this.price - (this.price * this.discount / 100);
    }
    return this.price;
});

productSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Product', productSchema);
