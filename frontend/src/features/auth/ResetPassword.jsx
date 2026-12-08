import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { axiosInstance } from '../../lib/api';
import { getErrorMessage } from '../../utils/errors';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { toast } from 'sonner';
import { Lock, Eye, EyeOff, ArrowRight, CheckCircle } from 'lucide-react';

export default function ResetPassword() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token') || '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }
        if (!token) {
            toast.error('Invalid or missing reset token. Please request a new reset link.');
            return;
        }
        setLoading(true);
        try {
            await axiosInstance.post('/auth/reset-password', {
                token,
                new_password: password,
            });
            setDone(true);
        } catch (err) {
            toast.error(getErrorMessage(err, 'Reset failed. The link may have expired.'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout>
            <div className="mb-10">
                <h2 className="text-4xl font-bold text-neutral-900 mb-3">Set New Password</h2>
                <p className="text-neutral-500 text-base">Enter and confirm your new password below.</p>
            </div>

            {done ? (
                <div className="text-center py-8 space-y-4">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                        <CheckCircle className="w-8 h-8 text-green-700" />
                    </div>
                    <h3 className="text-xl font-bold text-neutral-900">Password Reset!</h3>
                    <p className="text-neutral-500 text-sm">Your password has been updated. You can now log in.</p>
                    <Link
                        to="/login"
                        className="inline-flex items-center justify-center gap-2 w-full h-14 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 transition-colors mt-4"
                    >
                        Go to Login <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                    {!token && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-medium">
                            No reset token found. Please use the link from your email.
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="password" className="text-base font-semibold text-neutral-700">
                            New Password
                        </Label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <Input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                placeholder="Enter new password"
                                className="pl-11 pr-12 h-14 text-base bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20 rounded-xl"
                            />
                            <button aria-label={showPassword ? "Hide password" : "Show password"}
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                            >
                                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="confirm" className="text-base font-semibold text-neutral-700">
                            Confirm Password
                        </Label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <Input
                                id="confirm"
                                type={showPassword ? 'text' : 'password'}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                placeholder="Confirm new password"
                                className="pl-11 h-14 text-base bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:ring-indigo-400/20 rounded-xl"
                            />
                        </div>
                        {confirmPassword && password !== confirmPassword && (
                            <p className="text-xs text-red-700 font-medium">Passwords do not match</p>
                        )}
                    </div>

                    <Button
                        type="submit"
                        disabled={loading || !token}
                        className="w-full h-14 text-base font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                Resetting…
                            </>
                        ) : (
                            <>Reset Password <ArrowRight className="w-5 h-5" /></>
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
