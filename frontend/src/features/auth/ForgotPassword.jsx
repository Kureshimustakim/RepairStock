import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../App';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';
import { Mail, ArrowRight, CheckCircle } from 'lucide-react';
import { sanitizeInput, logSecurityEvent } from '../../utils/security';

export default function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            logSecurityEvent('forgot_password_attempt', { email: sanitizeInput(email) });
            await axiosInstance.post('/auth/forgot-password', { email: sanitizeInput(email) });
            setSent(true);
        } catch (err) {
            logSecurityEvent('forgot_password_failed', { email: sanitizeInput(email), error: err.response?.status });
            // Always show generic message to avoid email enumeration
            setSent(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout portalType="staff">
            <div className="mb-10">
                <h2 className="text-4xl font-bold text-neutral-900 mb-3">Forgot Password</h2>
                <p className="text-neutral-500 text-base">
                    Enter your email and we'll send you a reset link.
                </p>
            </div>

            {sent ? (
                <div className="text-center py-8 space-y-4">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle className="w-8 h-8 text-blue-600" />
                    </div>
                    <h3 className="text-xl font-bold text-neutral-900">Check your email</h3>
                    <p className="text-neutral-500 text-sm max-w-xs mx-auto">
                        If an account exists for <span className="font-semibold text-neutral-700">{email}</span>, a reset link has been sent.
                    </p>
                    <Link
                        to="/login"
                        className="inline-flex items-center justify-center gap-2 w-full h-14 rounded-xl border border-neutral-200 text-neutral-600 font-medium hover:bg-neutral-50 transition-colors mt-2"
                    >
                        ← Back to Login
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="email" className="text-base font-semibold text-neutral-700">
                            Email Address
                        </Label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <Input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                placeholder="yourname@example.com"
                                className="pl-11 h-14 text-base bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20 rounded-xl"
                            />
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-14 text-base font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                Sending…
                            </>
                        ) : (
                            <>Send Reset Link <ArrowRight className="w-5 h-5" /></>
                        )}
                    </Button>

                    <p className="text-center text-xs text-neutral-400 mt-4">
                        <Link to="/login" className="hover:text-neutral-600 hover:underline transition-colors">
                            ← Back to login
                        </Link>
                    </p>
                </form>
            )}
        </AuthLayout>
    );
}
