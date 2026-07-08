import type { GeneratedFile } from '@/generator/types';

const IMAGE_DATA_URL = /^data:image\/[a-z+.-]+;base64,/;

/** Projects built from the site kit are complete as generated and must not be patched afterwards. */
export function isSiteProject(files: Array<Pick<GeneratedFile, 'path'>>) {
  return files.some((file) => file.path === 'src/content/site.ts');
}

export function isImageFile(file: Pick<GeneratedFile, 'content'>) {
  return IMAGE_DATA_URL.test(file.content);
}

/** Images travel as data URLs inside JSON and are turned back into bytes when written to disk. */
export function getFileContents(content: string): string | Uint8Array {
  if (!IMAGE_DATA_URL.test(content)) {
    return content;
  }
  const binary = atob(content.slice(content.indexOf(',') + 1));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export async function downloadProject(files: Array<Pick<GeneratedFile, 'path' | 'content'>>, projectName: string) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const file of files) {
    zip.file(`${projectName}/${file.path}`, getFileContents(file.content));
  }

  const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${projectName}.zip`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
