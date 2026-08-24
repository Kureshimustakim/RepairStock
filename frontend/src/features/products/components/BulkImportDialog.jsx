import { useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { axiosInstance } from '../../../App';
import { getErrorMessage } from '../../../utils/errors';
import { toast } from 'sonner';
import { Upload, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function BulkImportDialog({ open, onOpenChange }) {
    const queryClient = useQueryClient();
    const fileInputRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [result, setResult] = useState(null);

    const triggerPicker = () => fileInputRef.current?.click();

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        setUploading(true);
        setResult(null);
        try {
            const res = await axiosInstance.post('/products/bulk-import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setResult(res.data);
            queryClient.invalidateQueries({ queryKey: ['products'] });
            const { created, updated, errors } = res.data;
            if (errors.length > 0) {
                toast.warning(`${created} created, ${updated} updated, ${errors.length} row(s) had errors`);
            } else {
                toast.success(`${created} created, ${updated} updated`);
            }
        } catch (err) {
            toast.error(getErrorMessage(err, 'Failed to import file'));
        } finally {
            setUploading(false);
        }
    };

    const handleClose = (nextOpen) => {
        if (!nextOpen) setResult(null);
        onOpenChange(nextOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Import Products</DialogTitle>
                </DialogHeader>

                <p className="text-sm text-muted-foreground">
                    Upload a CSV or Excel (.xlsx) file. Rows with a SKU that already exists update that
                    product (only the columns you filled in — Stock replaces the current count); rows
                    with a new SKU create a new product. Leave SKU blank and one is generated from Name
                    and Category, same as the Add Product form. The <strong>Export</strong> button on this
                    page downloads a file in the same format you can edit and re-upload.
                </p>

                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".csv,.xlsx"
                    className="hidden"
                />
                <Button onClick={triggerPicker} disabled={uploading} className="w-full gap-2">
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploading ? 'Importing...' : 'Choose File'}
                </Button>

                {result && (
                    <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                            {result.created} created, {result.updated} updated
                        </div>

                        {result.warnings.length > 0 && (
                            <div className="space-y-1">
                                <p className="text-xs font-semibold text-amber-600 flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5" /> {result.warnings.length} warning(s)
                                </p>
                                <div className="max-h-32 overflow-y-auto rounded-md border border-border text-xs divide-y">
                                    {result.warnings.map((w, i) => (
                                        <div key={i} className="px-2 py-1.5 text-muted-foreground">
                                            Row {w.row}{w.sku ? ` (${w.sku})` : ''}: {w.reason}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {result.errors.length > 0 && (
                            <div className="space-y-1">
                                <p className="text-xs font-semibold text-red-600 flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5" /> {result.errors.length} error(s) — not imported
                                </p>
                                <div className="max-h-32 overflow-y-auto rounded-md border border-border text-xs divide-y">
                                    {result.errors.map((err, i) => (
                                        <div key={i} className="px-2 py-1.5 text-muted-foreground">
                                            Row {err.row}{err.sku ? ` (${err.sku})` : ''}: {err.reason}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
