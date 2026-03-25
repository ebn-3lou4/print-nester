import React, { useState, useCallback, useEffect } from 'react';
import { Download, RotateCw, Trash2, Layers, Wand2, Layout, BarChart3, Ruler, Maximize, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ImageDropZone from '@/components/ImageDropZone';
import ImageList from '@/components/ImageList';
import NestingCanvas from '@/components/NestingCanvas';
import { Link } from "react-router-dom";
import { NestImage, nestImages, renderToCanvas, cmToPx, autoFillQuantities, optimizeWasteSpace, NestResult } from '@/lib/nesting';

const NestingPage: React.FC = () => {
  const [images, setImages] = useState<NestImage[]>([]);
  const [sheetW, setSheetW] = useState(100);
  const [sheetH, setSheetH] = useState(50);
  const [spacing, setSpacing] = useState(0.5);
  const [allowRotation, setAllowRotation] = useState(true);
  const [dpi] = useState(300);
  const [nestResult, setNestResult] = useState<NestResult | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark' | 'contrast'>('dark');
  const [imageRotations, setImageRotations] = useState<Map<string, number>>(new Map());
  const [imageLocks, setImageLocks] = useState<Map<string, boolean>>(new Map());
  const [persistImages, setPersistImages] = useState<boolean>(false);

  // Load from localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    const savedData = localStorage.getItem('nestingData');
    const savedImages = localStorage.getItem('savedImages');
    const savedRotations = localStorage.getItem('imageRotations');

    if (savedTheme) {
      setTheme(savedTheme);
    }

    if (savedData) {
      try {
        const data = JSON.parse(savedData);
        setSheetW(data.sheetW || 100);
        setSheetH(data.sheetH || 50);
        setSpacing(data.spacing || 0.5);
        setAllowRotation(data.allowRotation ?? true);
      } catch (e) {
        console.error('Failed to load settings:', e);
      }
    }

    if (savedImages) {
      try {
        const imageDataArray = JSON.parse(savedImages);
        const loadedImages: NestImage[] = [];

        imageDataArray.forEach((data: any) => {
          const img = new Image();
          img.onload = () => {
            loadedImages.push({
              id: data.id,
              name: data.name,
              img,
              w: data.w,
              h: data.h,
              quantity: data.quantity,
            });

            if (loadedImages.length === imageDataArray.length) {
              setImages(loadedImages);
            }
          };
          img.src = data.src;
        });
      } catch (e) {
        console.error('Failed to load images:', e);
      }
    }

    // do not auto-load saved images unless user enabled persistence
    if (savedImages && persistImages) {
      try {
        const imageDataArray = JSON.parse(savedImages);
        const loadedImages: NestImage[] = [];

        imageDataArray.forEach((data: any) => {
          const img = new Image();
          img.onload = () => {
            loadedImages.push({
              id: data.id,
              name: data.name,
              img,
              w: data.w,
              h: data.h,
              quantity: data.quantity,
            });

            if (loadedImages.length === imageDataArray.length) {
              setImages(loadedImages);
            }
          };
          img.src = data.src;
        });
      } catch (e) {
        console.error('Failed to load images:', e);
      }
    }

    if (savedRotations) {
      try {
        const rotationsArray = JSON.parse(savedRotations);
        setImageRotations(new Map(rotationsArray));
      } catch (e) {
        console.error('Failed to load rotations:', e);
      }
    }

    const savedLocks = localStorage.getItem('imageLocks');
    if (savedLocks) {
      try {
        const locksArray = JSON.parse(savedLocks);
        setImageLocks(new Map(locksArray));
      } catch (e) {
        console.error('Failed to load locks:', e);
      }
    }
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('nestingData', JSON.stringify({
      sheetW,
      sheetH,
      spacing,
      allowRotation,
    }));
  }, [sheetW, sheetH, spacing, allowRotation]);

  // Save image data and rotations to localStorage
  useEffect(() => {
    // only persist images when user opts in for local persistence (security)
    if (persistImages && images.length > 0) {
      const imageData = images.map(img => ({
        id: img.id,
        name: img.name,
        src: img.img.src,
        w: img.w,
        h: img.h,
        quantity: img.quantity,
      }));
      localStorage.setItem('savedImages', JSON.stringify(imageData));
    } else {
      // remove persisted images to improve security
      localStorage.removeItem('savedImages');
    }
  }, [images]);

  // Save image rotations to localStorage
  useEffect(() => {
    if (imageRotations.size > 0) {
      localStorage.setItem('imageRotations', JSON.stringify(Array.from(imageRotations.entries())));
    } else {
      localStorage.removeItem('imageRotations');
    }
  }, [imageRotations]);

  // Save image locks to localStorage
  useEffect(() => {
    if (imageLocks.size > 0) {
      localStorage.setItem('imageLocks', JSON.stringify(Array.from(imageLocks.entries())));
    } else {
      localStorage.removeItem('imageLocks');
    }
  }, [imageLocks]);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    // remove any previous theme classes
    root.classList.remove('dark');
    root.classList.remove('high-contrast');
    root.classList.remove('theme-light');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'contrast') {
      root.classList.add('high-contrast');
    } else if (theme === 'light') {
      root.classList.add('theme-light');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const sheetWPx = cmToPx(sheetW, dpi);
  const sheetHPx = cmToPx(sheetH, dpi);
  const spacingPx = cmToPx(spacing, dpi);

  const handleImagesAdded = useCallback((files: File[]) => {
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const nestImg: NestImage = {
            id: crypto.randomUUID(),
            name: file.name,
            img,
            w: img.naturalWidth,
            h: img.naturalHeight,
            quantity: 1,
          };
          setImages(prev => [...prev, nestImg]);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  }, []);

  const handleRemove = useCallback((id: string) => {
    setImages(prev => prev.filter(i => i.id !== id));
    setImageRotations(prev => {
      const newMap = new Map(prev);
      newMap.delete(id);
      return newMap;
    });
    setImageLocks(prev => {
      const newMap = new Map(prev);
      newMap.delete(id);
      return newMap;
    });
  }, []);

  const handleUpdateQuantity = useCallback((id: string, quantity: number) => {
    setImages(prev => prev.map(img => img.id === id ? { ...img, quantity } : img));
  }, []);

  const handleRotateImage = useCallback((id: string) => {
    // prevent manual rotation if image is locked
    if (imageLocks.get(id)) return;
    setImageRotations(prev => {
      const newMap = new Map(prev);
      const current = newMap.get(id) || 0;
      const newRotation = (current + 90) % 360;
      newMap.set(id, newRotation);
      return newMap;
    });
  }, [imageLocks]);

  const handleToggleLock = useCallback((id: string) => {
    setImageLocks(prev => {
      const newMap = new Map(prev);
      const current = newMap.get(id) || false;
      newMap.set(id, !current);
      return newMap;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setImages([]);
    setNestResult(null);
  }, []);

  const handleAutoNest = useCallback(() => {
    if (images.length === 0) { setNestResult(null); return; }
    const result = nestImages(images, sheetWPx, sheetHPx, spacingPx, allowRotation, imageRotations, imageLocks);
    setNestResult(result);
  }, [images, sheetWPx, sheetHPx, spacingPx, allowRotation]);

  const handleAutoFill = useCallback(() => {
    if (images.length === 0) return;
    const quantities = optimizeWasteSpace(images, sheetWPx, sheetHPx, spacingPx, allowRotation, imageRotations, imageLocks);
    const updated = images.map(img => ({ ...img, quantity: quantities.get(img.id) || 1 }));
    setImages(updated);
    const result = nestImages(updated, sheetWPx, sheetHPx, spacingPx, allowRotation, imageRotations, imageLocks);
    setNestResult(result);
  }, [images, sheetWPx, sheetHPx, spacingPx, allowRotation, imageRotations, imageLocks]);

  const handleExport = useCallback(() => {
    if (!nestResult || nestResult.boxes.length === 0) return;
    const canvas = renderToCanvas(nestResult, dpi);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nested-layout-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }, [nestResult, dpi]);

  const totalCopies = images.reduce((sum, img) => sum + img.quantity, 0);

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-md shadow-primary/30">
              <Layers size={16} className="text-primary-foreground" />
            </div>
            <span className="font-display font-extrabold text-sm">Auto Nesting</span>
            <span className="text-[10px] font-bold text-primary bg-primary/15 border border-primary/30 rounded-full px-2 py-0.5">WEB</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/calculator">
              <Button
                size="sm"
                variant="outline"
              >
                🖨️ حاسبة المطبعة
              </Button>
            </Link>
            <Button
              size="sm"
              onClick={handleExport}
              disabled={!nestResult || nestResult.boxes.length === 0}
            >
              <Download size={14} />
              تصدير PNG
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr_380px] gap-6 items-start">

          {/* Left Sidebar - Upload & Settings */}
          <div className="space-y-4 lg:sticky lg:top-20 order-2 lg:order-1">

            {/* Upload */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layout size={14} className="text-primary" />
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">رفع الصور</span>
                </div>
                {images.length > 0 && (
                  <button onClick={handleClearAll} className="text-destructive hover:text-destructive/80 transition-colors">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div className="p-4 space-y-3">
                <ImageDropZone onImagesAdded={handleImagesAdded} />
                  <ImageList images={images} onRemove={handleRemove} onUpdateQuantity={handleUpdateQuantity} onRotate={handleRotateImage} imageRotations={imageRotations} imageLocks={imageLocks} onToggleLock={handleToggleLock} />
                  <div className="flex items-center gap-2 mt-2">
                    <input id="persistImages" type="checkbox" checked={persistImages} onChange={(e) => setPersistImages(e.target.checked)} className="w-4 h-4" />
                    <label htmlFor="persistImages" className="text-xs font-bold text-muted-foreground">حفظ الصور محلياً (تعطيل يحذف الصور المحفوظة)</label>
                  </div>
              </div>
            </div>

            {/* Sheet Settings */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <Ruler size={14} className="text-primary" />
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">إعدادات الشيت</span>
                </div>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground">العرض (سم)</label>
                    <input
                      type="number"
                      value={sheetW}
                      onChange={(e) => setSheetW(Number(e.target.value) || 1)}
                      min={1} step={0.5}
                      className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm font-semibold text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground">الارتفاع (سم)</label>
                    <input
                      type="number"
                      value={sheetH}
                      onChange={(e) => setSheetH(Number(e.target.value) || 1)}
                      min={1} step={0.5}
                      className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm font-semibold text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground">المسافة بين الصور (سم)</label>
                  <input
                    type="range" min={0} max={5} step={0.1} value={spacing}
                    onChange={(e) => setSpacing(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                  <div className="text-xs text-muted-foreground text-center font-bold">{spacing} سم</div>
                </div>

                <div className="flex items-center justify-between py-2 px-3 bg-background rounded-md border border-border">
                  <div className="flex items-center gap-2">
                    <RotateCw size={14} className="text-muted-foreground" />
                    <span className="text-xs font-bold text-foreground">السماح بالدوران 90°</span>
                  </div>
                  <button
                    onClick={() => setAllowRotation(!allowRotation)}
                    className={`w-10 h-5 rounded-full transition-all relative ${allowRotation ? 'bg-primary' : 'bg-muted'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-primary-foreground absolute top-0.5 transition-all ${allowRotation ? 'right-0.5' : 'right-5'}`} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Center - Preview Area */}
          <div className="space-y-4 order-1 lg:order-2">
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layout size={14} className="text-primary" />
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">معاينة التوزيع</span>
                </div>
                {nestResult && (
                  <span className="text-[10px] text-muted-foreground font-bold">
                    {sheetW}×{sheetH} سم — {nestResult.boxes.length} نسخة — استخدام {nestResult.utilization}%
                  </span>
                )}
              </div>
              <div className="p-4 bg-background/50">
                <NestingCanvas result={nestResult} sheetWidthPx={sheetWPx} sheetHeightPx={sheetHPx} imageLocks={imageLocks} />
              </div>
            </div>

            {nestResult && nestResult.boxes.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-card border border-border rounded-xl p-4 text-center">
                  <BarChart3 size={16} className="text-primary mx-auto mb-2" />
                  <div className="text-2xl font-display font-black text-primary">{nestResult.boxes.length}</div>
                  <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">صور مرتبة</div>
                </div>
                <div className={`bg-card border rounded-xl p-4 text-center ${nestResult.utilization >= 70 ? 'border-success/40' : nestResult.utilization >= 50 ? 'border-warning/40' : 'border-destructive/40'}`}>
                  <div className={`text-2xl font-display font-black ${nestResult.utilization >= 70 ? 'text-success' : nestResult.utilization >= 50 ? 'text-warning' : 'text-destructive'}`}>
                    {nestResult.utilization}%
                  </div>
                  <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">نسبة الاستخدام</div>
                </div>
                <div className="bg-card border border-border rounded-xl p-4 text-center">
                  <Ruler size={16} className="text-muted-foreground mx-auto mb-2" />
                  <div className="text-2xl font-display font-black text-foreground">{sheetW}×{sheetH}</div>
                  <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">حجم الشيت (سم)</div>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar - Actions & Theme */}
          <div className="space-y-4 lg:sticky lg:top-20 order-3">

            {/* Theme Selector */}
            <div className="w-full h-10 flex items-center justify-between gap-2 bg-card border border-border rounded-lg p-1">
              <button
                onClick={() => setTheme('light')}
                className={`flex-1 h-8 rounded text-sm font-semibold transition-all ${theme === 'light' ? 'bg-primary text-primary-foreground' : 'bg-transparent text-foreground hover:bg-muted/40'}`}
                title="وضع فاتح"
              >
                فاتح
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`flex-1 h-8 rounded text-sm font-semibold transition-all ${theme === 'dark' ? 'bg-primary text-primary-foreground' : 'bg-transparent text-foreground hover:bg-muted/40'}`}
                title="وضع داكن"
              >
                داكن
              </button>
              <button
                onClick={() => setTheme('contrast')}
                className={`flex-1 h-8 rounded text-sm font-semibold transition-all ${theme === 'contrast' ? 'bg-primary text-primary-foreground' : 'bg-transparent text-foreground hover:bg-muted/40'}`}
                title="تباين عالي"
              >
                تباين
              </button>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <Button className="w-full h-12 text-sm font-bold" variant="default" onClick={handleAutoFill} disabled={images.length === 0}>
                <Maximize size={16} />
                ملء تلقائي — أكبر عدد ممكن
              </Button>
              <Button className="w-full h-11 text-sm font-bold" variant="secondary" onClick={handleAutoNest} disabled={images.length === 0}>
                <Wand2 size={16} />
                Auto Nest — توزيع تلقائي
                {totalCopies > 0 && <span className="mr-1 text-secondary-foreground/70">({totalCopies} نسخة)</span>}
              </Button>
              <Button aria-label="حفظ PNG" className="w-full h-11 text-sm font-bold" variant="secondary" onClick={handleExport} disabled={!nestResult || nestResult.boxes.length === 0}>
                <Download size={16} />
                حفظ PNG شفاف (جودة كاملة)
              </Button>
              
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NestingPage;
