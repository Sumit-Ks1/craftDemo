import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    const handleEmailConfirmation = async () => {
      try {
        const tokenHash = searchParams.get('token_hash');
        const type = searchParams.get('type');
        const accessToken = searchParams.get('access_token');
        const refreshToken = searchParams.get('refresh_token');

        // Handle token-based redirect (from email link with tokens in URL)
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Session error:', error);
            setStatus('error');
            setMessage('Failed to verify session. Please try logging in.');
            return;
          }

          setStatus('success');
          setMessage('Email verified successfully! Please log in to continue.');
          
          // Sign out so user logs in with their credentials
          await supabase.auth.signOut();
          
          setTimeout(() => {
            navigate('/auth', { replace: true });
          }, 2000);
          return;
        }

        // Handle token_hash based verification (signup/email confirmation)
        if (tokenHash && (type === 'email' || type === 'signup')) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type === 'signup' ? 'signup' : 'email',
          });

          if (error) {
            console.error('Email verification error:', error);
            setStatus('error');
            setMessage(error.message || 'Failed to verify email. The link may have expired.');
            return;
          }

          // Email verified successfully
          setStatus('success');
          setMessage('Email verified successfully! Please log in to continue.');
          
          // Sign out after verification so user logs in fresh
          await supabase.auth.signOut();
          
          setTimeout(() => {
            navigate('/auth', { replace: true });
          }, 2000);
          return;
        }

        // Handle password recovery
        if (type === 'recovery' && tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });

          if (error) {
            setStatus('error');
            setMessage('Failed to verify recovery link.');
            return;
          }

          setStatus('success');
          setMessage('Verified! Redirecting to reset password...');
          setTimeout(() => {
            navigate('/reset-password', { replace: true });
          }, 2000);
          return;
        }

        // Check for hash fragment (Supabase sometimes puts tokens in hash)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const hashAccessToken = hashParams.get('access_token');
        const hashRefreshToken = hashParams.get('refresh_token');

        if (hashAccessToken && hashRefreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: hashAccessToken,
            refresh_token: hashRefreshToken,
          });

          if (error) {
            setStatus('error');
            setMessage('Failed to verify session.');
            return;
          }

          setStatus('success');
          setMessage('Email verified successfully! Please log in to continue.');
          
          await supabase.auth.signOut();
          
          setTimeout(() => {
            navigate('/auth', { replace: true });
          }, 2000);
          return;
        }

        // No valid tokens found
        setStatus('error');
        setMessage('Invalid or missing verification token.');
        
      } catch (error: unknown) {
        console.error('Auth callback error:', error);
        const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred.';
        setStatus('error');
        setMessage(errorMessage);
      }
    };

    handleEmailConfirmation();
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex flex-col items-center gap-4">
            {status === 'loading' && (
              <>
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <span>Verifying...</span>
              </>
            )}
            {status === 'success' && (
              <>
                <CheckCircle className="h-12 w-12 text-green-500" />
                <span className="text-green-600">Success!</span>
              </>
            )}
            {status === 'error' && (
              <>
                <XCircle className="h-12 w-12 text-red-500" />
                <span className="text-red-600">Verification Failed</span>
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-muted-foreground">{message}</p>
          
          {status === 'error' && (
            <div className="space-y-2">
              <Button onClick={() => navigate('/auth')} className="w-full">
                Go to Login
              </Button>
              <p className="text-sm text-muted-foreground">
                Need a new verification email? Try signing up again.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
