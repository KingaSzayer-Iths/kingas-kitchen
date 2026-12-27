// Avgränsad lokal färgprofilskontroll. Ingen Auth, Storage eller uppladdning.
(async () => {
  const marker = globalThis.__kingasRecipeImageVerification;
  let step = 'Testmarkör';
  const check = (condition) => { if (!condition) throw new Error(); };
  const sha256 = async bytes => Array.from(new Uint8Array(
    await crypto.subtle.digest('SHA-256', bytes),
  ), byte => byte.toString(16).padStart(2, '0')).join('');

  try {
    check(location.origin === 'http://localhost:5173' && marker?.stage === 'Förkontroll' && marker.uploadAttempts === 0);
    step = 'sRGB-canvas';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
    check(context?.getContextAttributes().colorSpace === 'srgb');
    context.fillStyle = '#519571';
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#ffffff';
    context.fillRect(16, 16, 32, 32);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    check(blob?.type === 'image/webp' && blob.size >= 20 && blob.size <= 1000000);

    step = 'RIFF och ICCP';
    const input = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(input.buffer);
    const four = offset => String.fromCharCode(...input.subarray(offset, offset + 4));
    check(four(0) === 'RIFF' && four(8) === 'WEBP' && view.getUint32(4, true) === input.length - 8);
    const chunks = [];
    for (let offset = 12; offset < input.length;) {
      check(offset + 8 <= input.length);
      const type = four(offset);
      const length = view.getUint32(offset + 4, true);
      const end = offset + 8 + length + length % 2;
      check(['VP8X', 'ICCP', 'ALPH', 'VP8 ', 'VP8L'].includes(type) && end <= input.length);
      if (length % 2) check(input[end - 1] === 0);
      chunks.push({ type, offset, length, end });
      offset = end;
    }
    const profiles = chunks.filter(chunk => chunk.type === 'ICCP');
    const extended = chunks.filter(chunk => chunk.type === 'VP8X');
    check(profiles.length <= 1 && extended.length <= 1);
    if (extended.length) check(extended[0].offset === 12 && extended[0].length === 10);
    const profileFlag = extended.length === 1 && Boolean(input[extended[0].offset + 8] & 0x20);
    check(profileFlag === (profiles.length === 1));
    if (profiles.length) check(profiles[0] === chunks[1] && profiles[0].length > 0);

    // Ta enbart bort den nygenererade profilchunken och dess motsvarande flagga.
    const profile = profiles[0];
    const output = new Uint8Array(input.length - (profile ? profile.end - profile.offset : 0));
    if (profile) {
      output.set(input.subarray(0, profile.offset));
      output.set(input.subarray(profile.end), profile.offset);
      output[extended[0].offset + 8] &= ~0x20;
      new DataView(output.buffer).setUint32(4, output.length - 8, true);
    } else output.set(input);

    step = 'Befintlig serverparser';
    const { inspectWebp } = await import('/supabase/functions/upload-recipe-image/webp.ts');
    const dimensions = inspectWebp(output);
    check(dimensions.width === 64 && dimensions.height === 64);

    step = 'Avkodade sRGB-pixlar';
    const readPixels = async imageBlob => {
      const image = await createImageBitmap(imageBlob);
      try {
        check(image.width === 64 && image.height === 64);
        const target = document.createElement('canvas');
        target.width = image.width;
        target.height = image.height;
        const targetContext = target.getContext('2d', { colorSpace: 'srgb' });
        check(targetContext?.getContextAttributes().colorSpace === 'srgb');
        targetContext.drawImage(image, 0, 0);
        return targetContext.getImageData(0, 0, 64, 64).data;
      } finally { image.close(); }
    };
    const before = await readPixels(blob);
    const after = await readPixels(new Blob([output], { type: 'image/webp' }));
    check(before.length === after.length && before.every((value, index) => value === after[index]));

    step = 'Slutkontroll';
    check(globalThis.__kingasRecipeImageVerification === marker && marker.uploadAttempts === 0 && marker.stage === 'Förkontroll');
    console.log('Lokal ICCP-verifiering', {
      colorSpace: 'srgb', inputBytes: input.length, outputBytes: output.length,
      inputChunks: chunks.map(chunk => chunk.type),
      removedProfiles: profiles.length, serverParser: true, pixelsIdentical: true,
      outputSha256: await sha256(output), uploadAttempts: 0,
    });
    console.log('KINGAS_LOCAL_SRGB_WEBP_OK');
  } catch {
    console.log('KINGAS_LOCAL_SRGB_WEBP_STOPPED', { step, uploadAttempts: marker?.uploadAttempts === 0 ? 0 : 'okänt/avvikande' });
  }
})();
