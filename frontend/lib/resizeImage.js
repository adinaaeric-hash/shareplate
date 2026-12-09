// Shrinks a picture in the browser before it is uploaded, so phone photos of 5 MB become ~100 KB.
// The picture is centre-cropped to the wanted shape and saved as JPEG.
export function resizeImage(file, width, height, quality = 0.85) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      reject(new Error('Please choose a JPEG, PNG or WebP picture.'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('That picture is too big. Please choose one under 15 MB.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.max(width / img.width, height / img.height);       // cover the target box
      const w = img.width * scale;
      const h = img.height * scale;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#F6E8DB';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as a picture.'));
    };
    img.src = url;
  });
}
