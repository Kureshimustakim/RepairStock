import { useNavigate } from 'react-router-dom';
import { Segmented } from '@/shared/components';

const PATHS = { stock: '/stock', damaged: '/stock?tab=damaged', prices: '/prices' };

/** Stock | Damaged | Prices: the three parts screens under the Stock tab of the bottom bar. */
export default function StockTabs({ active }) {
    const navigate = useNavigate();
    return (
        <Segmented tabs label="Stock, damaged parts or prices" value={active} onChange={(key) => navigate(PATHS[key], { replace: true })}
            options={[['stock', 'Stock'], ['damaged', 'Damaged'], ['prices', 'Prices']]} />
    );
}
