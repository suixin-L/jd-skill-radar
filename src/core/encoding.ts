export async function base64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer()), parts: string[] = []
  // A multiple of three keeps intermediate chunks free of base64 padding.
  for (let i=0; i<bytes.length; i+=24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
  return parts.join('')
}
