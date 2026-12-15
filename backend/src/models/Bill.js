import mongoose from 'mongoose';

const billSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true },
    lateFee: { type: Number, default: 100 },
    lateFeeApplied: { type: Number, default: 0 },
    totalPaid: { type: Number, default: 0 },
    dueDate: { type: Date, required: true },
    resident: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    flatNumber: { type: String, required: true, uppercase: true, trim: true },
    blockName: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    paymentMethod: { type: String, enum: ['razorpay', 'cash', 'upi'], default: 'razorpay' },
    razorpayOrderId: { type: String, default: '' },
    transactionId: { type: String, unique: true, sparse: true },
    paymentDate: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Bill', billSchema);
