// Only the installer runs in the studio. The downloaded prints and gallery
// use the finished mask and never load a model or require a connection.
function frame37Inference() {
  self.onmessage = async ({ data }) => {
    try {
      const { module, wasm, weights, pixels } = data;
      // File pages have an opaque origin in WebKit. Import the small ES module
      // inline and pass the binary directly, with no secondary URL requests.
      const inline = source => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(source);
      const moduleUrl = inline(new TextDecoder().decode(module));
      // Emscripten computes a relative WASM URL even with wasmBinary supplied.
      // An identity locateFile keeps that lookup local to the embedded bytes.
      const loader = 'import init from ' + JSON.stringify(moduleUrl) + ';' +
        'export default options => init({ ...options, locateFile: file => file });';
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = { mjs: inline(loader) };
      ort.env.wasm.wasmBinary = wasm;
      ort.env.logLevel = 'error';
      const session = await ort.InferenceSession.create(weights, { executionProviders: ['wasm'] });
      const n = 320 * 320;
      const rgb = new Float32Array(3 * n);
      const offsets = [0.485, 0.456, 0.406], scales = [0.229, 0.224, 0.225];
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) rgb[k * n + i] = (pixels[4*i+k] / 255 - offsets[k]) / scales[k];
      }
      const input = new ort.Tensor('float32', rgb, [1, 3, 320, 320]);
      const result = await session.run({ [session.inputNames[0]]: input }, [session.outputNames[0]]);
      const scores = result[session.outputNames[0]].data;
      const mask = Uint8ClampedArray.from(scores, value => value * 255);
      self.postMessage({ mask }, [mask.buffer]);
    } catch (error) {
      self.postMessage({ error: error.message });
    }
  };
}

async function segmentFrame37(pixels, signal) {
  let workerUrl;
  async function asset(file) {
    const inline = document.getElementById('asset-' + file);
    if (inline) {
      const bytes = atob(inline.textContent.trim());
      const buffer = new Uint8Array(bytes.length);
      for (let i = 0; i < buffer.length; i++) buffer[i] = bytes.charCodeAt(i);
      return buffer;
    }
    const response = await fetch('/frame-37/vendor/' + file, { signal });
    if (!response.ok) throw new Error('Missing local model asset');
    return new Uint8Array(await response.arrayBuffer());
  }
  let worker, timer;
  try {
    const [library, module, wasm, weights] = await Promise.all([
      asset('ort.wasm.min.js'), asset('ort-wasm-simd-threaded.mjs'),
      asset('ort-wasm-simd-threaded.wasm'), asset('u2netp.onnx')
    ]);
    if (signal.aborted) throw new Error('Cancelled');
    const bootstrap = new Blob([library, '\n;(', frame37Inference.toString(), ')()'], { type: 'text/javascript' });
    workerUrl = URL.createObjectURL(bootstrap);
    worker = new Worker(workerUrl);
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Detection took too long')), 35000);
      signal.addEventListener('abort', () => reject(new Error('Cancelled')), { once: true });
      worker.onmessage = ({ data }) => data.mask ? resolve(data.mask) : reject(new Error(data.error));
      worker.onerror = event => {
        event.preventDefault();
        reject(new Error('Detection unavailable'));
      };
      worker.postMessage({ module, wasm, weights, pixels },
        [module.buffer, wasm.buffer, weights.buffer, pixels.buffer]);
    });
  } finally {
    clearTimeout(timer);
    worker?.terminate();
    if (workerUrl) URL.revokeObjectURL(workerUrl);
  }
}

// Browser scaling can lose detail in dark photos. Give the model the mean
// colour of each pixel block in the bounded source canvas.
function frame37Area(input, n) {
  const { width, height } = input;
  const src = input.getContext('2d').getImageData(0, 0, width, height).data;
  const result = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    const top = Math.floor(y * height / n), bottom = Math.floor((y + 1) * height / n);
    for (let x = 0; x < n; x++) {
      const left = Math.floor(x * width / n), right = Math.floor((x + 1) * width / n);
      let r = 0, g = 0, b = 0;
      for (let j = top; j < bottom; j++) {
        for (let i = (j * width + left) * 4, stop = (j * width + right) * 4; i < stop; i += 4) {
          r += src[i];
          g += src[i+1];
          b += src[i+2];
        }
      }
      const area = (bottom - top) * (right - left);
      const k = (y * n + x) * 4;
      result[k] = r / area;
      result[k + 1] = g / area;
      result[k + 2] = b / area;
      result[k + 3] = 255;
    }
  }
  return result;
}

// An alpha channel is already a cutout. Keep its holes and fine strokes.
// For scans, offer both ink polarities as an alternative to object detection.
async function findFrame37Subject(original, signal) {
  const size = 320;
  const small = document.createElement('canvas');
  small.width = small.height = size;
  const g = small.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(original, 0, 0, size, size);
  const rgba = g.getImageData(0, 0, size, size).data;
  const alpha = new Uint8Array(size * size);
  const light = new Uint8Array(alpha.length);
  let transparent = 0, border = 0, count = 0;
  for (let i = 0; i < light.length; i++) {
    alpha[i] = rgba[i*4+3];
    if (alpha[i] < 30) transparent++;
    light[i] = Math.round(rgba[i*4]*.2126 + rgba[i*4+1]*.7152 + rgba[i*4+2]*.0722);
    const x = i % size, y = Math.floor(i / size);
    if (x < 6 || y < 6 || x >= size-6 || y >= size-6) { border += light[i]; count++; }
  }
  const channels = { dark: light.map(v => 255 - v), light };
  let mode = border / count > 127 ? 'dark' : 'light';
  let fallback = false;
  if (transparent > size * size * .025) {
    channels.alpha = alpha;
    mode = 'alpha';
  } else {
    try {
      const input = original.getContext && original.width >= size && original.height >= size
        ? frame37Area(original, size) : rgba;
      const mask = await segmentFrame37(input, signal);
      let foreground = 0;
      for (const value of mask) if (value >= 128) foreground++;
      if (foreground > 50 && foreground < mask.length * .95) {
        channels.subject = mask;
        mode = 'subject';
      } else {
        fallback = true;
      }
    } catch (error) {
      if (signal.aborted) throw error;
      fallback = true;
    }
  }
  return { channels, mode, fallback };
}
