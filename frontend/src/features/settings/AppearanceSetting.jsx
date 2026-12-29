import { Monitor, Moon, Smartphone, Sun } from 'lucide-react';
import { Segmented } from '@/shared/components';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { setTheme, useTheme } from '@/shared/lib/theme';

/** Light, dark, or whatever this phone or computer uses itself. */
export function AppearanceSetting() {
    const { choice } = useTheme();
    const desktop = useIsDesktop();
    return (
        <div className="space-y-2.5">
            <Segmented label="Light or dark" value={choice} onChange={setTheme}
                options={[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'Auto', desktop ? Monitor : Smartphone]]} />
            <p className="text-xs text-muted-foreground">Auto: the same as this {desktop ? 'computer' : 'phone'}. Kept on this device only.</p>
        </div>
    );
}
