import { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { axiosInstance, buildBackendAssetUrl } from '../../../App';
import { toast } from 'sonner';

export default function ImageUpload({ value, onChange, onRemove }) {
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            toast.error('File size too large. Maximum 5MB allowed.');
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        setUploading(true);
        try {
            const response = await axiosInstance.post('/upload', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            onChange(response.data.image_url);
            toast.success('Image uploaded successfully');
        } catch (error) {
            console.error('Upload error:', error);
            toast.error('Failed to upload image');
        } finally {
            setUploading(false);
        }
    };

    const triggerUpload = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className="space-y-4 w-full">
            <div className="flex items-center gap-4">
                {value ? (
                    <div className="relative w-40 h-40 rounded-xl overflow-hidden border border-white/10 group">
                        <img
                            src={buildBackendAssetUrl(value)}
                            alt="Product"
                            className="w-full h-full object-cover transition-transform group-hover:scale-110"
                        />
                        <button
                            type="button"
                            onClick={onRemove}
                            className="absolute top-2 right-2 p-1.5 bg-red-500 rounded-lg text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                ) : (
                    <div
                        onClick={triggerUpload}
                        className="w-40 h-40 rounded-xl border-2 border-dashed border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500/50 hover:bg-white/5 transition-all group"
                    >
                        {uploading ? (
                            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                        ) : (
                            <>
                                <div className="p-3 rounded-full bg-slate-800 group-hover:bg-slate-700 transition-colors">
                                    <Upload className="w-6 h-6 text-slate-400" />
                                </div>
                                <p className="mt-2 text-xs text-slate-500 font-medium">Click to upload</p>
                            </>
                        )}
                    </div>
                )}

                <div className="flex-1">
                    <h4 className="text-sm font-semibold text-slate-200">Product Image</h4>
                    <p className="text-xs text-slate-500 mt-1">
                        Supports JPG, PNG or WebP. Max size 5MB.
                    </p>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*"
                        className="hidden"
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={triggerUpload}
                        disabled={uploading}
                        className="mt-3 border-white/10 text-xs"
                    >
                        {value ? 'Change Image' : 'Select Image'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
