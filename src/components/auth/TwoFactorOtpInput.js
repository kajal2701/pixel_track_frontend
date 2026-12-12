import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  TextField,
  Typography,
} from '@mui/material';
import { ArrowBack, MarkEmailRead } from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import useOtp from 'src/views/authentication/auth2/ForgotPassword/hooks/useOtp';
import useResendCooldown from 'src/views/authentication/auth2/ForgotPassword/hooks/useResendCooldown';

/**
 * Shared 6-digit email OTP verification form used in both Profile 2FA setup and Login 2FA challenge.
 */
const TwoFactorOtpInput = ({
  maskedEmail,
  title = 'Two-Factor Verification',
  subtitle,
  submitLabel = 'Verify Code',
  onVerify,
  onResend,
  onCancel,
  cancelLabel = 'Back to Login',
  initialCooldown = 60,
}) => {
  const { palette } = useTheme();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    otp,
    otpRefs,
    otpString,
    isComplete,
    resetOtp,
    handleChange,
    handleKeyDown,
    handlePaste,
  } = useOtp();

  const { cooldown, startCooldown } = useResendCooldown(initialCooldown);

  useEffect(() => {
    if (initialCooldown > 0) {
      startCooldown();
    }
    const timer = setTimeout(() => {
      otpRefs.current[0]?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    if (!isComplete) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      await onVerify(otpString);
    } catch (err) {
      setError(err.message || 'Invalid verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || resending || loading) return;
    setError('');
    setResending(true);
    try {
      await onResend();
      resetOtp();
      startCooldown();
      otpRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message || 'Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <Box sx={{ textAlign: 'center', mb: 3 }}>
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: `${palette.primary.main}15`,
            mb: 1.5,
          }}
        >
          <MarkEmailRead sx={{ fontSize: 28, color: palette.primary.main }} />
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.75 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle || (
            <>
              Enter the 6-digit verification code sent to{' '}
              <strong>{maskedEmail || 'your email'}</strong>
            </>
          )}
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {error}
        </Alert>
      )}

      <Box
        sx={{ display: 'flex', justifyContent: 'center', gap: 1.2, mb: 3 }}
        onPaste={handlePaste}
      >
        {otp.map((digit, idx) => (
          <TextField
            key={idx}
            inputRef={(el) => {
              otpRefs.current[idx] = el;
            }}
            value={digit}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            variant="outlined"
            disabled={loading}
            inputProps={{
              maxLength: 1,
              inputMode: 'numeric',
              'aria-label': `OTP digit ${idx + 1}`,
              style: {
                textAlign: 'center',
                fontSize: '1.5rem',
                fontWeight: 700,
                padding: '12px 0',
                width: '44px',
                fontFamily: "'Courier New', monospace",
              },
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '10px',
                backgroundColor: digit ? `${palette.primary.main}08` : palette.grey[100],
                '& fieldset': {
                  borderColor: digit ? palette.primary.main : palette.grey[300],
                  borderWidth: digit ? '2px' : '1px',
                },
                '&.Mui-focused fieldset': {
                  borderColor: palette.primary.main,
                  borderWidth: '2px',
                },
              },
            }}
          />
        ))}
      </Box>

      <Button
        fullWidth
        type="submit"
        variant="contained"
        color="primary"
        size="large"
        disabled={loading || !isComplete}
        sx={{
          borderRadius: '10px',
          fontWeight: 700,
          fontSize: '0.95rem',
          py: '12px',
          textTransform: 'none',
        }}
      >
        {loading ? (
          <>
            <CircularProgress size={20} color="inherit" sx={{ mr: 1 }} />
            Verifying...
          </>
        ) : (
          submitLabel
        )}
      </Button>

      <Box sx={{ textAlign: 'center', mt: 2.5 }}>
        <Button
          type="button"
          variant="text"
          size="small"
          disabled={cooldown > 0 || resending || loading}
          onClick={handleResendClick}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        >
          {resending
            ? 'Sending new code...'
            : cooldown > 0
              ? `Resend Code in ${cooldown}s`
              : 'Resend Verification Code'}
        </Button>
      </Box>

      {onCancel && (
        <Box sx={{ textAlign: 'center', mt: 1 }}>
          <Button
            type="button"
            variant="text"
            size="small"
            color="inherit"
            disabled={loading}
            onClick={onCancel}
            startIcon={<ArrowBack sx={{ fontSize: 16 }} />}
            sx={{ textTransform: 'none', color: 'text.secondary' }}
          >
            {cancelLabel}
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default TwoFactorOtpInput;
