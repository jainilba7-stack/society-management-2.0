import Razorpay from 'razorpay';

export const getKeyId = () => {
  return (process.env.RAZORPAY_KEY_ID || '').trim();
};

export const getKeySecret = () => {
  return (process.env.RAZORPAY_KEY_SECRET || '').trim();
};

const razorpayInstance = new Razorpay({
  key_id: getKeyId() || 'rzp_test_placeholder',
  key_secret: getKeySecret() || 'secret_placeholder',
});

export default razorpayInstance;
