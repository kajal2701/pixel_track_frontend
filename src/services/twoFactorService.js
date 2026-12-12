import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

const twoFactorClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const extractError = (error, fallback) =>
  error.response?.data || { message: fallback || 'Network error occurred' };

const twoFactorService = {
  getStatus: async (userType, userId) => {
    try {
      const response = await twoFactorClient.get('/two-factor/status', {
        params: { userType, userId },
      });
      return response.data;
    } catch (error) {
      throw extractError(error, 'Failed to load 2FA settings');
    }
  },

  sendSetupOtp: async ({ userType, userId, action }) => {
    try {
      const response = await twoFactorClient.post('/two-factor/setup/send-otp', {
        userType,
        userId,
        action,
      });
      return response.data;
    } catch (error) {
      throw extractError(error, 'Failed to send verification code');
    }
  },

  verifySetupOtp: async ({ userType, userId, action, otp }) => {
    try {
      const response = await twoFactorClient.post('/two-factor/setup/verify-otp', {
        userType,
        userId,
        action,
        otp,
      });
      return response.data;
    } catch (error) {
      throw extractError(error, 'Failed to verify code');
    }
  },

  verifyLoginOtp: async (challengeToken, otp) => {
    try {
      const response = await twoFactorClient.post('/two-factor/login/verify-otp', {
        challengeToken,
        otp,
      });
      return response.data;
    } catch (error) {
      throw extractError(error, 'Invalid verification code');
    }
  },

  resendLoginOtp: async (challengeToken) => {
    try {
      const response = await twoFactorClient.post('/two-factor/login/resend-otp', {
        challengeToken,
      });
      return response.data;
    } catch (error) {
      throw extractError(error, 'Failed to resend verification code');
    }
  },
};

export default twoFactorService;
