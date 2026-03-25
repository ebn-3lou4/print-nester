import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Settings, History, Palette, Save, Printer, RotateCcw, Trash2, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SheetSize {
  name: string;
  width: number;
  height: number;
}

interface DesignSize {
  name: string;
  width: number;
  height: number;
}

interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
  gapHorizontal: number;
  gapVertical: number;
}

interface LayoutResult {
  columns: number;
  rows: number;
  count: number;
  utilization: number;
  waste: number;
  effectiveWidth: number;
  effectiveHeight: number;
}

const CalculatorPage: React.FC = () => {
  // Sheet sizes
  const [sheetSizes, setSheetSizes] = useState<SheetSize[]>([
    { name: '70×100', width: 70, height: 100 },
    { name: '65×92', width: 65, height: 92 },
    { name: '60×90', width: 60, height: 90 },
    { name: 'A2 (42×59.4)', width: 42, height: 59.4 },
    { name: 'A3 (29.7×42)', width: 29.7, height: 42 },
    { name: 'A4 (21×29.7)', width: 21, height: 29.7 }
  ]);

  const [designSizes, setDesignSizes] = useState<DesignSize[]>([
    { name: 'Card (9×5.5)', width: 9, height: 5.5 },
    { name: 'Card (8.5×5.5)', width: 8.5, height: 5.5 },
    { name: 'A7 (10.5×7.4)', width: 10.5, height: 7.4 },
    { name: 'A6 (14.8×10.5)', width: 14.8, height: 10.5 },
    { name: 'A5 (21×14.8)', width: 21, height: 14.8 },
    { name: 'Flyer (15×21)', width: 15, height: 21 },
    { name: 'Booklet (10×21)', width: 10, height: 21 },
    { name: 'Sticker (10×15)', width: 10, height: 15 }
  ]);

  // Form state
  const [clientName, setClientName] = useState('');
  const [jobName, setJobName] = useState('');
  const [jobNotes, setJobNotes] = useState('');
  
  const [sheetWidth, setSheetWidth] = useState(70);
  const [sheetHeight, setSheetHeight] = useState(100);
  const [designWidth, setDesignWidth] = useState(9);
  const [designHeight, setDesignHeight] = useState(5.5);
  
  const [marginMode, setMarginMode] = useState<'linked' | 'separate' | 'none'>('linked');
  const [linkedMargin, setLinkedMargin] = useState(0.5);
  const [linkedGap, setLinkedGap] = useState(0.3);
  
  const [margins, setMargins] = useState<Margins>({
    top: 0.5,
    bottom: 0.5,
    left: 0.5,
    right: 0.5,
    gapHorizontal: 0.3,
    gapVertical: 0.3
  });
  
  const [bleedEnabled, setBleedEnabled] = useState(true);
  const [bleedAmount, setBleedAmount] = useState(0.3);
  
  const [quantity, setQuantity] = useState(500);
  const [targetPieces, setTargetPieces] = useState(0);

  // Cost calculation state
  const [paperCost, setPaperCost] = useState(50); // per sheet
  const [printingCost, setPrintingCost] = useState(20); // per sheet
  const [cuttingCost, setCuttingCost] = useState(5); // per sheet

  // Results
  const [layoutResult, setLayoutResult] = useState<LayoutResult | null>(null);
  const [compareResult, setCompareResult] = useState<{ normal: LayoutResult; rotated: LayoutResult } | null>(null);

  // UI state
  const [showSheetManager, setShowSheetManager] = useState(false);
  const [showDesignManager, setShowDesignManager] = useState(false);
  const [activeTab, setActiveTab] = useState<'calculator' | 'compare' | 'history' | 'templates' | 'export' | 'themes' | 'simulation' | 'qrcode'>('calculator');

  // Calculate layout
  const calculateLayout = (sheetW: number, sheetH: number, designW: number, designH: number): LayoutResult => {
    const effectiveDesignWidth = designW + (bleedEnabled ? bleedAmount * 2 : 0);
    const effectiveDesignHeight = designH + (bleedEnabled ? bleedAmount * 2 : 0);
    
    let usableWidth = sheetW;
    let usableHeight = sheetH;
    let gapH = 0;
    let gapV = 0;
    
    if (marginMode === 'linked') {
      usableWidth = sheetW - (linkedMargin * 2);
      usableHeight = sheetH - (linkedMargin * 2);
      gapH = linkedGap;
      gapV = linkedGap;
    } else if (marginMode === 'separate') {
      usableWidth = sheetW - margins.left - margins.right;
      usableHeight = sheetH - margins.top - margins.bottom;
      gapH = margins.gapHorizontal;
      gapV = margins.gapVertical;
    }
    
    const columns = Math.floor((usableWidth + gapH) / (effectiveDesignWidth + gapH));
    const rows = Math.floor((usableHeight + gapV) / (effectiveDesignHeight + gapV));
    const count = Math.max(0, columns) * Math.max(0, rows);
    const utilization = (sheetW * sheetH > 0) ? Math.round((count * effectiveDesignWidth * effectiveDesignHeight) / (sheetW * sheetH) * 100) : 0;
    
    return {
      columns: Math.max(0, columns),
      rows: Math.max(0, rows),
      count,
      utilization,
      waste: 100 - utilization,
      effectiveWidth: effectiveDesignWidth,
      effectiveHeight: effectiveDesignHeight
    };
  };

  // Calculate cost
  const calculateCost = () => {
    if (!layoutResult || layoutResult.count === 0) return null;
    
    const totalSheets = quantity;
    const totalPieces = layoutResult.count * quantity;
    const costPerSheet = paperCost + printingCost + cuttingCost;
    const totalCost = costPerSheet * totalSheets;
    const costPerPiece = totalPieces > 0 ? totalCost / totalPieces : 0;
    
    return {
      totalSheets,
      totalPieces,
      costPerSheet,
      totalCost,
      costPerPiece,
      paperCost: paperCost * totalSheets,
      printingCost: printingCost * totalSheets,
      cuttingCost: cuttingCost * totalSheets
    };
  };

  // Update calculations
  useEffect(() => {
    if (sheetWidth > 0 && sheetHeight > 0 && designWidth > 0 && designHeight > 0) {
      const result = calculateLayout(sheetWidth, sheetHeight, designWidth, designHeight);
      setLayoutResult(result);
      
      if (activeTab === 'compare') {
        const rotated = calculateLayout(sheetWidth, sheetHeight, designHeight, designWidth);
        setCompareResult({ normal: result, rotated });
      }
    }
  }, [sheetWidth, sheetHeight, designWidth, designHeight, marginMode, linkedMargin, linkedGap, margins, bleedEnabled, bleedAmount, activeTab]);

  // Get current margins
  const getCurrentMargins = (): Margins => {
    if (marginMode === 'none') {
      return { top: 0, bottom: 0, left: 0, right: 0, gapHorizontal: 0, gapVertical: 0 };
    }
    if (marginMode === 'linked') {
      return {
        top: linkedMargin,
        bottom: linkedMargin,
        left: linkedMargin,
        right: linkedMargin,
        gapHorizontal: linkedGap,
        gapVertical: linkedGap
      };
    }
    return margins;
  };

  // Render SVG preview
  const renderPreview = (result: LayoutResult, width: number = 380, height: number = 280) => {
    if (!result) return null;
    
    const padding = 22;
    const scale = Math.min((width - padding * 2) / sheetWidth, (height - padding * 2) / sheetHeight);
    const scaledSheetWidth = sheetWidth * scale;
    const scaledSheetHeight = sheetHeight * scale;
    const offsetX = (width - scaledSheetWidth) / 2;
    const offsetY = (height - scaledSheetHeight) / 2;
    
    const currentMargins = getCurrentMargins();
    const usableWidth = (sheetWidth - currentMargins.left - currentMargins.right) * scale;
    const usableHeight = (sheetHeight - currentMargins.top - currentMargins.bottom) * scale;
    const usableOffsetX = offsetX + currentMargins.left * scale;
    const usableOffsetY = offsetY + currentMargins.top * scale;
    
    const gridWidth = (result.columns * result.effectiveWidth + (result.columns - 1) * currentMargins.gapHorizontal) * scale;
    const gridHeight = (result.rows * result.effectiveHeight + (result.rows - 1) * currentMargins.gapVertical) * scale;
    const gridOffsetX = usableOffsetX + (usableWidth - gridWidth) / 2;
    const gridOffsetY = usableOffsetY + (usableHeight - gridHeight) / 2;
    
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Sheet background */}
        <rect
          x={offsetX}
          y={offsetY}
          width={scaledSheetWidth}
          height={scaledSheetHeight}
          fill="hsl(220, 13%, 18%)"
          stroke="hsl(215, 25%, 27%)"
          strokeWidth={1.5}
          rx={4}
        />
        
        {/* Usable area */}
        {usableWidth > 0 && usableHeight > 0 && (
          <rect
            x={usableOffsetX}
            y={usableOffsetY}
            width={usableWidth}
            height={usableHeight}
            fill="none"
            stroke="hsl(215, 25%, 40%)"
            strokeWidth={0.7}
            strokeDasharray="4,3"
            rx={2}
          />
        )}
        
        {/* Items */}
        {result.columns > 0 && result.rows > 0 && (
          <>
            {Array.from({ length: result.columns }).map((_, col) =>
              Array.from({ length: result.rows }).map((_, row) => {
                const x = gridOffsetX + col * (result.effectiveWidth + currentMargins.gapHorizontal) * scale;
                const y = gridOffsetY + row * (result.effectiveHeight + currentMargins.gapVertical) * scale;
                const itemWidth = result.effectiveWidth * scale;
                const itemHeight = result.effectiveHeight * scale;
                
                return (
                  <g key={`${col}-${row}`}>
                    {bleedEnabled && bleedAmount > 0 ? (
                      <>
                        {/* Bleed area */}
                        <rect
                          x={x}
                          y={y}
                          width={itemWidth}
                          height={itemHeight}
                          fill="hsl(220, 13%, 10%)"
                          stroke="hsl(217, 91%, 60%)"
                          strokeWidth={0.6}
                          strokeDasharray="3,2"
                          rx={2}
                        />
                        {/* Design area */}
                        <rect
                          x={x + bleedAmount * scale}
                          y={y + bleedAmount * scale}
                          width={itemWidth - bleedAmount * 2 * scale}
                          height={itemHeight - bleedAmount * 2 * scale}
                          fill="hsl(217, 91%, 60%, 0.2)"
                          stroke="hsl(217, 91%, 70%)"
                          strokeWidth={1}
                          rx={1}
                        />
                      </>
                    ) : (
                      <rect
                        x={x}
                        y={y}
                        width={itemWidth}
                        height={itemHeight}
                        fill="hsl(217, 91%, 60%, 0.2)"
                        stroke="hsl(217, 91%, 70%)"
                        strokeWidth={1}
                        rx={2}
                      />
                    )}
                  </g>
                );
              })
            )}
          </>
        )}
        
        {/* Labels */}
        <text
          x={offsetX + scaledSheetWidth / 2}
          y={offsetY + scaledSheetHeight + 15}
          textAnchor="middle"
          fontSize={10}
          fill="hsl(215, 25%, 40%)"
          fontFamily="Cairo, sans-serif"
        >
          {sheetWidth} cm
        </text>
        <text
          x={offsetX - 8}
          y={offsetY + scaledSheetHeight / 2}
          textAnchor="middle"
          fontSize={10}
          fill="hsl(215, 25%, 40%)"
          fontFamily="Cairo, sans-serif"
          transform={`rotate(-90, ${offsetX - 8}, ${offsetY + scaledSheetHeight / 2})`}
        >
          {sheetHeight} cm
        </text>
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shadow-md shadow-primary/30">
              <Calculator size={16} className="text-primary-foreground" />
            </div>
            <div>
              <div className="text-lg font-display font-extrabold">حاسبة المطبعة</div>
              <div className="text-[10px] font-bold text-primary bg-primary/15 border border-primary/30 rounded-full px-2 py-0.5">v3.0</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button size="sm" variant="outline">
                🔄 العودة للنستينج
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-card border-b border-border">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-0">
            <div
              onClick={() => setActiveTab('calculator')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'calculator'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Calculator size={14} className="ml-2" />
              الحاسبة
            </div>
            <div
              onClick={() => setActiveTab('templates')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'templates'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              💾 القوالب
            </div>
            <div
              onClick={() => setActiveTab('export')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'export'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              📤 تصدير
            </div>
            <div
              onClick={() => setActiveTab('themes')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'themes'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              🎨 الثيمات
            </div>
            <div
              onClick={() => setActiveTab('simulation')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'simulation'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              🔄 محاكاة
            </div>
            <div
              onClick={() => setActiveTab('qrcode')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'qrcode'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              📱 QR
            </div>
            <div
              onClick={() => setActiveTab('compare')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'compare'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <RotateCcw size={14} className="ml-2" />
              مقارنة
            </div>
            <div
              onClick={() => setActiveTab('history')}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <History size={14} className="ml-2" />
              السجل
            </div>
            <div className="flex-1" />
            <div className="px-4 py-2">
              <div className="flex items-center gap-2 text-xs text-green-600 font-bold">
                <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse" />
                تم الحفظ التلقائي
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'calculator' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-5">
            {/* Left Column */}
            <div className="space-y-4">
              {/* Job Info */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                      <div className="text-xs font-bold text-primary">📝</div>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">معلومات الطلب</span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">اسم العميل</label>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="الشركة / الشخص"
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">اسم الطلب</label>
                      <input
                        type="text"
                        value={jobName}
                        onChange={(e) => setJobName(e.target.value)}
                        placeholder="بطاقة، فلاير، طباعة..."
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Sheet Size */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                        <div className="text-xs font-bold text-primary">📄</div>
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">مقاس الشيت</span>
                    </div>
                    <button
                      onClick={() => setShowSheetManager(!showSheetManager)}
                      className="px-2 py-1 text-xs font-bold bg-muted hover:bg-muted/80 rounded transition-colors"
                    >
                      <Settings size={12} className="ml-1" />
                      إدارة المقاسات
                    </button>
                  </div>
                </div>
                
                {showSheetManager && (
                  <div className="p-4 border-b border-border bg-muted/20">
                    <div className="space-y-2 max-h-32 overflow-y-auto mb-3">
                      {sheetSizes.map((size, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-input border border-border rounded-md">
                          <span className="text-sm font-medium">{size.name}</span>
                          <span className="text-xs text-muted-foreground">{size.width}×{size.height} cm</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="p-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">الطول (سم)</label>
                      <input
                        type="number"
                        value={sheetWidth}
                        onChange={(e) => setSheetWidth(parseFloat(e.target.value) || 0)}
                        min="1"
                        step="0.5"
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">العرض (سم)</label>
                      <input
                        type="number"
                        value={sheetHeight}
                        onChange={(e) => setSheetHeight(parseFloat(e.target.value) || 0)}
                        min="1"
                        step="0.5"
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">مقاس جاهز</label>
                      <select className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors">
                        <option value="">— اختر —</option>
                        {sheetSizes.map((size, index) => (
                          <option key={index} value={index}>{size.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Design Size */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                        <div className="text-xs font-bold text-primary">🎨</div>
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">مقاس التصميم</span>
                    </div>
                    <button
                      onClick={() => setShowDesignManager(!showDesignManager)}
                      className="px-2 py-1 text-xs font-bold bg-muted hover:bg-muted/80 rounded transition-colors"
                    >
                      <Settings size={12} className="ml-1" />
                      إدارة المقاسات
                    </button>
                  </div>
                </div>
                
                <div className="p-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">الطول (سم)</label>
                      <input
                        type="number"
                        value={designWidth}
                        onChange={(e) => setDesignWidth(parseFloat(e.target.value) || 0)}
                        min="0.1"
                        step="0.1"
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">العرض (سم)</label>
                      <input
                        type="number"
                        value={designHeight}
                        onChange={(e) => setDesignHeight(parseFloat(e.target.value) || 0)}
                        min="0.1"
                        step="0.1"
                        className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">مقاس جاهز</label>
                      <select className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors">
                        <option value="">— اختر —</option>
                        {designSizes.map((size, index) => (
                          <option key={index} value={index}>{size.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Margins */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                      <div className="text-xs font-bold text-primary">📏</div>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Margins & Spacing</span>
                  </div>
                </div>

                {/* Margin mode pills */}
                <div className="px-4 py-3 border-b border-border bg-muted/20">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Margins:</span>
                    <button
                      onClick={() => setMarginMode('linked')}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-colors ${
                        marginMode === 'linked'
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-input border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current ml-1" />
                      Linked
                    </button>
                    <button
                      onClick={() => setMarginMode('separate')}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-colors ${
                        marginMode === 'separate'
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-input border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current ml-1" />
                      Separate
                    </button>
                    <button
                      onClick={() => setMarginMode('none')}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-colors ${
                        marginMode === 'none'
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-input border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current ml-1" />
                      None
                    </button>
                  </div>
                </div>

                {/* Linked margins */}
                {marginMode === 'linked' && (
                  <div className="p-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-muted-foreground block mb-1">Sheet Margin (all sides)</label>
                        <div className="flex">
                          <input
                            type="number"
                            value={linkedMargin}
                            onChange={(e) => setLinkedMargin(parseFloat(e.target.value) || 0)}
                            min="0"
                            step="0.1"
                            className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                          />
                          <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                            cm
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-muted-foreground block mb-1">Gap Between Designs</label>
                        <div className="flex">
                          <input
                            type="number"
                            value={linkedGap}
                            onChange={(e) => setLinkedGap(parseFloat(e.target.value) || 0)}
                            min="0"
                            step="0.1"
                            className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                          />
                          <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                            cm
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bleed settings */}
                <div className="px-4 py-3 border-t border-border bg-muted/20">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Bleed:</span>
                    <button
                      onClick={() => setBleedEnabled(true)}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-colors ${
                        bleedEnabled
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-input border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current ml-1" />
                      Enable Bleed
                    </button>
                    <button
                      onClick={() => setBleedEnabled(false)}
                      className={`px-3 py-1.5 text-[11px] font-bold rounded-full border transition-colors ${
                        !bleedEnabled
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-input border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current ml-1" />
                      Disable Bleed
                    </button>
                  </div>
                </div>
                
                {bleedEnabled && (
                  <div className="p-4 border-t border-border">
                    <div className="max-w-xs">
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">Bleed Amount Around Each Design</label>
                      <div className="flex">
                        <input
                          type="number"
                          value={bleedAmount}
                          onChange={(e) => setBleedAmount(parseFloat(e.target.value) || 0)}
                          min="0"
                          step="0.05"
                          className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                        />
                        <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                          cm
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                      <div className="text-xs font-bold text-primary">📝</div>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Job Notes</span>
                  </div>
                </div>
                <div className="p-4">
                  <textarea
                    value={jobNotes}
                    onChange={(e) => setJobNotes(e.target.value)}
                    placeholder="Paper, grams, finishes, special instructions..."
                    rows={3}
                    className="w-full px-3 py-2 bg-input border border-border rounded-md text-sm font-medium resize-y focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              {/* Preview */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                        <div className="text-xs font-bold text-primary">👁️</div>
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Layout Preview</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground font-bold">
                      {layoutResult && `${sheetWidth}×${sheetHeight} | ${designWidth}×${designHeight} cm`}
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <div className="bg-input border border-border rounded-lg flex items-center justify-center min-h-[280px] p-2.5">
                    {layoutResult ? renderPreview(layoutResult) : (
                      <div className="text-center text-muted-foreground">
                        <div className="text-2xl mb-2">📐</div>
                        <div className="text-sm font-medium">Enter dimensions to see results</div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 mt-3">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                      <div className="w-2.5 h-2.5 bg-primary/20 border border-primary rounded-sm" />
                      Design
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                      <div className="w-2.5 h-2.5 bg-input border border-border border-dashed rounded-sm" />
                      Bleed
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                      <div className="w-2.5 h-2.5 bg-input border border-border rounded-sm" />
                      Sheet Margin
                    </div>
                  </div>
                </div>
              </div>

              {/* Results */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                      <div className="text-xs font-bold text-primary">📊</div>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Production Results</span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <div className={`bg-input border rounded-lg p-3 text-center transition-colors ${
                      layoutResult && layoutResult.count > 0 ? 'border-primary bg-primary/10' : 'border-border'
                    }`}>
                      <div className="text-2xl font-display font-black text-primary">
                        {layoutResult ? layoutResult.count : '—'}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">القطع للورقة</div>
                    </div>
                    <div className="bg-input border border-border rounded-lg p-3 text-center">
                      <div className="text-2xl font-display font-black text-foreground">
                        {layoutResult && layoutResult.count > 0 ? `${layoutResult.columns}×${layoutResult.rows}` : '—'}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">أعمدة × صفوف</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <div className={`bg-input border rounded-lg p-3 text-center transition-colors ${
                      layoutResult && layoutResult.utilization >= 70 ? 'border-green-600/40 bg-green-600/10' :
                      layoutResult && layoutResult.utilization >= 50 ? 'border-yellow-600/40 bg-yellow-600/10' :
                      layoutResult && layoutResult.utilization > 0 ? 'border-red-600/40 bg-red-600/10' :
                      'border-border'
                    }`}>
                      <div className={`text-2xl font-display font-black ${
                        layoutResult && layoutResult.utilization >= 70 ? 'text-green-600' :
                        layoutResult && layoutResult.utilization >= 50 ? 'text-yellow-600' :
                        layoutResult && layoutResult.utilization > 0 ? 'text-red-600' :
                        'text-foreground'
                      }`}>
                        {layoutResult ? `${layoutResult.utilization}%` : '—'}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">نسبة الاستخدام</div>
                    </div>
                    <div className={`bg-input border rounded-lg p-3 text-center transition-colors ${
                      layoutResult && layoutResult.waste <= 30 ? 'border-green-600/40 bg-green-600/10' :
                      layoutResult && layoutResult.waste <= 50 ? 'border-yellow-600/40 bg-yellow-600/10' :
                      layoutResult && layoutResult.waste < 100 ? 'border-red-600/40 bg-red-600/10' :
                      'border-border'
                    }`}>
                      <div className={`text-2xl font-display font-black ${
                        layoutResult && layoutResult.waste <= 30 ? 'text-green-600' :
                        layoutResult && layoutResult.waste <= 50 ? 'text-yellow-600' :
                        layoutResult && layoutResult.waste < 100 ? 'text-red-600' :
                        'text-foreground'
                      }`}>
                        {layoutResult ? `${layoutResult.waste}%` : '—'}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">نسبة الهدر</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-input border border-border rounded-lg p-3 text-center">
                      <div className="text-2xl font-display font-black text-foreground">
                        {(designWidth * designHeight).toFixed(1)}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">مساحة التصميم سم²</div>
                    </div>
                    <div className="bg-input border border-border rounded-lg p-3 text-center">
                      <div className="text-2xl font-display font-black text-foreground">
                        {(sheetWidth * sheetHeight).toFixed(1)}
                      </div>
                      <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">مساحة الشيت سم²</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Note */}
              <div className={`p-3 rounded-lg border ${
                !layoutResult || layoutResult.count === 0 ? 'bg-red-600/10 border-red-600/30 text-red-600' :
                layoutResult.waste <= 20 ? 'bg-green-600/10 border-green-600/30 text-green-600' :
                layoutResult.waste <= 40 ? 'bg-yellow-600/10 border-yellow-600/30 text-yellow-600' :
                'bg-red-600/10 border-red-600/30 text-red-600'
              }`}>
                <div className="text-sm font-bold">
                  {!layoutResult || layoutResult.count === 0 ? '⚠️ التصميم لا يناسب الشيت! قلل الهوامش أو تحقق من الأبعاد.' :
                   layoutResult.waste <= 20 ? `✅ ممتاز! ${layoutResult.count} قطعة (${layoutResult.columns} أعمدة × ${layoutResult.rows} صفوف)${bleedEnabled && bleedAmount > 0 ? ` | مع Bleed: ${layoutResult.effectiveWidth.toFixed(2)}×${layoutResult.effectiveHeight.toFixed(2)}سم` : ''} | استخدام ${layoutResult.utilization}%` :
                   layoutResult.waste <= 40 ? `⚠️ مقبول. ${layoutResult.count} قطعة (${layoutResult.columns} أعمدة × ${layoutResult.rows} صفوف)${bleedEnabled && bleedAmount > 0 ? ` | مع Bleed: ${layoutResult.effectiveWidth.toFixed(2)}×${layoutResult.effectiveHeight.toFixed(2)}سم` : ''} | استخدام ${layoutResult.utilization}%` :
                   `❌ هدر عالي — جرب الوضع العرضي. ${layoutResult.count} قطعة (${layoutResult.columns} أعمدة × ${layoutResult.rows} صفوف)${bleedEnabled && bleedAmount > 0 ? ` | مع Bleed: ${layoutResult.effectiveWidth.toFixed(2)}×${layoutResult.effectiveHeight.toFixed(2)}سم` : ''} | استخدام ${layoutResult.utilization}%`}
                </div>
              </div>

              {/* Quantity Calculator */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                      <div className="text-xs font-bold text-primary">🔢</div>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">حاسبة الكميات</span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">عدد الأوراق</label>
                      <div className="flex">
                        <input
                          type="number"
                          value={quantity}
                          onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                          min="1"
                          className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                        />
                        <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                          ورقة
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted-foreground block mb-1">إجمالي القطع المنتجة</label>
                      <div className="px-3 py-2 bg-primary/10 border border-primary rounded-md text-center font-black text-primary font-display">
                        {layoutResult && layoutResult.count > 0 ? `${(layoutResult.count * quantity).toLocaleString()} قطعة` : '—'}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground block mb-1">كم ورقة لـ X قطعة؟</label>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex">
                        <input
                          type="number"
                          value={targetPieces || ''}
                          onChange={(e) => setTargetPieces(parseInt(e.target.value) || 0)}
                          placeholder="القطع المطلوبة"
                          min="1"
                          className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                        />
                        <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                          قطعة
                        </div>
                      </div>
                      <div className="px-3 py-2 bg-green-600/10 border border-green-600/30 rounded-md text-center font-black text-green-600 font-display">
                        {layoutResult && layoutResult.count > 0 && targetPieces > 0 ? `${Math.ceil(targetPieces / layoutResult.count).toLocaleString()} ورقة` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Cost Report */}
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                    <div className="text-xs font-bold text-primary">💰</div>
                  </div>
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">تقرير التكلفة</span>
                </div>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground block mb-1">تكلفة الورق (للورقة)</label>
                    <div className="flex">
                      <input
                        type="number"
                        value={paperCost}
                        onChange={(e) => setPaperCost(parseFloat(e.target.value) || 0)}
                        min="0"
                        step="1"
                        className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                      <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                        ج.م
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground block mb-1">تكلفة الطباعة (للورقة)</label>
                    <div className="flex">
                      <input
                        type="number"
                        value={printingCost}
                        onChange={(e) => setPrintingCost(parseFloat(e.target.value) || 0)}
                        min="0"
                        step="1"
                        className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                      <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                        ج.م
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-muted-foreground block mb-1">تكلفة التقطيع (للورقة)</label>
                    <div className="flex">
                      <input
                        type="number"
                        value={cuttingCost}
                        onChange={(e) => setCuttingCost(parseFloat(e.target.value) || 0)}
                        min="0"
                        step="1"
                        className="flex-1 px-3 py-2 bg-input border border-border rounded-l-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                      />
                      <div className="px-3 py-2 bg-input border border-border border-r-0 rounded-r-md text-[10px] font-bold text-muted-foreground">
                        ج.م
                      </div>
                    </div>
                  </div>
                </div>
                
                {(() => {
                  const cost = calculateCost();
                  if (!cost) return null;
                  
                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-input border border-border rounded-lg p-3 text-center">
                          <div className="text-2xl font-display font-black text-foreground">
                            {cost.costPerSheet}
                          </div>
                          <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">تكلفة الورقة الواحدة</div>
                        </div>
                        <div className="bg-input border border-border rounded-lg p-3 text-center">
                          <div className="text-2xl font-display font-black text-primary">
                            {cost.totalCost.toLocaleString()}
                          </div>
                          <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">إجمالي التكلفة</div>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-input border border-border rounded-lg p-3 text-center">
                          <div className="text-xl font-display font-black text-foreground">
                            {cost.paperCost.toLocaleString()}
                          </div>
                          <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">تكلفة الورق</div>
                        </div>
                        <div className="bg-input border border-border rounded-lg p-3 text-center">
                          <div className="text-xl font-display font-black text-foreground">
                            {cost.printingCost.toLocaleString()}
                          </div>
                          <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">تكلفة الطباعة</div>
                        </div>
                        <div className="bg-input border border-border rounded-lg p-3 text-center">
                          <div className="text-xl font-display font-black text-foreground">
                            {cost.cuttingCost.toLocaleString()}
                          </div>
                          <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">تكلفة التقطيع</div>
                        </div>
                      </div>
                      
                      <div className="bg-primary/10 border border-primary rounded-lg p-3 text-center">
                        <div className="text-2xl font-display font-black text-primary">
                          {cost.costPerPiece.toFixed(2)}
                        </div>
                        <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mt-1">تكلفة القطعة الواحدة</div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'compare' && (
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-muted/30">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                    <div className="text-xs font-bold text-primary">↔️</div>
                  </div>
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">مقارنة الاتجاهين</span>
                </div>
              </div>
              <div className="p-4">
                {compareResult ? (
                  <>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className={`bg-input border rounded-lg p-4 text-center transition-colors ${
                        compareResult.normal.count >= compareResult.rotated.count ? 'border-green-600/40 bg-green-600/10' : 'border-border'
                      }`}>
                        <div className="text-sm font-bold text-muted-foreground mb-2">📐 الوضع الطولي — الحالي</div>
                        <div className={`text-4xl font-display font-black ${
                          compareResult.normal.count >= compareResult.rotated.count ? 'text-green-600' : 'text-foreground'
                        }`}>
                          {compareResult.normal.count}
                        </div>
                        <div className="text-sm text-muted-foreground font-medium mt-1">
                          {compareResult.normal.count > 0 ? `${compareResult.normal.columns}×${compareResult.normal.rows} — استخدام ${compareResult.normal.utilization}%` : 'لا يناسب'}
                        </div>
                      </div>
                      <div className={`bg-input border rounded-lg p-4 text-center transition-colors ${
                        compareResult.rotated.count > compareResult.normal.count ? 'border-green-600/40 bg-green-600/10' : 'border-border'
                      }`}>
                        <div className="text-sm font-bold text-muted-foreground mb-2">🔄 الوضع العرضي — مدور 90°</div>
                        <div className={`text-4xl font-display font-black ${
                          compareResult.rotated.count > compareResult.normal.count ? 'text-green-600' : 'text-foreground'
                        }`}>
                          {compareResult.rotated.count}
                        </div>
                        <div className="text-sm text-muted-foreground font-medium mt-1">
                          {compareResult.rotated.count > 0 ? `${compareResult.rotated.columns}×${compareResult.rotated.rows} — استخدام ${compareResult.rotated.utilization}%` : 'لا يناسب'}
                        </div>
                      </div>
                    </div>
                    
                    <div className={`p-3 rounded-lg border ${
                      !compareResult.normal.count && !compareResult.rotated.count ? 'bg-red-600/10 border-red-600/30 text-red-600' :
                      compareResult.normal.count === compareResult.rotated.count ? 'bg-green-600/10 border-green-600/30 text-green-600' :
                      'bg-green-600/10 border-green-600/30 text-green-600'
                    }`}>
                      <div className="text-sm font-bold">
                        {!compareResult.normal.count && !compareResult.rotated.count ? '⚠️ التصميم لا يناسب أي من الاتجاهين.' :
                         compareResult.normal.count === compareResult.rotated.count ? `✅ كلا الاتجاهين متساويان — ${compareResult.normal.count} قطعة.` :
                         compareResult.normal.count > compareResult.rotated.count ? `✅ الوضع الطولي أفضل بـ ${compareResult.normal.count - compareResult.rotated.count} قطعة (${Math.round((compareResult.normal.count - compareResult.rotated.count) / Math.max(1, compareResult.rotated.count) * 100)}% أكثر).` :
                         `✅ الوضع العرضي أفضل بـ ${compareResult.rotated.count - compareResult.normal.count} قطعة (${Math.round((compareResult.rotated.count - compareResult.normal.count) / Math.max(1, compareResult.normal.count) * 100)}% أكثر).`}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    <div className="text-2xl mb-2">📐</div>
                    <div className="text-sm font-medium">اذهب إلى الحاسبة وأدخل الأبعاد أولاً.</div>
                  </div>
                )}
              </div>
            </div>
            
            {compareResult && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-border bg-muted/30">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                        <div className="text-xs font-bold text-primary">📐</div>
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">معاينة الوضع الطولي</span>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="bg-input border border-border rounded-lg flex items-center justify-center min-h-[210px] p-2">
                      {renderPreview(compareResult.normal, 300, 210)}
                    </div>
                  </div>
                </div>
                
                <div className="bg-card border border-border rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-border bg-muted/30">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-primary/20 rounded-md flex items-center justify-center">
                        <div className="text-xs font-bold text-primary">🔄</div>
                      </div>
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">معاينة الوضع العرضي</span>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="bg-input border border-border rounded-lg flex items-center justify-center min-h-[210px] p-2">
                      {renderPreview(compareResult.rotated, 300, 210)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'templates' && (
          <div className="space-y-4">
            <div className="text-lg font-display font-black">💾 القوالب المحفوظة</div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Common Templates */}
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">🃏 بطاقة عمل</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 9×5.5 سم</div>
                  <div>القطع: 140 قطعة</div>
                  <div>الاستخدام: 85%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">📄 فلاير دعائي</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 15×21 سم</div>
                  <div>القطع: 20 قطعة</div>
                  <div>الاستخدام: 90%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">🏷️ ستكر</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 10×15 سم</div>
                  <div>القطع: 45 قطعة</div>
                  <div>الاستخدام: 96%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">📚 كتيب صغير</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 10×21 سم</div>
                  <div>القطع: 30 قطعة</div>
                  <div>الاستخدام: 90%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">🎫 تذكرة</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 5×10 سم</div>
                  <div>القطع: 140 قطعة</div>
                  <div>الاستخدام: 100%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold">📦 بطاقة مناسبة</div>
                  <button className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">استخدام</button>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>الشيت: 70×100 سم</div>
                  <div>التصميم: 14.8×10.5 سم</div>
                  <div>القطع: 48 قطعة</div>
                  <div>الاستخدام: 92%</div>
                </div>
              </div>
            </div>
            
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="text-sm font-bold mb-3">➕ حفظ القالب الحالي</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="اسم القالب"
                  className="px-3 py-2 bg-input border border-border rounded-md text-sm"
                />
                <button className="px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium">
                  حفظ القالب
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="space-y-4">
            <div className="text-lg font-display font-black">📤 تصدير التقرير</div>
            
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="text-center mb-6">
                <div className="text-4xl mb-3">📄</div>
                <div className="text-lg font-bold mb-2">تصدير تقرير PDF</div>
                <div className="text-sm text-muted-foreground mb-4">تصدير النتائج والتكاليف كملف PDF احترافي</div>
                
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <input type="checkbox" id="include-preview" className="rounded" defaultChecked />
                    <label htmlFor="include-preview" className="text-sm">تضمين المعاينة</label>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <input type="checkbox" id="include-cost" className="rounded" defaultChecked />
                    <label htmlFor="include-cost" className="text-sm">تضمين تقرير التكلفة</label>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <input type="checkbox" id="include-specs" className="rounded" defaultChecked />
                    <label htmlFor="include-specs" className="text-sm">تضمين المواصفات الفنية</label>
                  </div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button className="px-4 py-3 bg-primary text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2">
                  📥 تحميل PDF
                </button>
                <button className="px-4 py-3 bg-input border border-border rounded-lg font-medium flex items-center justify-center gap-2">
                  🖨️ طباعة مباشرة
                </button>
              </div>
            </div>
            
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="text-center mb-4">
                <div className="text-3xl mb-2">📊</div>
                <div className="text-lg font-bold mb-2">تصدير Excel</div>
                <div className="text-sm text-muted-foreground">تصدير البيانات لتحليلها في Excel</div>
              </div>
              
              <button className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium flex items-center justify-center gap-2">
                📊 تصدير Excel
              </button>
            </div>
          </div>
        )}

        {activeTab === 'themes' && (
          <div className="space-y-4">
            <div className="text-lg font-display font-black">🎨 الثيمات والألوان</div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-card border-2 border-primary rounded-xl p-4 cursor-pointer">
                <div className="text-center mb-3">
                  <div className="text-2xl mb-2">🌞</div>
                  <div className="font-bold">Light Mode</div>
                  <div className="text-xs text-muted-foreground">الوضع الافتراضي المشرق</div>
                </div>
                <div className="w-full h-20 bg-gradient-to-br from-white to-gray-100 rounded-lg border border-gray-200"></div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4 cursor-pointer hover:border-primary transition-colors">
                <div className="text-center mb-3">
                  <div className="text-2xl mb-2">🌙</div>
                  <div className="font-bold">Dark Mode</div>
                  <div className="text-xs text-muted-foreground">وضع ليلي مريح للعين</div>
                </div>
                <div className="w-full h-20 bg-gradient-to-br from-gray-900 to-black rounded-lg border border-gray-700"></div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4 cursor-pointer hover:border-primary transition-colors">
                <div className="text-center mb-3">
                  <div className="text-2xl mb-2">🔵</div>
                  <div className="font-bold">Blue Theme</div>
                  <div className="text-xs text-muted-foreground">ثيم أزرق احترافي</div>
                </div>
                <div className="w-full h-20 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg border border-blue-200"></div>
              </div>
            </div>
            
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="text-sm font-bold mb-3">🎨 تخصيص الألوان</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">اللون الأساسي</label>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-primary rounded border border-border"></div>
                    <input type="color" className="w-8 h-8 rounded cursor-pointer" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">الخلفية</label>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-background rounded border border-border"></div>
                    <input type="color" className="w-8 h-8 rounded cursor-pointer" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">النصوص</label>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-foreground rounded border border-border"></div>
                    <input type="color" className="w-8 h-8 rounded cursor-pointer" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground block mb-1">الحواف</label>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-border rounded border border-border"></div>
                    <input type="color" className="w-8 h-8 rounded cursor-pointer" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'simulation' && (
          <div className="space-y-4">
            <div className="text-lg font-display font-black">🔄 محاكاة متعددة</div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="text-center mb-3">
                  <div className="text-sm font-bold">📐 المقاس 1</div>
                  <div className="text-xs text-muted-foreground">9×5.5 سم (بطاقة)</div>
                </div>
                <div className="bg-input border border-border rounded-lg p-3 text-center">
                  <div className="text-2xl font-display font-black text-green-600">140</div>
                  <div className="text-xs text-muted-foreground">قطعة للورقة</div>
                  <div className="text-xs text-green-600 font-bold mt-1">استخدام 85%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="text-center mb-3">
                  <div className="text-sm font-bold">📐 المقاس 2</div>
                  <div className="text-xs text-muted-foreground">15×21 سم (فلاير)</div>
                </div>
                <div className="bg-input border border-border rounded-lg p-3 text-center">
                  <div className="text-2xl font-display font-black text-yellow-600">20</div>
                  <div className="text-xs text-muted-foreground">قطعة للورقة</div>
                  <div className="text-xs text-yellow-600 font-bold mt-1">استخدام 90%</div>
                </div>
              </div>
              
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="text-center mb-3">
                  <div className="text-sm font-bold">📐 المقاس 3</div>
                  <div className="text-xs text-muted-foreground">10×15 سم (ستكر)</div>
                </div>
                <div className="bg-input border border-border rounded-lg p-3 text-center">
                  <div className="text-2xl font-display font-black text-blue-600">45</div>
                  <div className="text-xs text-muted-foreground">قطعة للورقة</div>
                  <div className="text-xs text-blue-600 font-bold mt-1">استخدام 96%</div>
                </div>
              </div>
            </div>
            
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="text-sm font-bold mb-3">📊 مقارنة التكاليف</div>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 bg-input rounded">
                  <span className="text-sm">بطاقة العمل (140 قطعة)</span>
                  <span className="text-sm font-bold">3.57 ج.م للقطعة</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-input rounded">
                  <span className="text-sm">الفلاير (20 قطعة)</span>
                  <span className="text-sm font-bold">25.00 ج.م للقطعة</span>
                </div>
                <div className="flex items-center justify-between p-2 bg-input rounded">
                  <span className="text-sm">الستكر (45 قطعة)</span>
                  <span className="text-sm font-bold">11.11 ج.م للقطعة</span>
                </div>
              </div>
            </div>
            
            <div className="bg-green-600/10 border border-green-600/30 rounded-lg p-4">
              <div className="text-sm font-bold text-green-600">
                ✅ الأفضل اقتصادياً: بطاقة العمل (140 قطعة) - أقل تكلفة للقطعة
              </div>
            </div>
          </div>
        )}

        {activeTab === 'qrcode' && (
          <div className="space-y-4">
            <div className="text-lg font-display font-black">📱 QR Code للمشاركة</div>
            
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="text-center mb-6">
                <div className="w-48 h-48 bg-gray-100 border-2 border-dashed border-gray-300 rounded-lg mx-auto mb-4 flex items-center justify-center">
                  <div className="text-center text-gray-500">
                    <div className="text-4xl mb-2">📱</div>
                    <div className="text-sm">QR Code</div>
                  </div>
                </div>
                
                <div className="text-sm font-bold mb-2">معلومات الطلب</div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>العميل: {clientName || 'غير محدد'}</div>
                  <div>الطلب: {jobName || 'غير محدد'}</div>
                  <div>الشيت: {sheetWidth}×{sheetHeight} سم</div>
                  <div>التصميم: {designWidth}×{designHeight} سم</div>
                  <div>القطع: {layoutResult ? layoutResult.count : 0} للورقة</div>
                  <div>الكمية: {quantity} ورقة</div>
                  <div>الإجمالي: {layoutResult ? (layoutResult.count * quantity).toLocaleString() : 0} قطعة</div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button className="px-4 py-3 bg-primary text-primary-foreground rounded-lg font-medium flex items-center justify-center gap-2">
                  📱 إنشاء QR Code
                </button>
                <button className="px-4 py-3 bg-input border border-border rounded-lg font-medium flex items-center justify-center gap-2">
                  📤 مشاركة الرابط
                </button>
              </div>
              
              <div className="mt-4 p-3 bg-muted/30 rounded-lg">
                <div className="text-xs text-muted-foreground">
                  💡 يمكن للعميل مسح QR Code لعرض تفاصيل الطلب وموافقتك الفورية
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-lg font-display font-black">📋 سجل الطلبات</div>
              <button className="px-3 py-1.5 text-xs font-bold bg-red-600/10 border border-red-600/30 text-red-600 rounded-md hover:bg-red-600/20 transition-colors">
                <Trash2 size={12} className="ml-1" />
                مسح الكل
              </button>
            </div>
            
            <div className="bg-card border border-border rounded-xl p-8 text-center">
              <div className="text-muted-foreground">
                <div className="text-4xl mb-4">📋</div>
                <div className="text-lg font-medium mb-2">لا توجد طلبات محفوظة بعد.</div>
                <div className="text-sm">احسب طلب ثم اضغط "حفظ الطلب"</div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CalculatorPage;
