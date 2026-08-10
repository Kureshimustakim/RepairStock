import { useState, useEffect } from 'react';
import { Sun, Moon, Monitor, Fingerprint } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '../components/ui/card';
import { isRememberedSession } from '../utils/security';
import { isBiometricAvailable, isBiometricEnabled, setBiometricEnabled, verifyBiometric } from '../utils/biometric';
import { getThemePreference, setThemePreference } from '../utils/theme';

const THEME_OPTIONS = [
    { value: 'light', label: 'Light', Icon: Sun },
    { value: 'dark', label: 'Dark', Icon: Moon },
    { value: 'system', label: 'System', Icon: Monitor },
];

export default function Preferences() {
    const [theme, setTheme] = useState(getThemePreference());
    const [biometricAvailable, setBiometricAvailable] = useState(false);
    const [biometricEnabled, setBiometricEnabledState] = useState(false);

    useEffect(() => {
        if (isRememberedSession()) {
            isBiometricAvailable().then(setBiometricAvailable);
            setBiometricEnabledState(isBiometricEnabled());
        }
    }, []);

    const handleThemeChange = (value) => {
        setThemePreference(value);
        setTheme(value);
    };

    const handleToggleBiometric = async () => {
        if (biometricEnabled) {
            setBiometricEnabled(false);
            setBiometricEnabledState(false);
            toast.success('Fingerprint login disabled');
            return;
        }
        if (await verifyBiometric('Enable fingerprint login')) {
            setBiometricEnabled(true);
            setBiometricEnabledState(true);
            toast.success('Fingerprint login enabled');
        } else {
            toast.error('Fingerprint verification failed');
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Settings</h1>
                <p className="text-muted-foreground">App appearance and device sign-in preferences</p>
            </div>

            <Card className="p-5 space-y-3">
                <div>
                    <h2 className="text-sm font-semibold text-foreground">Theme</h2>
                    <p className="text-sm text-muted-foreground">Choose how RepairStock looks on this device.</p>
                </div>
                <div className="flex gap-2 max-w-sm">
                    {THEME_OPTIONS.map(({ value, label, Icon }) => (
                        <button
                            key={value}
                            onClick={() => handleThemeChange(value)}
                            className={`flex-1 flex flex-col items-center gap-1.5 py-3 rounded-lg text-sm font-medium border transition-colors ${theme === value
                                ? 'bg-foreground text-background border-foreground'
                                : 'text-muted-foreground border-border hover:bg-muted'
                                }`}
                        >
                            <Icon size={18} />
                            {label}
                        </button>
                    ))}
                </div>
            </Card>

            {biometricAvailable && (
                <Card className="p-5 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-full bg-muted text-foreground">
                            <Fingerprint size={18} />
                        </div>
                        <div>
                            <h2 className="text-sm font-semibold text-foreground">Fingerprint login</h2>
                            <p className="text-sm text-muted-foreground">
                                Unlock your remembered session with a fingerprint instead of retyping your password.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleToggleBiometric}
                        className={`shrink-0 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${biometricEnabled
                            ? 'bg-muted text-foreground hover:bg-border'
                            : 'bg-foreground text-background hover:opacity-90'
                            }`}
                    >
                        {biometricEnabled ? 'Turn off' : 'Turn on'}
                    </button>
                </Card>
            )}
        </div>
    );
}
