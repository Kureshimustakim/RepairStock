import { useRef, useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Switch } from '../../../components/ui/switch';
import { GripVertical, RotateCcw } from 'lucide-react';
import { WIDGET_DEFINITIONS, WIDGET_DEFINITIONS_BY_ID } from '../widgets';
import { setDashboardLayout } from '../../../utils/dashboardLayout';

export default function DashboardCustomizeDialog({ open, onOpenChange, layout, onLayoutChange }) {
    const rowRefs = useRef({});
    const dragIndexRef = useRef(null);
    const dragLayoutRef = useRef(layout);
    const [draggingId, setDraggingId] = useState(null);

    const commit = (next) => {
        onLayoutChange(next);
        setDashboardLayout(next);
    };

    const toggleVisible = (id) => {
        commit(layout.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
    };

    const resetToDefault = () => {
        commit(WIDGET_DEFINITIONS.map((w) => ({ id: w.id, visible: true })));
    };

    // Drag-to-reorder: a touchstart on a row's grip handle starts tracking;
    // touchmove finds the row whose vertical center the finger is closest to
    // and live-reorders the list to match, touchend persists the final order.
    useEffect(() => {
        if (!draggingId) return;

        const handleMove = (e) => {
            e.preventDefault();
            const touchY = e.touches[0].clientY;
            const current = dragLayoutRef.current;
            let hoverIndex = dragIndexRef.current;
            let closestDist = Infinity;

            current.forEach((w, i) => {
                const el = rowRefs.current[w.id];
                if (!el) return;
                const rect = el.getBoundingClientRect();
                const mid = rect.top + rect.height / 2;
                const dist = Math.abs(touchY - mid);
                if (dist < closestDist) {
                    closestDist = dist;
                    hoverIndex = i;
                }
            });

            if (hoverIndex !== dragIndexRef.current) {
                const next = [...current];
                const [moved] = next.splice(dragIndexRef.current, 1);
                next.splice(hoverIndex, 0, moved);
                dragLayoutRef.current = next;
                dragIndexRef.current = hoverIndex;
                onLayoutChange(next);
            }
        };

        const handleEnd = () => {
            setDashboardLayout(dragLayoutRef.current);
            setDraggingId(null);
            dragIndexRef.current = null;
        };

        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);
        document.addEventListener('touchcancel', handleEnd);
        return () => {
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
            document.removeEventListener('touchcancel', handleEnd);
        };
    }, [draggingId, onLayoutChange]);

    const startDrag = (id, index) => () => {
        dragLayoutRef.current = layout;
        dragIndexRef.current = index;
        setDraggingId(id);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[440px] max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Customize Dashboard</DialogTitle>
                </DialogHeader>

                <div className="space-y-2">
                    {layout.map((w, i) => {
                        const def = WIDGET_DEFINITIONS_BY_ID[w.id];
                        if (!def) return null;
                        const isDragging = draggingId === w.id;
                        return (
                            <div
                                key={w.id}
                                ref={(el) => { rowRefs.current[w.id] = el; }}
                                className={`flex items-center gap-3 p-2.5 rounded-lg border bg-muted/30 transition-shadow ${isDragging ? 'relative z-10 shadow-lg ring-2 ring-primary/40' : ''}`}
                            >
                                <button
                                    type="button"
                                    onTouchStart={startDrag(w.id, i)}
                                    aria-label={`Drag to reorder ${def.label}`}
                                    className="touch-none text-muted-foreground cursor-grab active:cursor-grabbing shrink-0"
                                >
                                    <GripVertical className="w-4 h-4" />
                                </button>
                                <Switch checked={w.visible} onCheckedChange={() => toggleVisible(w.id)} />
                                <span className={`flex-1 text-sm font-medium ${w.visible ? '' : 'text-muted-foreground'}`}>
                                    {def.label}
                                </span>
                            </div>
                        );
                    })}
                </div>

                <Button variant="outline" onClick={resetToDefault} className="gap-2 w-full mt-2">
                    <RotateCcw className="w-4 h-4" /> Reset to Default
                </Button>
            </DialogContent>
        </Dialog>
    );
}
