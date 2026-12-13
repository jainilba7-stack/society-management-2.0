import mongoose from 'mongoose';

const electricityBillSchema = new mongoose.Schema(
  {
    billType: {
      type: String,
      enum: ['flat', 'common_area'],
      default: 'flat',
    },
    utilityProvider: {
      type: String,
      default: 'Torrent Power',
    },
    consumerNumber: {
      type: String,
      trim: true,
      default: '',
    },
    month: {
      type: String,
      required: true,
    },
    year: {
      type: Number,
      required: true,
    },
    block: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Block',
      required: true,
    },
    flat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Flat',
      default: null,
    },
    flatNumber: {
      type: String,
      default: '',
    },
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    unitsConsumed: {
      type: Number,
      default: 0,
    },
    meterReading: {
      type: String,
      default: '',
    },
    amount: {
      type: Number,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    description: {
      type: String,
      default: 'Flat Electricity & Meter Bill',
    },
    billImageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['paid', 'pending', 'overdue'],
      default: 'pending',
    },
    paymentMethod: {
      type: String,
      enum: ['razorpay', 'upi', 'card', 'netbanking', 'cash', 'external_bbps', ''],
      default: '',
    },
    transactionId: {
      type: String,
      default: '',
    },
    razorpayOrderId: {
      type: String,
      default: '',
    },
    paymentDate: {
      type: Date,
      default: null,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    externalUtr: {
      type: String,
      default: '',
    },
    externalReceiptUrl: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export default mongoose.model('ElectricityBill', electricityBillSchema);
