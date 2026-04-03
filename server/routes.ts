import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { 
  Inventory, Catalogue, Vendor, PurchaseOrder, 
  MaterialPlan, GRN, Inward, Outward, InwardReturn, OutwardReturn, WriteOff, User, StockCheckReport 
} from './models.ts';
import { broadcast } from './broadcaster.ts';
import { upload } from './cloudinary.ts';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Auth Routes
router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();
    res.status(201).json({ success: true, message: 'User registered successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const trimmedEmail = email?.trim().toLowerCase();
    const user = await User.findOne({ email: trimmedEmail });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https',
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });
    res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/auth/me', async (req, res) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: user });
  } catch (error: any) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
});

router.post('/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out successfully' });
});

// Auth Middleware
const protect = async (req: any, res: any, next: any) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    const decoded: any = jwt.verify(token, JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'Not authorized' });
  }
};

// Image upload endpoint
router.post('/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    res.json({ url: (req.file as any).path });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

// Helper to create CRUD routes
const createCrudRoutes = (model: any, path: string, publicMethods: string[] = []) => {
  const isPublic = (method: string) => publicMethods.includes(method);

  router.get(`/${path}`, isPublic('GET') ? (req: any, res: any, next: any) => next() : protect, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const skip = (page - 1) * limit;
      const fields = (req.query.fields as string) || '';

      const items = await model.find()
        .select(fields)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await model.countDocuments();

      res.json({
        success: true,
        data: items,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit)
        }
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  router.post(`/${path}`, isPublic('POST') ? (req: any, res: any, next: any) => next() : protect, async (req, res) => {
    try {
      const item = new model(req.body);
      const savedItem = await item.save();
      broadcast({ type: 'DATA_UPDATED', path });
      res.status(201).json({ success: true, data: savedItem });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  });

  router.put(`/${path}/:id(*)`, isPublic('PUT') ? (req: any, res: any, next: any) => next() : protect, async (req, res) => {
    try {
      const id = req.params.id || req.params[0];
      let updatedItem = await model.findOneAndUpdate(
        { id: id }, 
        req.body, 
        { new: true }
      );
      
      if (!updatedItem) {
        // Try by SKU for some models
        updatedItem = await model.findOneAndUpdate(
          { sku: id },
          req.body,
          { new: true }
        );
      }

      if (!updatedItem) {
        return res.status(404).json({ success: false, message: 'Item not found' });
      }

      broadcast({ type: 'DATA_UPDATED', path });
      res.json({ success: true, data: updatedItem });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  });

  router.delete(`/${path}/:id(*)`, isPublic('DELETE') ? (req: any, res: any, next: any) => next() : protect, async (req, res) => {
    try {
      const id = req.params.id || req.params[0];
      let deletedItem = await model.findOneAndDelete({ id: id });
      
      if (!deletedItem) {
        deletedItem = await model.findOneAndDelete({ sku: id });
      }

      if (!deletedItem) {
        return res.status(404).json({ success: false, message: 'Item not found' });
      }

      broadcast({ type: 'DATA_UPDATED', path });
      res.json({ success: true, message: 'Item deleted' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });
};

createCrudRoutes(Inventory, 'inventory', ['GET', 'PUT']);
createCrudRoutes(Catalogue, 'catalogue');
createCrudRoutes(Vendor, 'vendors', ['GET']);
createCrudRoutes(PurchaseOrder, 'pos');
createCrudRoutes(MaterialPlan, 'planning');
createCrudRoutes(GRN, 'grn');
createCrudRoutes(Inward, 'inward', ['GET', 'POST']);
createCrudRoutes(Outward, 'outward', ['GET', 'POST']);
createCrudRoutes(InwardReturn, 'inward-returns');
createCrudRoutes(OutwardReturn, 'outward-returns');
createCrudRoutes(WriteOff, 'writeoffs');
createCrudRoutes(StockCheckReport, 'stock-check-reports');

// Stock Check Audit endpoint
router.post('/stock-check', protect, async (req: any, res: any) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { report } = req.body;
    
    // 1. Create the report
    const newReport = new StockCheckReport({
      ...report,
      performedBy: req.user.name
    });
    await newReport.save({ session });

    // 2. Update inventory for each item
    for (const item of report.items) {
      await Inventory.findOneAndUpdate(
        { sku: item.sku },
        { liveStock: item.physicalStock },
        { session }
      );
    }

    await session.commitTransaction();
    session.endSession();

    broadcast({ type: 'DATA_UPDATED', path: 'inventory' });
    broadcast({ type: 'DATA_UPDATED', path: 'stock-check-reports' });

    res.status(201).json({ success: true, data: newReport });
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ success: false, message: error.message });
  }
});

// Stats endpoint for dashboard
router.get('/stats', protect, async (req, res) => {
  try {
    const [
      totalSKUs,
      inStock,
      reusable,
      pendingPOs,
      lowStockItems,
      pendingWriteOffs,
      outOfStock,
      categories
    ] = await Promise.all([
      Inventory.countDocuments(),
      Inventory.countDocuments({ liveStock: { $gt: 0 } }),
      Inventory.countDocuments({ 
        condition: { $in: ["Good", "Needs Repair"] }, 
        liveStock: { $gt: 0 } 
      }),
      PurchaseOrder.countDocuments({ 
        status: { $in: ["Pending L1", "Pending L2"] } 
      }),
      Inventory.aggregate([
        {
          $lookup: {
            from: 'catalogues',
            localField: 'sku',
            foreignField: 'sku',
            as: 'catalogue'
          }
        },
        { $unwind: '$catalogue' },
        {
          $project: {
            isLowStock: { $lte: ['$liveStock', '$catalogue.minStock'] }
          }
        },
        { $match: { isLowStock: true } },
        { $count: 'count' }
      ]),
      WriteOff.countDocuments({ status: "Pending" }),
      Inventory.countDocuments({ liveStock: 0 }),
      Inventory.distinct('category')
    ]);

    const lowStockCount = lowStockItems.length > 0 ? lowStockItems[0].count : 0;

    res.json({
      success: true,
      data: {
        totalSKUs,
        inStock,
        reusable,
        pendingPOs,
        lowStockCount,
        pendingWriteOffs,
        outOfStock,
        categoriesCount: categories.length
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Seed data endpoint
router.post('/seed', protect, async (req, res) => {
  try {
    const { SEED_INVENTORY, SEED_CATALOGUE, SEED_VENDORS, SEED_POS } = req.body;
    
    await Inventory.deleteMany({});
    await Inventory.insertMany(SEED_INVENTORY);
    
    await Catalogue.deleteMany({});
    await Catalogue.insertMany(SEED_CATALOGUE);
    
    await Vendor.deleteMany({});
    await Vendor.insertMany(SEED_VENDORS);
    
    await PurchaseOrder.deleteMany({});
    await PurchaseOrder.insertMany(SEED_POS);
    
    broadcast({ type: 'DATA_UPDATED', path: 'all' });
    res.json({ message: 'Database seeded successfully' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
