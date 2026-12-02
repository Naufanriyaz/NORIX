const crypto = require('crypto');

const OTP_EXPIRY_MINUTES = 1;

const hashOTP = (otp) => {
  return crypto
    .createHash('sha256')
    .update(otp)
    .digest('hex');
};

const getOTPExpiry = () => {
  return new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
};

module.exports = {
  hashOTP,
  getOTPExpiry,
  OTP_EXPIRY_MINUTES
};