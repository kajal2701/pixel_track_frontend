import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import {
  IconMail,
  IconShieldCheck,
  IconShieldOff,
  IconUserCircle,
} from '@tabler/icons';
import toast from 'react-hot-toast';
import PageContainer from 'src/components/container/PageContainer';
import Breadcrumb from 'src/layouts/full/shared/breadcrumb/Breadcrumb';
import BlankCard from 'src/components/shared/BlankCard';
import TwoFactorOtpInput from 'src/components/auth/TwoFactorOtpInput';
import twoFactorService from 'src/services/twoFactorService';
import { updateAuthUserData } from 'src/utils/authSession';
import {
  ACCOUNT_FIELDS_BY_TYPE,
  getProfileBreadcrumbs,
  readStoredAccount,
} from 'src/utils/helpers';

const ProfileSettings = () => {
  const userType = localStorage.getItem('userType');
  const initialData = readStoredAccount(userType);
  const userId = initialData?.id;

  const [profile, setProfile] = useState(initialData);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(
    Boolean(initialData?.two_factor_enabled),
  );
  const [loading, setLoading] = useState(true);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [error, setError] = useState('');
  const [otpModal, setOtpModal] = useState({
    open: false,
    action: 'enable',
    maskedEmail: '',
  });

  const BCrumb = getProfileBreadcrumbs(userType, initialData?.role);

  const closeOtpModal = () =>
    setOtpModal((prev) => ({ ...prev, open: false }));

  const loadStatus = useCallback(async () => {
    if (!userType || !userId) {
      setLoading(false);
      setError('Unable to determine logged-in account. Please log in again.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await twoFactorService.getStatus(userType, userId);
      if (data.profile) {
        setProfile(data.profile);
        updateAuthUserData({ userType, userData: data.profile });
      }
      setTwoFactorEnabled(Boolean(data.two_factor_enabled));
    } catch (err) {
      setError(err.message || 'Failed to load profile settings.');
    } finally {
      setLoading(false);
    }
  }, [userType, userId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleOpenSetup = async (action) => {
    if (sendingOtp || !userType || !userId) return;
    setError('');
    setSendingOtp(true);
    try {
      const res = await twoFactorService.sendSetupOtp({
        userType,
        userId,
        action,
      });
      toast.success('Verification code sent to your email.');
      setOtpModal({
        open: true,
        action,
        maskedEmail: res.maskedEmail || profile?.email || '',
      });
    } catch (err) {
      const msg = err.message || 'Failed to send verification code.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifySetupOtp = async (otp) => {
    const res = await twoFactorService.verifySetupOtp({
      userType,
      userId,
      action: otpModal.action,
      otp,
    });

    const updatedAccount = res.admin || res.customer || {
      ...profile,
      two_factor_enabled: res.two_factor_enabled ? 1 : 0,
      two_factor_enabled_at: res.two_factor_enabled_at || null,
    };

    setProfile(updatedAccount);
    setTwoFactorEnabled(Boolean(res.two_factor_enabled));
    updateAuthUserData({ userType, userData: updatedAccount });
    setOtpModal({ open: false, action: 'enable', maskedEmail: '' });
    toast.success(res.message || 'Two-factor authentication updated.');
  };

  const handleResendSetupOtp = async () => {
    const res = await twoFactorService.sendSetupOtp({
      userType,
      userId,
      action: otpModal.action,
    });
    toast.success('New verification code sent to your email.');
    if (res.maskedEmail) {
      setOtpModal((prev) => ({ ...prev, maskedEmail: res.maskedEmail }));
    }
  };

  const accountFields = ACCOUNT_FIELDS_BY_TYPE[userType] || ACCOUNT_FIELDS_BY_TYPE.customer;
  const hasEmail = Boolean(profile?.email && String(profile.email).trim());
  const nextAction = twoFactorEnabled ? 'disable' : 'enable';
  const isEnableModal = otpModal.action === 'enable';

  return (
    <PageContainer
      title="My Profile & 2FA Security"
      description="View your profile and manage two-factor authentication"
    >
      <Breadcrumb title="My Profile & 2FA Security" items={BCrumb} />

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" py={8}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {/* Account Information */}
          <Grid item xs={12} md={6}>
            <BlankCard>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" mb={2}>
                  <IconUserCircle size={26} />
                  <Typography variant="h5">Account Information</Typography>
                </Stack>
                <Divider sx={{ mb: 2 }} />

                <Grid container spacing={2}>
                  {accountFields.map(({ key, label, fullWidth }) => (
                    <Grid item xs={12} sm={fullWidth ? 12 : 6} key={key}>
                      <Box py={1.2}>
                        <Typography variant="caption" color="textSecondary" display="block">
                          {label}
                        </Typography>
                        <Typography
                          variant="subtitle2"
                          fontWeight={600}
                          sx={{ wordBreak: 'break-word' }}
                        >
                          {profile?.[key] || '—'}
                        </Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </BlankCard>
          </Grid>

          {/* Two-Factor Authentication Card */}
          <Grid item xs={12} md={6}>
            <BlankCard>
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={2}
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    {twoFactorEnabled ? (
                      <IconShieldCheck size={26} color="#2e7d32" />
                    ) : (
                      <IconShieldOff size={26} />
                    )}
                    <Typography variant="h5">Two-Factor Authentication (2FA)</Typography>
                  </Stack>
                  <Chip
                    label={twoFactorEnabled ? 'Enabled' : 'Disabled'}
                    color={twoFactorEnabled ? 'success' : 'default'}
                    size="small"
                    sx={{ fontWeight: 600 }}
                  />
                </Stack>
                <Divider sx={{ mb: 2.5 }} />

                <Typography variant="body2" color="textSecondary" mb={2.5}>
                  Add an extra layer of security to your account. When 2FA is enabled, a
                  6-digit verification code will be sent to your registered email every time
                  you sign in.
                </Typography>

                <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.100', mb: 2.5 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <IconMail size={18} />
                    <Typography variant="subtitle2" fontWeight={600}>
                      Verification Email:
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {hasEmail ? profile.email : 'Not configured'}
                    </Typography>
                  </Stack>

                </Box>

                {!hasEmail && (
                  <Alert severity="warning" sx={{ mb: 2.5 }}>
                    No email address is configured on this account. Please add an email before
                    enabling Two-Factor Authentication.
                  </Alert>
                )}

                <Button
                  variant={twoFactorEnabled ? 'outlined' : 'contained'}
                  color={twoFactorEnabled ? 'error' : 'primary'}
                  disabled={sendingOtp || !hasEmail}
                  onClick={() => handleOpenSetup(nextAction)}
                >
                  {sendingOtp ? (
                    <>
                      <CircularProgress size={18} color="inherit" sx={{ mr: 1 }} />
                      Sending OTP...
                    </>
                  ) : twoFactorEnabled ? (
                    'Disable Two-Factor Authentication'
                  ) : (
                    'Enable Two-Factor Authentication'
                  )}
                </Button>
              </CardContent>
            </BlankCard>
          </Grid>
        </Grid>
      )}

      {/* Email OTP Verification Dialog */}
      <Dialog open={otpModal.open} onClose={closeOtpModal} maxWidth="xs" fullWidth>
        <DialogContent sx={{ p: 4 }}>
          <TwoFactorOtpInput
            maskedEmail={otpModal.maskedEmail}
            title={
              isEnableModal
                ? 'Activate Two-Factor Authentication'
                : 'Disable Two-Factor Authentication'
            }
            submitLabel={isEnableModal ? 'Verify & Enable 2FA' : 'Verify & Disable 2FA'}
            cancelLabel="Cancel"
            onVerify={handleVerifySetupOtp}
            onResend={handleResendSetupOtp}
            onCancel={closeOtpModal}
          />
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

export default ProfileSettings;
