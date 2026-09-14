import type { GeneratedFile } from '@/generator/types';
import type { Blueprint } from '@/validators/blueprint.validator';

/** Renders the code of a designed site in the browser, so it never has to be downloaded or stored. */
export async function renderSiteFiles(
  blueprint: Blueprint,
  images: Array<{ path: string; content: string }> = []
): Promise<GeneratedFile[]> {
  const { renderSiteProject } = await import('@/generator/site/render');
  return [
    ...renderSiteProject(blueprint),
    ...images.map((image): GeneratedFile => ({ ...image, source: 'template', description: 'Client image' })),
  ].sort((left, right) => left.path.localeCompare(right.path));
}
