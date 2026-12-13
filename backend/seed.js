import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });

import User from './src/models/User.js';
import Block from './src/models/Block.js';
import Flat from './src/models/Flat.js';
import MaintenanceBill from './src/models/MaintenanceBill.js';
import Payment from './src/models/Payment.js';
import ElectricityBill from './src/models/ElectricityBill.js';
import Announcement from './src/models/Announcement.js';
import Complaint from './src/models/Complaint.js';
import Notification from './src/models/Notification.js';
import ActivityLog from './src/models/ActivityLog.js';

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('[Seed]: Connected to MongoDB Atlas');

    await User.deleteMany({});
    await Block.deleteMany({});
    await Flat.deleteMany({});
    await MaintenanceBill.deleteMany({});
    await Payment.deleteMany({});
    await ElectricityBill.deleteMany({});
    await Announcement.deleteMany({});
    await Complaint.deleteMany({});
    await Notification.deleteMany({});
    await ActivityLog.deleteMany({});

    console.log('[Seed]: Cleared existing database collections');

    const salt = await bcrypt.genSalt(10);
    const adminPassword = await bcrypt.hash('Admin@123', salt);
    const secPassword = await bcrypt.hash('Sec@123', salt);
    const residentPassword = await bcrypt.hash('Resident@123', salt);

    const admin = await User.create({
      fullName: 'Main Secretary (Admin)',
      email: 'admin@society.com',
      password: adminPassword,
      phone: '+91 9876543210',
      role: 'admin',
      accountStatus: 'active',
      profileImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    });

    const blockNames = [
      'Block A', 'Block B', 'Block C', 'Block D', 'Block E', 'Block F',
      'Block G', 'Block H', 'Block I', 'Block J', 'Block K', 'Block L', 'Block M',
    ];
    const secretaryNames = [
      'Rajesh Sharma', 'Vikram Mehta', 'Ananya Roy', 'Deepak Verma',
      'Siddharth Patel', 'Kavita Singh', 'Manoj Joshi', 'Neelam Gupta',
      'Arjun Nair', 'Pooja Iyer', 'Rohan Saxena', 'Sanjay Bhatia', 'Alok Pandey',
    ];

    const createdBlocks = [];
    const createdSecretaries = [];

    for (let i = 0; i < blockNames.length; i++) {
      const bName = blockNames[i];
      const secEmail = `sec.${bName.toLowerCase().replace(' ', '')}@society.com`;

      const secUser = await User.create({
        fullName: `${secretaryNames[i]} (${bName} Secretary)`,
        email: secEmail,
        password: secPassword,
        phone: `+91 98123${10000 + i}`,
        role: 'secretary',
        accountStatus: 'active',
        profileImage: `https://images.unsplash.com/photo-${1500000000000 + i * 100}?auto=format&fit=crop&w=150&q=80`,
      });

      const block = await Block.create({
        name: bName,
        secretary: secUser._id,
        totalFlatsCount: 40,
        description: `Premium residential block ${bName} featuring luxury amenities and 24/7 security.`,
      });

      secUser.block = block._id;
      await secUser.save();

      createdBlocks.push(block);
      createdSecretaries.push(secUser);
    }

    const sampleResidentsData = [
      { name: 'Jainil Shah', email: 'jainil@society.com', blockIdx: 0, flatNo: 'A-101', status: 'paid' },
      { name: 'Rahul Sharma', email: 'rahul@society.com', blockIdx: 0, flatNo: 'A-102', status: 'pending' },
      { name: 'Amit Patel', email: 'amit@society.com', blockIdx: 0, flatNo: 'A-103', status: 'paid' },
      { name: 'Priya Verma', email: 'priya@society.com', blockIdx: 0, flatNo: 'A-104', status: 'paid' },
      { name: 'Suresh Kumar', email: 'suresh@society.com', blockIdx: 1, flatNo: 'B-101', status: 'paid' },
      { name: 'Sneha Reddy', email: 'sneha@society.com', blockIdx: 1, flatNo: 'B-102', status: 'pending' },
      { name: 'Vivek Joshi', email: 'vivek@society.com', blockIdx: 2, flatNo: 'C-101', status: 'paid' },
      { name: 'Ritu Kapoor', email: 'ritu@society.com', blockIdx: 3, flatNo: 'D-101', status: 'paid' },
    ];

    const createdResidents = [];
    const createdFlats = [];

    for (const r of sampleResidentsData) {
      const targetBlock = createdBlocks[r.blockIdx];

      const resUser = await User.create({
        fullName: r.name,
        email: r.email,
        password: residentPassword,
        phone: `+91 9900${Math.floor(100000 + Math.random() * 900000)}`,
        role: 'resident',
        block: targetBlock._id,
        flatNumber: r.flatNo,
        familyMemberCount: Math.floor(2 + Math.random() * 3),
        accountStatus: 'active',
      });

      const flat = await Flat.create({
        flatNumber: r.flatNo,
        block: targetBlock._id,
        resident: resUser._id,
        ownerName: r.name,
        phone: resUser.phone,
        email: resUser.email,
        familyMembers: resUser.familyMemberCount,
        occupancyStatus: 'occupied',
        maintenanceStatus: r.status,
        utilityProvider: 'Torrent Power',
        electricityConsumerNumber: `TP-${r.flatNo.replace('-', '')}-1042`,
      });

      resUser.flat = flat._id;
      await resUser.save();

      createdResidents.push(resUser);
      createdFlats.push(flat);
    }

    // Assign personal flats for Admin & Block A Secretary so they also pay their own flat bills
    const adminFlat = await Flat.create({
      flatNumber: 'A-105',
      block: createdBlocks[0]._id,
      resident: admin._id,
      ownerName: admin.fullName,
      phone: admin.phone,
      email: admin.email,
      familyMembers: 3,
      occupancyStatus: 'occupied',
      maintenanceStatus: 'pending',
      utilityProvider: 'Torrent Power',
      electricityConsumerNumber: 'TP-A105-9001',
    });
    admin.block = createdBlocks[0]._id;
    admin.flat = adminFlat._id;
    admin.flatNumber = adminFlat.flatNumber;
    await admin.save();
    createdFlats.push(adminFlat);

    const secAFlat = await Flat.create({
      flatNumber: 'A-106',
      block: createdBlocks[0]._id,
      resident: createdSecretaries[0]._id,
      ownerName: createdSecretaries[0].fullName,
      phone: createdSecretaries[0].phone,
      email: createdSecretaries[0].email,
      familyMembers: 4,
      occupancyStatus: 'occupied',
      maintenanceStatus: 'pending',
      utilityProvider: 'Torrent Power',
      electricityConsumerNumber: 'TP-A106-9002',
    });
    createdSecretaries[0].flat = secAFlat._id;
    createdSecretaries[0].flatNumber = secAFlat.flatNumber;
    await createdSecretaries[0].save();
    createdFlats.push(secAFlat);

    const octBill = await MaintenanceBill.create({
      month: 'October',
      year: 2026,
      amount: 2500,
      dueDate: new Date('2026-10-10'),
      lateFee: 100,
      description: 'October 2026 Maintenance Charges (Water, Security, Lift, Cleaning)',
      targetBlocks: createdBlocks.map((b) => b._id),
    });

    for (const flat of createdFlats) {
      const isPaid = flat.maintenanceStatus === 'paid';
      const txnId = isPaid ? `PAY_OCT26_${Math.floor(100000 + Math.random() * 900000)}` : '';

      await Payment.create({
        bill: octBill._id,
        resident: flat.resident,
        flat: flat._id,
        block: flat.block,
        amount: 2500,
        totalPaid: 2500,
        status: isPaid ? 'paid' : 'pending',
        paymentDate: isPaid ? new Date('2026-10-05') : null,
        transactionId: txnId,
        paymentMethod: 'razorpay',
      });
    }

    // Personal flat electricity bills (residents, admin, and secretary pay their own!)
    for (const flat of createdFlats.slice(0, 4)) {
      await ElectricityBill.create({
        billType: 'flat',
        utilityProvider: flat.utilityProvider || 'Torrent Power',
        consumerNumber: flat.electricityConsumerNumber || '',
        month: 'December',
        year: 2026,
        block: flat.block,
        flat: flat._id,
        flatNumber: flat.flatNumber,
        resident: flat.resident,
        unitsConsumed: Math.floor(210 + Math.random() * 140),
        meterReading: `TP-${Math.floor(40000 + Math.random() * 10000)}`,
        amount: Math.floor(1500 + Math.random() * 1200),
        dueDate: new Date('2026-12-20'),
        description: `Torrent Power bill for Flat ${flat.flatNumber}`,
        status: 'pending',
      });
    }

    // Personal pending light bills for Admin (A-105) & Block A Sec (A-106)
    await ElectricityBill.create({
      billType: 'flat',
      utilityProvider: 'Torrent Power',
      consumerNumber: adminFlat.electricityConsumerNumber,
      month: 'December',
      year: 2026,
      block: adminFlat.block,
      flat: adminFlat._id,
      flatNumber: adminFlat.flatNumber,
      resident: admin._id,
      unitsConsumed: 265,
      meterReading: 'TP-48210',
      amount: 1920,
      dueDate: new Date('2026-12-20'),
      description: 'Torrent Power personal bill for Flat A-105',
      status: 'pending',
    });

    await ElectricityBill.create({
      billType: 'flat',
      utilityProvider: 'Torrent Power',
      consumerNumber: secAFlat.electricityConsumerNumber,
      month: 'December',
      year: 2026,
      block: secAFlat.block,
      flat: secAFlat._id,
      flatNumber: secAFlat.flatNumber,
      resident: createdSecretaries[0]._id,
      unitsConsumed: 230,
      meterReading: 'TP-47905',
      amount: 1680,
      dueDate: new Date('2026-12-20'),
      description: 'Torrent Power personal bill for Flat A-106',
      status: 'pending',
    });

    // Common area electricity bills (managed by Admin / Block Secretary)
    for (let i = 0; i < 4; i++) {
      await ElectricityBill.create({
        billType: 'common_area',
        utilityProvider: 'Torrent Power',
        consumerNumber: `TP-COMM-BLK${i + 1}`,
        month: 'December',
        year: 2026,
        block: createdBlocks[i]._id,
        unitsConsumed: Math.floor(550 + Math.random() * 250),
        meterReading: `COMM-${2040 + i}`,
        amount: Math.floor(4200 + Math.random() * 2000),
        dueDate: new Date('2026-12-18'),
        description: `Common area lift, pump & corridor lighting bill for ${createdBlocks[i].name}`,
        status: i % 2 === 0 ? 'paid' : 'pending',
      });
    }

    await Announcement.create({
      title: 'Water Supply Maintenance Notice',
      description: 'Please note that society main water supply tank cleaning will take place tomorrow from 10:00 AM to 2:00 PM. Kindly store required water in advance.',
      createdBy: admin._id,
      scope: 'society',
      priority: 'high',
    });

    await Announcement.create({
      title: '[Block A Notice] Elevators Maintenance',
      description: 'Block A elevators will undergo quarterly servicing on Thursday between 2 PM and 5 PM.',
      createdBy: createdSecretaries[0]._id,
      scope: 'block',
      targetBlocks: [createdBlocks[0]._id],
      priority: 'normal',
    });

    await Complaint.create({
      title: 'Low Water Pressure in Master Washroom',
      description: 'Since yesterday morning, water flow rate in master washroom is very weak.',
      category: 'Water',
      block: createdBlocks[0]._id,
      flatNumber: 'A-101',
      resident: createdResidents[0]._id,
      priority: 'medium',
      status: 'In Progress',
      resolutionNote: 'Plumber assigned, inspection scheduled for 4 PM.',
    });

    await Complaint.create({
      title: 'Corridor Light Bulb Flicker',
      description: 'The main corridor ceiling light outside A-102 is flickering continuously.',
      category: 'Electricity',
      block: createdBlocks[0]._id,
      flatNumber: 'A-102',
      resident: createdResidents[1]._id,
      priority: 'low',
      status: 'Pending',
    });

    await Notification.create({
      recipient: createdResidents[0]._id,
      title: '🔔 Welcome to SocietyOS AI Portal',
      message: 'Welcome Jainil Shah! You can pay maintenance bills, log complaints, view announcements, and ask SocietyAI.',
      type: 'general',
    });

    await ActivityLog.create({
      action: 'Database Seed Completed',
      user: admin._id,
      userRole: 'admin',
      details: 'Populated initial 13 blocks, secretaries, residents, bills, and complaints',
    });

    console.log('\n====================================================');
    console.log('🎉 SEED COMPLETED SUCCESSFULLY!');
    console.log('Admin: admin@society.com / Admin@123');
    console.log('Block A Sec: sec.blocka@society.com / Sec@123');
    console.log('Resident (Paid): jainil@society.com / Resident@123');
    console.log('Resident (Pending): rahul@society.com / Resident@123');
    console.log('====================================================\n');

    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]:', error);
    process.exit(1);
  }
};

seedData();
