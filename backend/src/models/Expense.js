import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Security', 'Maintenance', 'Utilities', 'Cleaning', 'Event', 'Other'],
      default: 'Maintenance',
    },
    amount: { type: Number, required: true },
    vendorName: { type: String, default: '', trim: true },
    receiptImageUrl: { type: String, required: true },
    spentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expenseDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Expense', expenseSchema);
