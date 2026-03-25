import React from 'react';
import { X, Plus, Minus, RotateCw, Lock, Unlock } from 'lucide-react';
import { NestImage, pxToCm } from '@/lib/nesting';

interface ImageListProps {
  images: NestImage[];
  onRemove: (id: string) => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRotate: (id: string) => void;
  imageRotations: Map<string, number>;
  imageLocks?: Map<string, boolean>;
  onToggleLock?: (id: string) => void;
}

const ImageList: React.FC<ImageListProps> = ({ images, onRemove, onUpdateQuantity, onRotate, imageRotations, imageLocks, onToggleLock }) => {
  if (images.length === 0) return null;

  const totalCount = images.reduce((sum, img) => sum + img.quantity, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          {images.length} صورة — {totalCount} نسخة إجمالية
        </span>
      </div>
      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
        {images.map((img) => {
          const rotation = imageRotations.get(img.id) || 0;
          return (
            <div
              key={img.id}
              className="flex items-center gap-3 bg-card border border-border rounded-md p-2 group animate-fade-in"
            >
              <div className="relative flex-shrink-0">
                <img
                  src={img.img.src}
                  alt={img.name}
                  className="w-10 h-10 object-contain rounded border border-border bg-background"
                  style={{ transform: `rotate(${rotation}deg)`, transformOrigin: 'center center' }}
                />
                {(() => {
                  const locked = imageLocks?.get(img.id);
                  return (
                    <button
                      onClick={() => !locked && onRotate(img.id)}
                      disabled={locked}
                      aria-pressed={locked ? 'true' : 'false'}
                      className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center transition-opacity ${locked ? 'bg-muted/70 text-muted-foreground opacity-100 cursor-not-allowed' : 'bg-primary text-primary-foreground opacity-0 group-hover:opacity-100 hover:bg-primary/80'}`}
                      title={locked ? 'مقفل - لا يمكن التدوير' : 'تدوير الصورة'}
                    >
                      <RotateCw size={10} />
                    </button>
                  );
                })()}
                <button
                  onClick={() => onToggleLock && onToggleLock(img.id)}
                  className="absolute -bottom-1 -right-1 w-5 h-5 bg-background border border-border rounded-full flex items-center justify-center text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity hover:bg-muted/80"
                  title="قفل وجه الصورة"
                >
                  {imageLocks?.get(img.id) ? <Lock size={10} /> : <Unlock size={10} />}
                </button>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{img.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {img.w}×{img.h}px — {pxToCm(img.w)}×{pxToCm(img.h)} سم
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => onUpdateQuantity(img.id, Math.max(1, img.quantity - 1))}
                  className="w-6 h-6 flex items-center justify-center rounded bg-background border border-border hover:border-primary/50 text-muted-foreground hover:text-foreground transition-all"
                >
                  <Minus size={10} />
                </button>
                <input
                  type="number"
                  value={img.quantity}
                  onChange={(e) => {
                    const v = parseInt(e.target.value);
                    if (v >= 1 && v <= 999) onUpdateQuantity(img.id, v);
                  }}
                  min={1}
                  max={999}
                  className="w-10 h-6 text-center text-xs font-bold bg-background border border-border rounded text-foreground outline-none focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  onClick={() => onUpdateQuantity(img.id, Math.min(999, img.quantity + 1))}
                  className="w-6 h-6 flex items-center justify-center rounded bg-background border border-border hover:border-primary/50 text-muted-foreground hover:text-foreground transition-all"
                >
                  <Plus size={10} />
                </button>
              </div>
              <button
                onClick={() => onRemove(img.id)}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-destructive/20 rounded text-destructive flex-shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ImageList;
