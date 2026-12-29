// 认出照片里的东西在哪：单独一条线上算，界面不会顿。收 [运行库地址, 运行库, 模型]，之后每次收一张 320×320 的像素，回一张 0～1 的图
let S, ort;
onmessage = async ({ data: [id, a, wasm, model] }) => {
  try {
    if (model) {
      ort = await import(a); Object.assign(ort.env.wasm, { numThreads: 1, wasmPaths: { 'ort-wasm-simd.wasm': URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) } });
      S = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] }); postMessage([id]); return;
    }
    const n = a.length / 4, f = new Float32Array(3 * n), M = [.485, .456, .406], D = [.229, .224, .225];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) f[k * n + i] = (a[i * 4 + k] / 255 - M[k]) / D[k];
    const m = (await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, 320, 320]) }))[S.outputNames[0]].data;
    let lo = 1, hi = 0; for (const v of m) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    postMessage([id, m.map(v => (v - lo) / (hi - lo || 1))]);
  } catch (e) { postMessage([id, null, String(e?.message || e || '算不了')]); }
};
