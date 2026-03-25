export interface NestImage {
  id: string;
  name: string;
  img: HTMLImageElement;
  w: number;
  h: number;
  quantity: number;
  lockRotation?: boolean;
}

export interface NestBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
  rotationDeg: number; // final rotation applied to this box (0/90/180/270)
  img: HTMLImageElement;
}

export interface NestResult {
  boxes: NestBox[];
  sheetW: number;
  sheetH: number;
  usedSheets: number;
  utilization: number;
}

export function calcMaxFit(
  imgW: number,
  imgH: number,
  sheetW: number,
  sheetH: number,
  spacingPx: number,
  allowRotation: boolean,
): number {
  const cellW = imgW + spacingPx;
  const cellH = imgH + spacingPx;
  const cols1 = Math.floor((sheetW + spacingPx) / cellW);
  const rows1 = Math.floor((sheetH + spacingPx) / cellH);
  let fit = cols1 * rows1;
  if (allowRotation) {
    const cellWr = imgH + spacingPx;
    const cellHr = imgW + spacingPx;
    const cols2 = Math.floor((sheetW + spacingPx) / cellWr);
    const rows2 = Math.floor((sheetH + spacingPx) / cellHr);
    fit = Math.max(fit, cols2 * rows2);
  }
  return Math.max(fit, 1);
}

export function autoFillQuantities(
  images: NestImage[],
  sheetW: number,
  sheetH: number,
  spacingPx: number,
  allowRotation: boolean,
  imageRotations?: Map<string, number>,
  imageLocks?: Map<string, boolean>,
): Map<string, number> {
  const result = new Map<string, number>();
  
  if (images.length === 0) return result;
  
  // Calculate optimal distribution for multiple images
  const totalImages = images.length;
  const sheetArea = sheetW * sheetH;
  const spacingArea = spacingPx * spacingPx;
  
  // Calculate average area per image including spacing
  const avgImageArea = images.reduce((sum, img) => {
    const rot = imageRotations?.get(img.id) || 0;
    const w = (rot % 180 === 0) ? img.w : img.h;
    const h = (rot % 180 === 0) ? img.h : img.w;
    return sum + (w * h);
  }, 0) / totalImages;
  
  // Estimate maximum copies per image type
  const maxCopiesPerType = Math.floor((sheetArea * 0.85) / (avgImageArea * totalImages)); // 85% utilization target
  
  for (const img of images) {
    const rot = imageRotations?.get(img.id) || 0;
    const locked = imageLocks?.get(img.id) || false;
    const w = (rot % 180 === 0) ? img.w : img.h;
    const h = (rot % 180 === 0) ? img.h : img.w;
    const allowForImage = allowRotation && !locked;
    
    // Calculate individual max fit
    const individualMaxFit = calcMaxFit(w, h, sheetW, sheetH, spacingPx, allowForImage);
    
    // Use minimum of individual fit and distributed copies for better balance
    const balancedCopies = Math.min(individualMaxFit, Math.max(1, maxCopiesPerType));
    
    // For waste space optimization, try to fill remaining space
    result.set(img.id, balancedCopies);
  }
  
  return result;
}

export function optimizeWasteSpace(
  images: NestImage[],
  sheetW: number,
  sheetH: number,
  spacingPx: number,
  allowRotation: boolean,
  imageRotations?: Map<string, number>,
  imageLocks?: Map<string, boolean>,
): Map<string, number> {
  const result = new Map<string, number>();
  
  if (images.length === 0) return result;
  
  // First, get base quantities
  const baseQuantities = autoFillQuantities(images, sheetW, sheetH, spacingPx, allowRotation, imageRotations, imageLocks);
  
  // Test with base quantities
  const testImages = images.map(img => ({
    ...img,
    quantity: baseQuantities.get(img.id) || 1
  }));
  
  const nestResult = nestImages(testImages, sheetW, sheetH, spacingPx, allowRotation, imageRotations, imageLocks);
  
  // If utilization is low, try to add more copies
  if (nestResult.utilization < 75) {
    const remainingArea = (sheetW * sheetH) * (1 - nestResult.utilization / 100);
    const avgImageArea = images.reduce((sum, img) => sum + (img.w * img.h), 0) / images.length;
    const additionalCopies = Math.floor(remainingArea / (avgImageArea * 1.2)); // 20% buffer for spacing
    
    // Distribute additional copies
    const copiesPerImage = Math.max(1, Math.floor(additionalCopies / images.length));
    
    for (const img of images) {
      const baseQty = baseQuantities.get(img.id) || 1;
      result.set(img.id, baseQty + copiesPerImage);
    }
  } else {
    // Use base quantities if utilization is good
    for (const [id, qty] of baseQuantities) {
      result.set(id, qty);
    }
  }
  
  return result;
}

export function nestImages(
  images: NestImage[],
  sheetWidthPx: number,
  sheetHeightPx: number,
  spacingPx: number,
  allowRotation: boolean,
  imageRotations?: Map<string, number>,
  imageLocks?: Map<string, boolean>,
): NestResult {
  if (images.length === 0) {
    return { boxes: [], sheetW: sheetWidthPx, sheetH: sheetHeightPx, usedSheets: 0, utilization: 0 };
  }

  interface ItemDef {
    id: string;
    w: number;
    h: number;
    img: HTMLImageElement;
    originalW: number;
    originalH: number;
  }

  const items: ItemDef[] = [];
  for (const image of images) {
    const qty = image.quantity || 1;
    for (let q = 0; q < qty; q++) {
      items.push({ 
        id: `${image.id}_${q}`, 
        w: image.w, 
        h: image.h, 
        img: image.img,
        originalW: image.w,
        originalH: image.h
      });
    }
  }

  items.sort((a, b) => {
    // Sort by area first, then by height for better packing
    const areaA = a.w * a.h;
    const areaB = b.w * b.h;
    if (areaB !== areaA) return areaB - areaA;
    return b.h - a.h;
  });

  // packing function using shelf algorithm; strategy: preferRotateFirst influences whether
  // attempt rotated placement before normal placement when possible.
  function pack(preferRotateFirst: boolean) {
    const boxes: NestBox[] = [];
    let cursorX = 0;
    let cursorY = 0;
    let shelfHeight = 0;

    for (const item of items) {
      const originatingId = item.id.split('_')[0];
      const originatingLocked = imageLocks?.get(originatingId) || false;
      const baseRotation = imageRotations?.get(originatingId) || 0;

      let iwBase = item.w;
      let ihBase = item.h;
      
      // Apply base rotation to dimensions
      if (baseRotation % 180 === 90) {
        iwBase = item.h;
        ihBase = item.w;
      }

      let placed = false;

      const tryPlace = (iw: number, ih: number, rotatedFlag: boolean) => {
        if ((cursorX + iw <= sheetWidthPx) && (cursorY + ih <= sheetHeightPx)) {
          const baseRotation = imageRotations?.get(originatingId) || 0;
          const finalRotation = (imageLocks?.get(originatingId) ? baseRotation : (baseRotation + (rotatedFlag ? 90 : 0)) % 360);
          
          // Use the actual placement dimensions (iw, ih) for rendering
          // These dimensions already account for rotation
          boxes.push({ 
            id: item.id, 
            x: cursorX, 
            y: cursorY, 
            w: iw, 
            h: ih, 
            rotated: rotatedFlag, 
            rotationDeg: finalRotation, 
            img: item.img 
          });
          shelfHeight = Math.max(shelfHeight, ih);
          cursorX += iw + spacingPx;
          placed = true;
          return true;
        }
        return false;
      };

      const normal = { iw: iwBase, ih: ihBase };
      const rotated = { iw: ihBase, ih: iwBase }; // Swap dimensions for rotation
      const attempts = preferRotateFirst ? [rotated, normal] : [normal, rotated];

      for (const a of attempts) {
        if (a === rotated && !allowRotation) continue;
        if (a === rotated && originatingLocked) continue;
        if (tryPlace(a.iw, a.ih, a === rotated)) break;
      }

      if (!placed) {
        // Try to find a better position by checking remaining space in current shelf
        let foundSpace = false;
        
        // Check if we can fit in remaining space of current shelf
        if (cursorX > 0 && cursorY + ihBase <= sheetHeightPx) {
          const remainingWidth = sheetWidthPx - cursorX;
          if (remainingWidth >= iwBase) {
            // Try to place in remaining space
            for (const a of attempts) {
              if (a === rotated && !allowRotation) continue;
              if (a === rotated && originatingLocked) continue;
              if (a.iw <= remainingWidth && tryPlace(a.iw, a.ih, a === rotated)) {
                foundSpace = true;
                break;
              }
            }
          }
        }
        
        if (!foundSpace) {
          // Move to next shelf
          if ((normal.iw <= sheetWidthPx) || (allowRotation && (rotated.iw <= sheetWidthPx))) {
            cursorY += shelfHeight + spacingPx;
            cursorX = 0;
            shelfHeight = 0;
            for (const a of attempts) {
              if (a === rotated && !allowRotation) continue;
              if (a === rotated && originatingLocked) continue;
              if (tryPlace(a.iw, a.ih, a === rotated)) break;
            }
          }
        }
      }

      if (!placed) continue;

      if (cursorX >= sheetWidthPx) {
        cursorY += shelfHeight + spacingPx;
        cursorX = 0;
        shelfHeight = 0;
      }
    }

    const totalImageArea = boxes.reduce((sum, b) => sum + b.w * b.h, 0);
    const sheetArea = sheetWidthPx * sheetHeightPx;
    const utilization = sheetArea > 0 ? Math.round((totalImageArea / sheetArea) * 100) : 0;

    return { boxes, utilization };
  }

  const resultNormal = pack(false);
  const resultRotFirst = pack(true);

  const chosen = (resultRotFirst.boxes.length > resultNormal.boxes.length || (resultRotFirst.boxes.length === resultNormal.boxes.length && resultRotFirst.utilization > resultNormal.utilization)) ? resultRotFirst : resultNormal;

  const boxesFinal = chosen.boxes;
  const utilization = Math.min(chosen.utilization, 100);

  return {
    boxes: boxesFinal,
    sheetW: sheetWidthPx,
    sheetH: sheetHeightPx,
    usedSheets: 1,
    utilization,
  };
}

export function renderToCanvas(result: NestResult, _dpi: number = 300): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = result.sheetW;
  canvas.height = result.sheetH;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const box of result.boxes) {
    ctx.save();
    const rot = box.rotationDeg || 0;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(box.img, -box.w / 2, -box.h / 2, box.w, box.h);
    ctx.restore();
  }
  return canvas;
}

export function cmToPx(cm: number, dpi: number = 300): number {
  return Math.round((cm / 2.54) * dpi);
}

export function pxToCm(px: number, dpi: number = 300): number {
  return Number(((px * 2.54) / dpi).toFixed(2));
}
