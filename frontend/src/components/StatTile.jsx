import { Card, CardContent } from './ui/card';

const ICON_COLOR_CLASSES = {
    primary: 'bg-primary/10 text-primary',
    green: 'bg-green-100 text-green-600',
    red: 'bg-red-100 text-red-600',
    amber: 'bg-amber-100 text-amber-600',
    indigo: 'bg-indigo-100 text-indigo-600',
};

const VALUE_COLOR_CLASSES = {
    green: 'text-green-600',
    red: 'text-red-600',
    indigo: 'text-indigo-600',
};

export default function StatTile({ label, value, icon: Icon, color = 'primary', compact = false, caption = null }) {
    if (compact) {
        return (
            <Card>
                <CardContent className="p-3 flex flex-col items-center text-center gap-1.5">
                    <div className={`p-2 rounded-full ${ICON_COLOR_CLASSES[color] || ICON_COLOR_CLASSES.primary}`}>
                        <Icon className="w-4 h-4" />
                    </div>
                    <p className="text-[11px] font-medium text-muted-foreground leading-tight truncate w-full">{label}</p>
                    <h3 className={`text-base font-bold truncate w-full ${VALUE_COLOR_CLASSES[color] || ''}`}>{value}</h3>
                    {caption && <p className="text-[10px] text-muted-foreground/70 leading-tight truncate w-full">{caption}</p>}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent className="p-6 flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-medium text-muted-foreground truncate">{label}</p>
                    <h3 className={`text-2xl font-bold truncate ${VALUE_COLOR_CLASSES[color] || ''}`}>{value}</h3>
                </div>
                <div className={`p-3 rounded-full shrink-0 ${ICON_COLOR_CLASSES[color] || ICON_COLOR_CLASSES.primary}`}>
                    <Icon className="w-6 h-6" />
                </div>
            </CardContent>
        </Card>
    );
}
