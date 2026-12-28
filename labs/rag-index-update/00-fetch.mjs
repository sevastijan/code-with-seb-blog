/** Downloads the Node.js API documentation at four releases into data/<version>/. */
import { mkdir, writeFile } from 'node:fs/promises';

export const VERSIONS = ['v24.0.0', 'v24.4.0', 'v24.8.0', 'v24.12.0'];
export const FILES = `assert async_context async_hooks buffer child_process cli cluster console crypto debugger deprecations
 diagnostics_channel dgram dns embedding environment_variables errors esm events fs globals http http2 https inspector intl
 module modules n-api net os packages path perf_hooks permission process querystring readline repl report
 single-executable-applications sqlite stream string_decoder test timers tls tracing tty typescript url util v8 vm wasi
 webcrypto webstreams worker_threads zlib`.split(/\s+/);

if (process.argv[1] === import.meta.filename) {
  for (const version of VERSIONS) {
    await mkdir(`data/${version}`, { recursive: true });
    const sizes = await Promise.all(FILES.map(async (file) => {
      const response = await fetch(`https://raw.githubusercontent.com/nodejs/node/${version}/doc/api/${file}.md`);
      if (!response.ok) return 0;
      const text = await response.text();
      await writeFile(`data/${version}/${file}.md`, text);
      return text.length;
    }));
    console.log(version, sizes.filter(Boolean).length, 'files,', Math.round(sizes.reduce((a, b) => a + b) / 1000), 'KB');
  }
}
