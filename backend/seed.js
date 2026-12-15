import connectDB from './src/config/db.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './src/models/User.js';
import Bill from './src/models/Bill.js';
import Expense from './src/models/Expense.js';
import Complaint from './src/models/Complaint.js';

const seed = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Bill.deleteMany({}),
    Expense.deleteMany({}),
    Complaint.deleteMany({}),
  ]);

  const password = await bcrypt.hash('123456', await bcrypt.genSalt(10));

  const [admin, rahul, priya] = await User.create([
    { fullName: 'Admin Secretary', email: 'admin@society.com', password, role: 'admin', blockName: 'Block A', flatNumber: 'A-001' },
    { fullName: 'Rahul Sharma', email: 'rahul@society.com', password, role: 'resident', blockName: 'Block A', flatNumber: 'A-101' },
    { fullName: 'Priya Patel', email: 'priya@society.com', password, role: 'resident', blockName: 'Block B', flatNumber: 'B-202' },
  ]);

  const pastDue = new Date(Date.now() - 5 * 86400000);
  const futureDue = new Date(Date.now() + 10 * 86400000);

  await Bill.create([
    { title: 'December Maintenance', amount: 2500, lateFee: 100, dueDate: futureDue, resident: admin._id, flatNumber: 'A-001', blockName: 'Block A', status: 'pending' },
    { title: 'December Maintenance', amount: 2500, lateFee: 100, dueDate: pastDue, resident: rahul._id, flatNumber: 'A-101', blockName: 'Block A', status: 'pending' },
    { title: 'November Maintenance', amount: 2500, lateFee: 100, lateFeeApplied: 0, totalPaid: 2500, dueDate: pastDue, resident: priya._id, flatNumber: 'B-202', blockName: 'Block B', status: 'paid', paymentMethod: 'razorpay', transactionId: 'PAY_SEED_B202', paymentDate: new Date() },
    { title: 'November Maintenance', amount: 2500, lateFee: 100, lateFeeApplied: 0, totalPaid: 2500, dueDate: pastDue, resident: rahul._id, flatNumber: 'A-101', blockName: 'Block A', status: 'paid', paymentMethod: 'upi', transactionId: 'OFFLINE_SEED_A101', paymentDate: new Date() },
  ]);

  await Expense.create([
    { title: 'Watchman Salary (Nov)', category: 'Security', amount: 1800, vendorName: 'Apex Guard Services', receiptImageUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=600&q=80', spentBy: admin._id },
    { title: 'Lift Quarterly AMC', category: 'Maintenance', amount: 1200, vendorName: 'Kone Elevators Care', receiptImageUrl: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=600&q=80', spentBy: admin._id },
  ]);

  await Complaint.create([
    { title: 'Block A Lift Door Slow', description: 'Ground floor lift door takes 10 seconds to close.', category: 'Lift', priority: 'high', resident: rahul._id, flatNumber: 'A-101', blockName: 'Block A', status: 'In Progress', resolutionNote: 'Technician scheduled tomorrow at 11 AM.' },
    { title: 'Parking Gate Light Flickering', description: 'Main entry gate LED tube is flickering at night.', category: 'Electricity', priority: 'medium', resident: priya._id, flatNumber: 'B-202', blockName: 'Block B', status: 'Pending' },
  ]);

  console.log('✅ Seeded 3 users (admin@society.com, rahul@society.com, priya@society.com / 123456), 4 bills, 2 verified expenses, 2 complaints');
  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error('[Seed Error]:', err);
  process.exit(1);
});
