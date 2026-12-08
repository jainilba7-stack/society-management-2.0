import mongoose from 'mongoose';
import Block from '../models/Block.js';
import Flat from '../models/Flat.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import Complaint from '../models/Complaint.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    let blockFilter = {};
    if (req.user.role === 'secretary' && req.user.block) {
      blockFilter = { _id: req.user.block };
    }

    const totalBlocks = await Block.countDocuments(req.user.role === 'secretary' ? blockFilter : {});
    const totalFlats = await Flat.countDocuments(req.user.role === 'secretary' ? { block: req.user.block } : {});
    const totalResidents = await User.countDocuments(
      req.user.role === 'secretary' ? { block: req.user.block, role: 'resident' } : { role: 'resident' }
    );
    const activeSecretaries = await User.countDocuments({ role: 'secretary', accountStatus: 'active' });

    const paymentFilter =
      req.user.role === 'secretary'
        ? { block: req.user.block }
        : req.user.role === 'resident'
          ? { resident: req.user._id }
          : {};

    const paidPayments = await Payment.find({ ...paymentFilter, status: 'paid' });
    const pendingPayments = await Payment.find({ ...paymentFilter, status: 'pending' });

    const totalCollected = paidPayments.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
    const totalPending = pendingPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

    const complaintFilter =
      req.user.role === 'secretary'
        ? { block: req.user.block }
        : req.user.role === 'resident'
          ? { resident: req.user._id }
          : {};
    const totalComplaints = await Complaint.countDocuments(complaintFilter);

    const recentPayments = await Payment.find(paymentFilter)
      .populate('resident', 'fullName')
      .populate('flat', 'flatNumber')
      .populate('block', 'name')
      .populate('bill', 'month year')
      .sort('-createdAt')
      .limit(5);

    const recentComplaints = await Complaint.find(complaintFilter)
      .populate('resident', 'fullName')
      .populate('block', 'name')
      .sort('-createdAt')
      .limit(5);

    const monthlyCollection = [
      { month: 'Jun', collected: Math.round(totalCollected * 0.2) },
      { month: 'Jul', collected: Math.round(totalCollected * 0.25) },
      { month: 'Aug', collected: Math.round(totalCollected * 0.22) },
      { month: 'Sep', collected: Math.round(totalCollected * 0.18) },
      { month: 'Oct', collected: Math.round(totalCollected * 0.15) },
    ];

    const paidVsPending = {
      paid: paidPayments.length,
      pending: pendingPayments.length,
    };

    const blocks = await Block.find(req.user.role === 'secretary' ? blockFilter : {}).sort('name');
    const blockWiseCollection = await Promise.all(
      blocks.map(async (b) => {
        const bPaid = await Payment.find({ block: b._id, status: 'paid' });
        const sum = bPaid.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
        return { blockName: b.name, amount: sum };
      })
    );

    const categories = ['Water', 'Electricity', 'Cleaning', 'Security', 'Parking', 'Lift', 'Maintenance', 'Other'];
    const complaintsByCategory = await Promise.all(
      categories.map(async (cat) => {
        const count = await Complaint.countDocuments({ ...complaintFilter, category: cat });
        return { category: cat, count };
      })
    );

    res.status(200).json({
      success: true,
      stats: {
        totalBlocks,
        totalFlats,
        totalResidents,
        totalCollected,
        totalPending,
        totalComplaints,
        activeSecretaries,
      },
      charts: {
        monthlyCollection,
        paidVsPending,
        blockWiseCollection,
        complaintsByCategory,
      },
      recentPayments,
      recentComplaints,
    });
  } catch (error) {
    next(error);
  }
};

export const getReports = async (req, res, next) => {
  try {
    const { blockId, block, status } = req.query;
    const paymentQuery = {};

    if (req.user.role === 'secretary') {
      if (req.user.block) paymentQuery.block = req.user.block;
    } else if (blockId && mongoose.Types.ObjectId.isValid(blockId)) {
      paymentQuery.block = blockId;
    } else if (block && block.trim()) {
      let cleanName = block.trim();
      if (cleanName.length === 1) cleanName = `Block ${cleanName.toUpperCase()}`;
      else if (!cleanName.toLowerCase().startsWith('block')) cleanName = `Block ${cleanName}`;
      const blockDoc = await Block.findOne({ name: { $regex: new RegExp(`^${cleanName}$`, 'i') } });
      if (blockDoc) paymentQuery.block = blockDoc._id;
    }

    if (status) paymentQuery.status = status;

    const payments = await Payment.find(paymentQuery)
      .populate('resident', 'fullName email phone')
      .populate('flat', 'flatNumber')
      .populate('block', 'name')
      .populate('bill')
      .sort('-createdAt');

    const totalCollected = payments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + (p.totalPaid || 0), 0);
    const totalPending = payments
      .filter((p) => p.status !== 'paid')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    res.status(200).json({
      success: true,
      count: payments.length,
      summary: { totalCollected, totalPending },
      payments,
    });
  } catch (error) {
    next(error);
  }
};
