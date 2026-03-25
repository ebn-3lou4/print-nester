import React, { useCallback } from 'react';
import { Upload } from 'lucide-react';

interface ImageDropZoneProps {
  onImagesAdded: (images: File[]) => void;
}

const ImageDropZone: React.FC<ImageDropZoneProps> = ({ onImagesAdded }) => {
  const [isDragging, setIsDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length) onImagesAdded(files);
  }, [onImagesAdded]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));
    if (files.length) onImagesAdded(files);
    e.target.value = '';
  }, [onImagesAdded]);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`
        border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all
        ${isDragging
          ? 'border-primary bg-primary/10'
          : 'border-border hover:border-primary/50 hover:bg-card/50'
        }
      `}
    >
      <Upload className="mx-auto mb-3 text-muted-foreground" size={32} />
      <p className="text-sm font-semibold text-foreground mb-1">
        اسحب الصور هنا أو اضغط للاختيار
      </p>
      <p className="text-xs text-muted-foreground">
        PNG, JPG — يتم الحفاظ على الدقة الأصلية (300 DPI)
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileSelect}
      />
    </div>
  );
};

export default ImageDropZone;
