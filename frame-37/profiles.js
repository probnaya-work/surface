// Drawn marks use the same binary mask as an imported image.
function frame37Cutout(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Frame37.maskWidth;
  canvas.height = Frame37.maskHeight;
  const g = canvas.getContext('2d');
  paint(g);
  const rgba = g.getImageData(0,0,canvas.width,canvas.height).data;
  const mask = new Uint8Array(canvas.width*canvas.height);
  for (let i=0; i<mask.length; i++) mask[i] = rgba[i*4+3] >= 128 ? 255 : 0;
  return { mask: Frame37.pack(mask), cut: 128, demo:false };
}
