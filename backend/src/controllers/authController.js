import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Bill from '../models/Bill.js';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const formatUser = (u) => ({
  id: u._id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  blockName: u.blockName,
  flatNumber: u.flatNumber,
});

export const register = async (req, res, next) => {
  try {
    const { fullName, email, password, blockName = 'Block A', flatNumber = '' } = req.body;
    if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Name, email, and 6+ char password are required' });
    }

    const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }

    const cleanBlock = blockName.trim() || 'Block A';
    const cleanFlat = flatNumber.trim().toUpperCase();

    if (cleanFlat) {
      const occupant = await User.findOne({ blockName: cleanBlock, flatNumber: cleanFlat });
      if (occupant) {
        return res.status(400).json({
          success: false,
          message: `Flat ${cleanFlat} is already owned by ${occupant.fullName}. They must vacate/sell first.`,
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
    const user = await User.create({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: 'resident',
      blockName: cleanBlock,
      flatNumber: cleanFlat,
    });

    res.status(201).json({ success: true, token: signToken(user._id), user: formatUser(user) });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    res.status(200).json({ success: true, token: signToken(user._id), user: formatUser(user) });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res) => {
  const residents =
    req.user.role === 'admin'
      ? await User.find({ flatNumber: { $ne: '' } }).select('fullName email blockName flatNumber role')
      : [];
  res.status(200).json({ success: true, user: formatUser(req.user), residents });
};

export const vacateFlat = async (req, res, next) => {
  try {
    const pendingBill = await Bill.findOne({ resident: req.user._id, status: 'pending' });
    if (pendingBill) {
      return res.status(400).json({
        success: false,
        message: 'Please clear pending maintenance dues before selling/vacating your flat.',
      });
    }

    const user = await User.findById(req.user._id);
    const oldFlat = user.flatNumber;
    user.flatNumber = '';
    await user.save();

    res.status(200).json({
      success: true,
      message: `Flat ${oldFlat || ''} vacated successfully and is now open for a new owner.`,
      user: formatUser(user),
    });
  } catch (err) {
    next(err);
  }
};
