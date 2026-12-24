import { PageHeader } from '@/shared/components';
import { ShopProfileCard } from '@/features/settings/ShopProfileCard';

/** Shop details page: opened from the shop circle on Home (phone) or the shop menu (computer). */
export default function ShopDetails() {
    return (
        <div className="max-w-3xl space-y-4">
            <PageHeader title="Shop details" back />
            <ShopProfileCard startOpen />
        </div>
    );
}
