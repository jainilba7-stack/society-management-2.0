import Razorpay from 'razorpay';

export const getKeyId = () => (process.env.RAZORPAY_KEY_ID || '').trim();

export const getKeySecret = () => (process.env.RAZORPAY_KEY_SECRET || '').trim();

export const getRazorpay = () =>
  new Razorpay({
    key_id: getKeyId() || 'rzp_test_placeholder',
    key_secret: getKeySecret() || 'secret_placeholder',
  });

export default getRazorpay;
