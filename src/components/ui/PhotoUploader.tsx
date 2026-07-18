import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, X, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface PhotoUploaderProps {
    bucket: string;
    folderPath: string; // e.g. "bills" or "dupattas"
    existingPhotos?: string[]; // Array of full public URLs
    onPhotosChange: (urls: string[]) => void;
    maxPhotos?: number;
}

export default function PhotoUploader({
    bucket,
    folderPath,
    existingPhotos = [],
    onPhotosChange,
    maxPhotos = 5,
}: PhotoUploaderProps) {
    const [uploading, setUploading] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;

        if (existingPhotos.length + e.target.files.length > maxPhotos) {
            toast.error(`You can only upload up to ${maxPhotos} photos`);
            return;
        }

        setUploading(true);
        const newUrls: string[] = [];

        try {
            for (const file of Array.from(e.target.files)) {
                const fileExt = file.name.split(".").pop();
                const fileName = `${folderPath}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

                const { error: uploadError } = await supabase.storage
                    .from(bucket)
                    .upload(fileName, file);

                if (uploadError) throw uploadError;

                const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
                newUrls.push(data.publicUrl);
            }

            onPhotosChange([...existingPhotos, ...newUrls]);
            toast.success("Photos uploaded!");
        } catch (error: any) {
            console.error("Upload error:", error);
            toast.error("Failed to upload photos");
        } finally {
            setUploading(false);
            // Reset input
            e.target.value = "";
        }
    };

    const removePhoto = (indexToRemove: number) => {
        const updated = existingPhotos.filter((_, i) => i !== indexToRemove);
        onPhotosChange(updated);
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <Label className="text-base font-semibold flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-gold" />
                    Photos
                    <span className="text-xs text-muted-foreground font-normal">
                        ({existingPhotos.length}/{maxPhotos})
                    </span>
                </Label>

                {existingPhotos.length < maxPhotos && (
                    <div>
                        <input
                            type="file"
                            id="photo-upload"
                            multiple
                            accept="image/*"
                            className="hidden"
                            onChange={handleFileChange}
                            disabled={uploading}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={uploading}
                            className="h-8"
                            onClick={() => document.getElementById("photo-upload")?.click()}
                        >
                            {uploading ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                            ) : (
                                <Plus className="w-3.5 h-3.5 mr-1" />
                            )}
                            Add Photos
                        </Button>
                    </div>
                )}
            </div>

            {existingPhotos.length > 0 ? (
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                    {existingPhotos.map((url, index) => (
                        <div key={index} className="group relative aspect-square bg-secondary/30 rounded-lg overflow-hidden border border-border">
                            <img
                                src={url}
                                alt={`Uploaded ${index + 1}`}
                                className="w-full h-full object-cover"
                                onClick={() => window.open(url, "_blank")}
                            />
                            <button
                                type="button"
                                onClick={() => removePhoto(index)}
                                className="absolute top-1 right-1 p-1 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-xs text-muted-foreground text-center py-4 border border-dashed border-border rounded-lg bg-secondary/10">
                    No photos added yet
                </div>
            )}
        </div>
    );
}
