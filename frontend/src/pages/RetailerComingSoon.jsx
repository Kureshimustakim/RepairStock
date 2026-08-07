import { LogOut } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function RetailerComingSoon({ user, onLogout }) {
    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-black flex items-center justify-center shadow-sm mb-6">
                <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
                    <polygon points="16,4 28,27 4,27" fill="white" />
                </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Retailer Portal — Coming Soon</h1>
            <p className="text-gray-500 max-w-md mb-8">
                We're redesigning the retailer portal. It'll be back soon with a better experience.
            </p>
            {user?.full_name && (
                <p className="text-sm text-gray-400 mb-6">Signed in as {user.full_name}</p>
            )}
            <Button onClick={onLogout} variant="outline" className="gap-2">
                <LogOut size={16} />
                Logout
            </Button>
        </div>
    );
}
