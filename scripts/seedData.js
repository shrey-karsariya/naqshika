const mongoose = require('mongoose');
const Product = require('../models/Product');
const User = require('../models/User');
require('dotenv').config();

const sampleProducts = [
    {
        name: "Zari Embroidered Kurta",
        description: "Elegant kurta with intricate zari embroidery work. Perfect for festive occasions and special events.",
        category: "kurtas",
        price: 3499,
        sku: "NK-ZEK-001",
        images: [
            { url: "/uploads/products/zari-kurta-1.jpg", alt: "Zari Embroidered Kurta Front", isPrimary: true },
            { url: "/uploads/products/zari-kurta-2.jpg", alt: "Zari Embroidered Kurta Detail", isPrimary: false }
        ],
        colors: [
            { name: "Royal Blue", code: "#1e3a8a", images: ["/uploads/products/zari-kurta-blue.jpg"] },
            { name: "Emerald Green", code: "#065f46", images: ["/uploads/products/zari-kurta-green.jpg"] }
        ],
        sizes: [
            { size: "S", stock: 15, measurements: { chest: 36, waist: 34, length: 42 } },
            { size: "M", stock: 20, measurements: { chest: 38, waist: 36, length: 42 } },
            { size: "L", stock: 18, measurements: { chest: 40, waist: 38, length: 44 } },
            { size: "XL", stock: 12, measurements: { chest: 42, waist: 40, length: 44 } }
        ],
        fabric: "Pure Cotton",
        embroideryType: "zari",
        careInstructions: ["Dry clean only", "Iron on reverse side", "Store in cool, dry place"],
        features: ["Hand-embroidered zari work", "Pure cotton fabric", "Traditional craftsmanship"],
        isCustomizable: true,
        customizationOptions: {
            embroidery: { available: true, additionalCost: 800, placements: ["front-center", "sleeve", "collar"] }
        },
        tags: ["festive", "traditional", "zari", "handcrafted"],
        isNewArrival: true,
        isBestseller: true,
        rating: { average: 4.8, count: 24 }
    },
    {
        name: "Chikankari Anarkali",
        description: "Beautiful anarkali with traditional chikankari embroidery from Lucknow. Flowing silhouette perfect for celebrations.",
        category: "kurtis",
        price: 2899,
        sku: "NK-CHA-002",
        images: [
            { url: "/uploads/products/chikan-anarkali-1.jpg", alt: "Chikankari Anarkali", isPrimary: true }
        ],
        colors: [
            { name: "Off White", code: "#faf9f6", images: ["/uploads/products/chikan-anarkali-white.jpg"] },
            { name: "Powder Pink", code: "#f8bbd9", images: ["/uploads/products/chikan-anarkali-pink.jpg"] }
        ],
        sizes: [
            { size: "S", stock: 10, measurements: { chest: 36, waist: 34, length: 48 } },
            { size: "M", stock: 15, measurements: { chest: 38, waist: 36, length: 48 } },
            { size: "L", stock: 12, measurements: { chest: 40, waist: 38, length: 50 } }
        ],
        fabric: "Cotton Voile",
        embroideryType: "chikankari",
        careInstructions: ["Hand wash recommended", "Dry in shade", "Iron with care"],
        features: ["Authentic Lucknowi chikankari", "Flowing anarkali cut", "Breathable cotton voile"],
        isCustomizable: false,
        tags: ["chikankari", "anarkali", "traditional", "lucknow"],
        isNewArrival: true,
        rating: { average: 4.6, count: 18 }
    },
    {
        name: "Banjara Patchwork Jacket",
        description: "Unique jacket featuring traditional Banjara patchwork and mirror embellishments. A fusion of heritage and contemporary style.",
        category: "accessories",
        price: 4200,
        sku: "NK-BPJ-003",
        images: [
            { url: "/uploads/products/banjara-jacket-1.jpg", alt: "Banjara Patchwork Jacket", isPrimary: true }
        ],
        colors: [
            { name: "Multi Color", code: "#multicolor", images: ["/uploads/products/banjara-jacket-multi.jpg"] }
        ],
        sizes: [
            { size: "S", stock: 8, measurements: { chest: 36, length: 24 } },
            { size: "M", stock: 12, measurements: { chest: 38, length: 25 } },
            { size: "L", stock: 10, measurements: { chest: 40, length: 26 } }
        ],
        fabric: "Cotton with Mirror Work",
        embroideryType: "mirror-work",
        careInstructions: ["Dry clean recommended", "Handle mirrors with care", "Store flat"],
        features: ["Authentic Banjara patchwork", "Mirror embellishments", "Versatile styling"],
        isCustomizable: true,
        customizationOptions: {
            embroidery: { available: true, additionalCost: 600, placements: ["back-center", "sleeve"] }
        },
        tags: ["banjara", "patchwork", "mirror-work", "fusion", "jacket"],
        isFeatured: true,
        rating: { average: 4.7, count: 15 }
    },
    {
        name: "Handwoven Silk Saree",
        description: "Exquisite handwoven silk saree with traditional motifs. A timeless piece for special occasions.",
        category: "sarees",
        price: 5999,
        sku: "NK-HSS-004",
        images: [
            { url: "/uploads/products/silk-saree-1.jpg", alt: "Handwoven Silk Saree", isPrimary: true }
        ],
        colors: [
            { name: "Deep Maroon", code: "#800020", images: ["/uploads/products/silk-saree-maroon.jpg"] },
            { name: "Golden Yellow", code: "#ffd700", images: ["/uploads/products/silk-saree-gold.jpg"] }
        ],
        sizes: [
            { size: "Free Size", stock: 6, measurements: { length: 550 } }
        ],
        fabric: "Pure Silk",
        embroideryType: "thread-work",
        careInstructions: ["Dry clean only", "Store with muslin cloth", "Avoid direct sunlight"],
        features: ["Handwoven silk", "Traditional motifs", "Rich texture"],
        isCustomizable: false,
        tags: ["silk", "saree", "handwoven", "traditional", "luxury"],
        isBestseller: true,
        rating: { average: 4.9, count: 31 }
    },
    {
        name: "Men's Embroidered Kurta",
        description: "Sophisticated men's kurta with subtle embroidery. Perfect for festivals and formal occasions.",
        category: "mens-kurtas",
        price: 2999,
        sku: "NK-MEK-005",
        images: [
            { url: "/uploads/products/mens-kurta-1.jpg", alt: "Men's Embroidered Kurta", isPrimary: true }
        ],
        colors: [
            { name: "Ivory", code: "#fffff0", images: ["/uploads/products/mens-kurta-ivory.jpg"] },
            { name: "Navy Blue", code: "#000080", images: ["/uploads/products/mens-kurta-navy.jpg"] }
        ],
        sizes: [
            { size: "M", stock: 15, measurements: { chest: 40, length: 44 } },
            { size: "L", stock: 18, measurements: { chest: 42, length: 46 } },
            { size: "XL", stock: 12, measurements: { chest: 44, length: 46 } },
            { size: "XXL", stock: 8, measurements: { chest: 46, length: 48 } }
        ],
        fabric: "Cotton Silk",
        embroideryType: "thread-work",
        careInstructions: ["Machine wash cold", "Iron on medium heat", "Hang dry"],
        features: ["Subtle embroidery", "Cotton silk blend", "Classic fit"],
        isCustomizable: true,
        customizationOptions: {
            embroidery: { available: true, additionalCost: 500, placements: ["front-center", "collar"] }
        },
        tags: ["mens", "kurta", "formal", "embroidered"],
        isNewArrival: true,
        rating: { average: 4.5, count: 12 }
    }
];

const seedDatabase = async () => {
    try {
        // Connect to database
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/naqshika');
        console.log('Connected to MongoDB');

        // Clear existing data
        await Product.deleteMany({});
        console.log('Cleared existing products');

        // Insert sample products
        await Product.insertMany(sampleProducts);
        console.log('Sample products inserted');

        // Create admin user if doesn't exist
        const adminExists = await User.findOne({ email: 'admin@naqshika.com' });
        if (!adminExists) {
            const admin = new User({
                name: 'Admin User',
                email: 'admin@naqshika.com',
                password: 'admin123',
                role: 'admin',
                isEmailVerified: true
            });
            await admin.save();
            console.log('Admin user created');
        }

        console.log('Database seeded successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
};

seedDatabase();
