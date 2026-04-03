import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { User } from './models.ts';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/inventory-db';

export async function connectDB() {
  if (mongoose.connection.readyState >= 1) return;

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB Atlas');

    // Ensure demo users exist
    const password = await bcrypt.hash('password123', 10);
    
    const demoUsers = [
      { name: 'Super Admin', email: 'superadmin@neoteric.com', password, role: 'Super Admin' },
      { name: 'Director', email: 'director@neoteric.com', password, role: 'Director' },
      { name: 'AGM', email: 'agm@neoteric.com', password, role: 'AGM' },
      { name: 'Project Manager', email: 'projectmanager@neoteric.com', password, role: 'Project Manager' },
      { name: 'Store Incharge', email: 'storeincharge@neoteric.com', password, role: 'Store Incharge' },
      { name: 'Store Incharge Inward', email: 'inward@neoteric.com', password, role: 'Store Incharge Inward' },
      { name: 'Store Incharge Outward', email: 'outward@neoteric.com', password, role: 'Store Incharge Outward' },
      { name: 'Auditor', email: 'auditor@neoteric.com', password, role: 'Auditor' },
    ];

    for (const demoUser of demoUsers) {
      const existingUser = await User.findOne({ email: demoUser.email });
      if (!existingUser) {
        console.log(`Seeding demo user: ${demoUser.email}`);
        await User.create({
          ...demoUser,
          status: 'Active'
        });
      }
    }
  } catch (error) {
    console.error('MongoDB connection error:', error);
    // Don't exit process here, let the app try to run
  }
}
