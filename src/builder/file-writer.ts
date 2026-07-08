import {
  buildDemoMediaModule,
  buildStaticDemoImageUrl,
  normalizeDemoLabel,
  replaceLegacyDemoImageUrls,
  resolveProjectImageContext,
  type ProjectImageContextInput,
  type ResolvedProjectImageContext,
} from '@/generator/demo-media';
import { GeneratedFile } from '@/generator/types';
import { getFileContents, isSiteProject } from './project-files';

export interface FileNode {
  file: {
    contents: string | Uint8Array;
  };
}

export interface DirectoryNode {
  directory: FileSystemTree;
}

export type FileSystemTree = Record<string, FileNode | DirectoryNode>;

export interface FlatFileMap {
  [path: string]: string;
}

export interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TreeNode[];
  extension?: string;
  size?: number;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  file: string;
  message: string;
}

const REQUIRED_FILES = [
  'package.json',
  'tsconfig.json',
  'next.config.js',
  'tailwind.config.ts',
  'src/app/layout.tsx',
  'src/app/page.tsx',
  'src/app/globals.css',
];

const SUPPORT_IMPORT_PATTERN =
  /@\/components\/ui\/|@\/components\/GeneratedImageFallback|@\/lib\/(?:utils|demo-media)/;

const REFRESHABLE_SUPPORT_FILE_PATHS = new Set([
  'src/lib/demo-media.ts',
  'src/app/api/demo-image/route.ts',
  'src/components/GeneratedImageFallback.tsx',
]);

const INTERNAL_IMPORT_PATTERN =
  /(?:import|export)\s+(?:[^'"]*?\sfrom\s+)?['"](@\/[^'"]+)['"]|import\(\s*['"](@\/[^'"]+)['"]\s*\)/g;

const CODE_FILE_PATTERN = /\.(?:[cm]?[jt]sx?|css|scss|sass|less|json|mjs|cjs|prisma|html)$/i;
const ROUTE_REFERENCE_FILE_PATTERN = /\.(?:[cm]?[jt]sx?|html)$/i;

const STATIC_ROUTE_REFERENCE_PATTERNS = [
  {
    kind: 'href',
    regex: /\bhref\s*=\s*(?:["'`](\/[^"'`]+)["'`]|{["'`](\/[^"'`]+)["'`]})/g,
  },
  {
    kind: 'action',
    regex: /\baction\s*=\s*(?:["'`](\/[^"'`]+)["'`]|{["'`](\/[^"'`]+)["'`]})/g,
  },
  {
    kind: 'fetch',
    regex: /\bfetch\(\s*(?:["'`](\/[^"'`]+)["'`]|{["'`](\/[^"'`]+)["'`]})/g,
  },
  {
    kind: 'navigation',
    regex:
      /\b(?:router\.(?:push|replace)|redirect)\(\s*(?:["'`](\/[^"'`]+)["'`]|{["'`](\/[^"'`]+)["'`]})/g,
  },
] as const;

const PLACEHOLDER_ROUTE_REFERENCE_PATTERNS = [
  {
    kind: 'href',
    regex: /\bhref\s*=\s*(?:["'`](#|javascript:void\(0\))["'`]|{["'`](#|javascript:void\(0\))["'`]})/gi,
  },
  {
    kind: 'action',
    regex:
      /\baction\s*=\s*(?:["'`](#|javascript:void\(0\))["'`]|{["'`](#|javascript:void\(0\))["'`]})/gi,
  },
] as const;

function buildGeneratedSupportFiles(
  projectContext: ResolvedProjectImageContext
): GeneratedFile[] {
  return [
  {
    path: 'src/lib/utils.ts',
    content: `import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
`,
    source: 'template',
    description: 'Shared className utility',
  },
  {
    path: 'src/components/ui/button.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'link';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

const variantClasses: Record<ButtonVariant, string> = {
  default: 'bg-slate-950 text-white hover:bg-slate-800',
  secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-200',
  outline: 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50',
  ghost: 'text-slate-700 hover:bg-slate-100',
  link: 'text-slate-950 underline-offset-4 hover:underline',
};

const sizeClasses: Record<ButtonSize, string> = {
  default: 'h-11 px-5 py-2',
  sm: 'h-9 rounded-md px-3',
  lg: 'h-12 rounded-xl px-6',
  icon: 'h-10 w-10',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { asChild = false, className, variant = 'default', size = 'default', type = 'button', children, ...props },
  ref
) {
  const classes = cn(
    'inline-flex items-center justify-center rounded-full text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
    className
  );

  if (asChild && React.isValidElement<{ className?: string }>(children)) {
    return React.cloneElement(children, {
      className: cn(children.props.className, classes),
    });
  }

  return (
    <button ref={ref} type={type} className={classes} {...props}>
      {children}
    </button>
  );
});

Button.displayName = 'Button';
`,
    source: 'template',
    description: 'Fallback button primitive',
  },
  {
    path: 'src/components/ui/card.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function Card({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('rounded-3xl border border-slate-200 bg-white/90 text-slate-950 shadow-sm', className)}
        {...props}
      />
    );
  }
);

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex flex-col gap-2 p-6', className)} {...props} />;
  }
);

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  function CardTitle({ className, ...props }, ref) {
    return <h3 ref={ref} className={cn('text-xl font-semibold tracking-tight', className)} {...props} />;
  }
);

export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(function CardDescription({ className, ...props }, ref) {
  return <p ref={ref} className={cn('text-sm leading-6 text-slate-500', className)} {...props} />;
});

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardContent({ className, ...props }, ref) {
    return <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />;
  }
);

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardFooter({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex items-center gap-3 p-6 pt-0', className)} {...props} />;
  }
);

Card.displayName = 'Card';
CardHeader.displayName = 'CardHeader';
CardTitle.displayName = 'CardTitle';
CardDescription.displayName = 'CardDescription';
CardContent.displayName = 'CardContent';
CardFooter.displayName = 'CardFooter';
`,
    source: 'template',
    description: 'Fallback card primitives',
  },
  {
    path: 'src/components/ui/badge.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {}

export function Badge({ className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-700',
        className
      )}
      {...props}
    />
  );
}
`,
    source: 'template',
    description: 'Fallback badge primitive',
  },
  {
    path: 'src/components/ui/input.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-slate-300 focus:ring-2 focus:ring-slate-200',
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';
`,
    source: 'template',
    description: 'Fallback input primitive',
  },
  {
    path: 'src/components/ui/textarea.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[120px] w-full rounded-3xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-slate-300 focus:ring-2 focus:ring-slate-200',
        className
      )}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';
`,
    source: 'template',
    description: 'Fallback textarea primitive',
  },
  {
    path: 'src/components/ui/label.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  function Label({ className, ...props }, ref) {
    return <label ref={ref} className={cn('text-sm font-medium text-slate-700', className)} {...props} />;
  }
);

Label.displayName = 'Label';
`,
    source: 'template',
    description: 'Fallback label primitive',
  },
  {
    path: 'src/components/ui/separator.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical';
}

export function Separator({
  className,
  orientation = 'horizontal',
  ...props
}: SeparatorProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'shrink-0 bg-slate-200',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className
      )}
      {...props}
    />
  );
}
`,
    source: 'template',
    description: 'Fallback separator primitive',
  },
  {
    path: 'src/components/ui/sparkles-core.tsx',
    content: `import * as React from 'react';
import { cn } from '@/lib/utils';

interface SparklesCoreProps extends React.HTMLAttributes<HTMLDivElement> {
  background?: string;
  minSize?: number;
  maxSize?: number;
  particleDensity?: number;
  particleColor?: string;
  particleOpacity?: number;
  speed?: number;
}

export function SparklesCore({
  className,
  background = 'transparent',
  minSize = 0.8,
  maxSize = 1.8,
  particleDensity = 60,
  particleColor = 'rgba(255,255,255,0.9)',
  particleOpacity = 0.85,
  speed = 1,
  style,
  ...props
}: SparklesCoreProps) {
  const particleCount = Math.max(16, Math.min(90, Math.round(particleDensity)));
  const sizeRange = Math.max(maxSize - minSize, 0.1);

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      style={{ background, ...style }}
      {...props}
    >
      {Array.from({ length: particleCount }, (_, index) => {
        const size = minSize + (sizeRange * ((index % 7) / 6));
        const left = (index * 17) % 100;
        const top = (index * 29) % 100;
        const duration = Math.max(2.8, 5.2 / Math.max(speed, 0.25)) + (index % 5) * 0.35;

        return (
          <span
            key={index}
            className="absolute rounded-full animate-pulse"
            style={{
              left: left + '%',
              top: top + '%',
              width: size + 'px',
              height: size + 'px',
              backgroundColor: particleColor,
              opacity: particleOpacity,
              animationDelay: index * 0.08 + 's',
              animationDuration: duration + 's',
            }}
          />
        );
      })}
    </div>
  );
}
`,
    source: 'template',
    description: 'Fallback sparkles background component',
  },
  {
    path: 'src/lib/demo-media.ts',
    content: buildDemoMediaModule(projectContext),
    source: 'template',
    description: 'Shared demo image utilities',
  },
  {
    path: 'src/app/api/demo-image/route.ts',
    content: `import { NextRequest, NextResponse } from 'next/server';
import { getDemoImageUrl, normalizeDemoLabel, normalizeDemoToken } from '@/lib/demo-media';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const seed = normalizeDemoToken(searchParams.get('seed') ?? 'demo-photo');
  const label = normalizeDemoLabel(searchParams.get('label') ?? 'Demo Photo');
  const response = NextResponse.redirect(getDemoImageUrl(seed, label), 307);
  response.headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  return response;
}
`,
    source: 'template',
    description: 'Generated demo image API route',
  },
  {
    path: 'src/components/GeneratedImageFallback.tsx',
    content: `'use client';

import { useEffect } from 'react';
import { getDemoImageUrl, normalizeDemoLabel, normalizeDemoToken } from '@/lib/demo-media';

const INVALID_IMAGE_VALUES = new Set(['', '/', 'undefined', 'null']);

export function GeneratedImageFallback() {
  useEffect(() => {
    const scanNode = (root: ParentNode) => {
      root.querySelectorAll('img').forEach((node) => {
        if (node instanceof HTMLImageElement) {
          applyFallback(node);
        }
      });
    };

    const handleError = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) {
        return;
      }

      target.dataset.demoFallbackApplied = '';
      applyFallback(target, true);
    };

    scanNode(document);
    document.addEventListener('error', handleError, true);

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes' && record.target instanceof HTMLImageElement) {
          record.target.dataset.demoFallbackApplied = '';
          applyFallback(record.target);
        }

        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof HTMLImageElement) {
            applyFallback(node);
            continue;
          }

          if (node instanceof HTMLElement) {
            scanNode(node);
          }
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src'],
    });

    return () => {
      document.removeEventListener('error', handleError, true);
      observer.disconnect();
    };
  }, []);

  return null;
}

function applyFallback(image: HTMLImageElement, force = false) {
  if (image.dataset.demoFallbackApplied === 'true') {
    return;
  }

  const rawSrc = (image.getAttribute('src') ?? '').trim();
  if (!force && !shouldForceFallback(rawSrc)) {
    return;
  }

  image.dataset.demoFallbackApplied = 'true';
  image.removeAttribute('srcset');
  image.src = getDemoImageUrl(buildSeed(image), buildLabel(image));
}

function shouldForceFallback(rawSrc: string) {
  if (INVALID_IMAGE_VALUES.has(rawSrc)) {
    return true;
  }

  return rawSrc.includes('undefined') || rawSrc.includes('null');
}

function buildSeed(image: HTMLImageElement) {
  return normalizeDemoToken(
    image.getAttribute('data-demo-seed') ??
      image.getAttribute('alt') ??
      image.getAttribute('src') ??
      'demo-photo',
    'demo-photo'
  );
}

function buildLabel(image: HTMLImageElement) {
  return normalizeDemoLabel(image.getAttribute('alt') ?? 'Demo Photo');
}
`,
    source: 'template',
    description: 'Global generated image fallback component',
  },
  ];
}

export function normalizeGeneratedFiles(
  files: GeneratedFile[],
  projectContextInput?: ProjectImageContextInput
): GeneratedFile[] {
  if (isSiteProject(files)) {
    return files;
  }

  const resolvedProjectContext = resolveProjectImageContext(
    projectContextInput,
    inferProjectName(files) ?? 'generated-app'
  );
  const normalized = files.map((file) => ({
    ...file,
    content: normalizeFileContent(file, resolvedProjectContext),
  }));

  return injectSupportFiles(normalized, resolvedProjectContext);
}

export function prepareGeneratedFiles(
  files: GeneratedFile[],
  projectContextInput?: ProjectImageContextInput
): GeneratedFile[] {
  if (isSiteProject(files)) {
    return files;
  }

  const resolvedProjectContext = resolveProjectImageContext(
    projectContextInput,
    inferProjectName(files) ?? 'generated-app'
  );
  return injectSupportFiles(
    ensureCriticalFiles(
      normalizeGeneratedFiles(files, resolvedProjectContext),
      resolvedProjectContext.projectName
    ),
    resolvedProjectContext
  );
}

export function buildFileSystemTree(
  files: GeneratedFile[],
  projectContextInput?: ProjectImageContextInput
): FileSystemTree {
  const preparedFiles = prepareGeneratedFiles(files, projectContextInput);
  const tree: FileSystemTree = {};

  for (const file of preparedFiles) {
    insertIntoTree(tree, file.path.split('/').filter(Boolean), file.content);
  }

  return tree;
}

function insertIntoTree(tree: FileSystemTree, segments: string[], content: string): void {
  if (segments.length === 0) {
    return;
  }

  if (segments.length === 1) {
    tree[segments[0]] = {
      file: {
        contents: getFileContents(content),
      },
    };
    return;
  }

  const dirName = segments[0];
  if (!tree[dirName]) {
    tree[dirName] = { directory: {} };
  }

  const dirNode = tree[dirName];
  if ('directory' in dirNode) {
    insertIntoTree(dirNode.directory, segments.slice(1), content);
  }
}

export function buildFlatFileMap(
  files: GeneratedFile[],
  projectContextInput?: ProjectImageContextInput
): FlatFileMap {
  const flat: FlatFileMap = {};
  for (const file of prepareGeneratedFiles(files, projectContextInput)) {
    flat[file.path] = file.content;
  }
  return flat;
}

export function buildDisplayTree(
  files: GeneratedFile[],
  projectContextInput?: ProjectImageContextInput
): TreeNode {
  const preparedFiles = prepareGeneratedFiles(files, projectContextInput);
  const root: TreeNode = {
    name: '/',
    path: '/',
    type: 'directory',
    children: [],
  };

  for (const file of preparedFiles) {
    const segments = file.path.split('/').filter(Boolean);
    let currentNode = root;

    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      const isFile = index === segments.length - 1;
      const currentPath = `/${segments.slice(0, index + 1).join('/')}`;

      if (isFile) {
        currentNode.children?.push({
          name: segment,
          path: currentPath,
          type: 'file',
          extension: segment.includes('.') ? segment.split('.').pop() : undefined,
          size: new TextEncoder().encode(file.content).length,
        });
      } else {
        let next = currentNode.children?.find(
          (child) => child.name === segment && child.type === 'directory'
        );

        if (!next) {
          next = {
            name: segment,
            path: currentPath,
            type: 'directory',
            children: [],
          };
          currentNode.children?.push(next);
        }

        currentNode = next;
      }
    }
  }

  sortTree(root);
  return root;
}

function sortTree(node: TreeNode): void {
  if (!node.children) {
    return;
  }

  node.children.sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === 'directory' ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });

  node.children.forEach((child) => {
    if (child.type === 'directory') {
      sortTree(child);
    }
  });
}

export function validateGeneratedFiles(files: GeneratedFile[]): ValidationIssue[] {
  const normalizedFiles = normalizeGeneratedFiles(files);
  const issues: ValidationIssue[] = [];
  const paths = new Set<string>();

  for (const file of normalizedFiles) {
    if (paths.has(file.path)) {
      issues.push({
        severity: 'error',
        file: file.path,
        message: 'Duplicate file path detected.',
      });
    }
    paths.add(file.path);

    if (!file.content.trim()) {
      issues.push({
        severity: 'warning',
        file: file.path,
        message: 'File has empty content.',
      });
    }

    if (file.path.endsWith('.json')) {
      try {
        JSON.parse(file.content);
      } catch {
        issues.push({
          severity: 'error',
          file: file.path,
          message: 'Invalid JSON content.',
        });
      }
    }
  }

  for (const requiredFile of REQUIRED_FILES) {
    if (!paths.has(requiredFile)) {
      issues.push({
        severity: 'error',
        file: requiredFile,
        message: 'Required file is missing from generated project.',
      });
    }
  }

  const missingImports = collectMissingInternalImports(normalizedFiles, paths);
  for (const missingImport of missingImports) {
    issues.push({
      severity: 'error',
      file: missingImport.file,
      message: `Local import could not be resolved: ${missingImport.specifier}`,
    });
  }

  // Links in site projects are checked against the real pages while the site is designed.
  if (!isSiteProject(files)) {
    issues.push(...collectBrokenRouteReferences(normalizedFiles));
  }

  return issues;
}

function normalizeFileContent(
  file: GeneratedFile,
  projectContext: ResolvedProjectImageContext
) {
  let content = stripMarkdownCodeWrappers(file.path, file.content);

  if (file.path === 'package.json') {
    try {
      const pkg = JSON.parse(content);
      pkg.name = projectContext.projectName;
      content = JSON.stringify(pkg, null, 2);
    } catch {}
  }

  if (
    (file.path.endsWith('.ts') ||
      file.path.endsWith('.tsx') ||
      file.path.endsWith('.js') ||
      file.path.endsWith('.jsx')) &&
    content.includes('use client')
  ) {
    if (!content.startsWith("'use client'") && !content.startsWith('"use client"')) {
      content = content.replace(/['"]use client['"];?\s*/, '');
      content = `'use client';\n\n${content}`;
    }
  }

  if (file.path === 'src/app/layout.tsx') {
    content = ensureGeneratedImageFallbackLayout(content);
  }

  content = replacePlaceholderImageUrls(content, projectContext, file.path);
  content = replaceLocalDemoImageUrls(content, projectContext, file.path);
  content = replaceLegacyDemoImageUrls(
    content,
    projectContext,
    `${projectContext.projectName}-${file.path}`,
    labelFromPath(file.path)
  );
  content = replaceArbitraryUnsplashUrls(content, projectContext, file.path);

  return content;
}

function stripMarkdownCodeWrappers(filePath: string, content: string) {
  if (!CODE_FILE_PATTERN.test(filePath)) {
    return content;
  }

  const trimmed = content.trim();
  if (!trimmed) {
    return content;
  }

  const completeFenceMatch = trimmed.match(/^```(?:[\w.+-]+)?\s*\n([\s\S]*?)\n```$/);
  if (completeFenceMatch) {
    return completeFenceMatch[1].trim();
  }

  if (/^```(?:[\w.+-]+)?\s*\n/.test(trimmed)) {
    return trimmed
      .replace(/^```(?:[\w.+-]+)?\s*\n/, '')
      .replace(/\n```[\t ]*$/, '')
      .trim();
  }

  const fencedBlocks = [...trimmed.matchAll(/```(?:[\w.+-]+)?\s*\n([\s\S]*?)\n```/g)];
  if (fencedBlocks.length === 1) {
    return fencedBlocks[0][1].trim();
  }

  return content;
}

function injectSupportFiles(
  files: GeneratedFile[],
  projectContext: ResolvedProjectImageContext
) {
  const shouldInjectSupportFiles = files.some((file) => SUPPORT_IMPORT_PATTERN.test(file.content));
  if (!shouldInjectSupportFiles) {
    return files;
  }

  const prepared = [...files];
  const paths = new Set(prepared.map((file) => file.path));
  const supportFiles = buildGeneratedSupportFiles(projectContext);

  for (const supportFile of supportFiles) {
    const existingIndex = prepared.findIndex((file) => file.path === supportFile.path);
    if (existingIndex >= 0 && REFRESHABLE_SUPPORT_FILE_PATHS.has(supportFile.path)) {
      prepared[existingIndex] = supportFile;
      continue;
    }

    if (paths.has(supportFile.path)) {
      continue;
    }

    paths.add(supportFile.path);
    prepared.push(supportFile);
  }

  return prepared;
}

function ensureGeneratedImageFallbackLayout(content: string) {
  const importLine = `import { GeneratedImageFallback } from '@/components/GeneratedImageFallback';`;
  let updated = content;

  if (!updated.includes(importLine)) {
    const importMatches = [...updated.matchAll(/^import .*;$/gm)];
    if (importMatches.length > 0) {
      const lastImport = importMatches[importMatches.length - 1];
      const insertAt = (lastImport.index ?? 0) + lastImport[0].length;
      updated = `${updated.slice(0, insertAt)}\n${importLine}${updated.slice(insertAt)}`;
    } else {
      updated = `${importLine}\n${updated}`;
    }
  }

  if (!updated.includes('<GeneratedImageFallback />')) {
    updated = updated.replace(/(<body\b[^>]*>)/, '$1\n              <GeneratedImageFallback />');
  }

  return updated;
}

function replacePlaceholderImageUrls(
  content: string,
  projectContext: ResolvedProjectImageContext,
  filePath: string
) {
  const placeholderPattern =
    /https?:\/\/(?:via\.placeholder\.com|placehold\.co|dummyimage\.com)[^'"`\s)]+/gi;

  if (!placeholderPattern.test(content)) {
    return content;
  }

  placeholderPattern.lastIndex = 0;
  let replacementIndex = 0;
  return content.replace(placeholderPattern, () => {
    replacementIndex += 1;
    return buildStaticDemoImageUrl(
      `${projectContext.projectName}-${filePath}-${replacementIndex}`,
      labelFromPath(filePath),
      projectContext
    );
  });
}

function replaceLocalDemoImageUrls(
  content: string,
  projectContext: ResolvedProjectImageContext,
  filePath: string
) {
  const demoRoutePattern = /\/api\/demo-image\?[^'"`\s)]+/gi;

  if (!demoRoutePattern.test(content)) {
    return content;
  }

  demoRoutePattern.lastIndex = 0;
  let replacementIndex = 0;

  return content.replace(demoRoutePattern, (rawMatch) => {
    replacementIndex += 1;
    const query = rawMatch.split('?')[1] ?? '';
    const params = new URLSearchParams(query);
    const seed =
      params.get('seed') ??
      `${projectContext.projectName}-${filePath}-${replacementIndex}`;
    const label = params.get('label') ?? labelFromPath(filePath);
    return buildStaticDemoImageUrl(seed, label, projectContext);
  });
}

function replaceArbitraryUnsplashUrls(
  content: string,
  projectContext: ResolvedProjectImageContext,
  filePath: string
) {
  if (filePath === 'src/lib/demo-media.ts') {
    return content;
  }

  const unsplashPattern = /https?:\/\/images\.unsplash\.com\/photo-[^'"`\s)]+/gi;

  if (!unsplashPattern.test(content)) {
    return content;
  }

  unsplashPattern.lastIndex = 0;
  let replacementIndex = 0;

  return content.replace(unsplashPattern, () => {
    replacementIndex += 1;
    return buildStaticDemoImageUrl(
      `${projectContext.projectName}-${filePath}-unsplash-${replacementIndex}`,
      labelFromPath(filePath),
      projectContext
    );
  });
}

function ensureCriticalFiles(files: GeneratedFile[], projectName: string) {
  const prepared = [...files];
  const paths = new Set(prepared.map((file) => file.path));

  if (!paths.has('package.json')) {
    prepared.push({
      path: 'package.json',
      content: JSON.stringify(
        {
          name: projectName,
          version: '0.1.0',
          private: true,
          scripts: {
            dev: 'next dev',
            build: 'next build',
            start: 'next start',
          },
          dependencies: {
            next: '^14.2.30',
            react: '^18.3.1',
            'react-dom': '^18.3.1',
            clsx: '^2.1.1',
          },
          devDependencies: {
            typescript: '^5.8.3',
            '@types/node': '^20.17.46',
            '@types/react': '^18.3.18',
            '@types/react-dom': '^18.3.5',
            tailwindcss: '^3.4.17',
            postcss: '^8.5.3',
            autoprefixer: '^10.4.20',
          },
        },
        null,
        2
      ),
      source: 'template',
      description: 'Fallback package.json',
    });
  }

  if (!paths.has('tsconfig.json')) {
    prepared.push({
      path: 'tsconfig.json',
      content: JSON.stringify(
        {
          compilerOptions: {
            target: 'es2022',
            lib: ['dom', 'dom.iterable', 'es2022'],
            allowJs: false,
            skipLibCheck: true,
            strict: true,
            noEmit: true,
            esModuleInterop: true,
            module: 'esnext',
            moduleResolution: 'bundler',
            resolveJsonModule: true,
            isolatedModules: true,
            jsx: 'preserve',
            incremental: true,
            plugins: [{ name: 'next' }],
            baseUrl: '.',
            paths: {
              '@/*': ['./src/*'],
            },
          },
          include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
          exclude: ['node_modules'],
        },
        null,
        2
      ),
      source: 'template',
      description: 'Fallback TypeScript config',
    });
  }

  if (!paths.has('next.config.js')) {
    prepared.push({
      path: 'next.config.js',
      content: `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
        remotePatterns: [
          {
            protocol: 'https',
            hostname: 'images.unsplash.com',
          },
        ],
      },
};

module.exports = nextConfig;
`,
      source: 'template',
      description: 'Fallback Next.js config',
    });
  }

  if (!paths.has('tailwind.config.ts')) {
    prepared.push({
      path: 'tailwind.config.ts',
      content: `import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
`,
      source: 'template',
      description: 'Fallback Tailwind config',
    });
  }

  if (!paths.has('postcss.config.js')) {
    prepared.push({
      path: 'postcss.config.js',
      content: `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`,
      source: 'template',
      description: 'Fallback PostCSS config',
    });
  }

  if (!paths.has('src/app/layout.tsx')) {
    prepared.push({
      path: 'src/app/layout.tsx',
      content: `import { GeneratedImageFallback } from '@/components/GeneratedImageFallback';
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <GeneratedImageFallback />
        {children}
      </body>
    </html>
  );
}
`,
      source: 'template',
      description: 'Fallback layout',
    });
  }

  if (!paths.has('src/app/page.tsx')) {
    prepared.push({
      path: 'src/app/page.tsx',
      content: `export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-6 py-24">
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Generated App</p>
        <h1 className="mt-4 text-4xl font-bold text-slate-950">${projectName}</h1>
      </div>
    </main>
  );
}
`,
      source: 'template',
      description: 'Fallback home page',
    });
  }

  if (!paths.has('src/app/globals.css')) {
    prepared.push({
      path: 'src/app/globals.css',
      content: `@tailwind base;
@tailwind components;
@tailwind utilities;

html {
  color-scheme: light;
}

body {
  margin: 0;
  min-height: 100vh;
  background: #f8fafc;
  color: #0f172a;
}

* {
  box-sizing: border-box;
}
`,
      source: 'template',
      description: 'Fallback global CSS',
    });
  }

  return prepared;
}

function inferProjectName(files: GeneratedFile[]) {
  const packageFile = files.find((file) => file.path === 'package.json');
  if (!packageFile) {
    return null;
  }

  try {
    const pkg = JSON.parse(packageFile.content);
    return typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim() : null;
  } catch {
    return null;
  }
}

function labelFromPath(filePath: string) {
  const fileName = filePath.split('/').pop() ?? 'demo-photo';
  const baseName = fileName.replace(/\.[^.]+$/, '');

  return normalizeDemoLabel(baseName);
}

function collectMissingInternalImports(files: GeneratedFile[], paths: Set<string>) {
  const missing = new Map<string, { file: string; specifier: string }>();

  for (const file of files) {
    if (!/\.(ts|tsx|js|jsx)$/.test(file.path)) {
      continue;
    }

    INTERNAL_IMPORT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = INTERNAL_IMPORT_PATTERN.exec(file.content)) !== null) {
      const specifier = match[1] ?? match[2];
      if (!specifier || hasLocalModule(paths, specifier)) {
        continue;
      }

      missing.set(`${file.path}:${specifier}`, {
        file: file.path,
        specifier,
      });
    }
  }

  return [...missing.values()];
}

function hasLocalModule(paths: Set<string>, specifier: string) {
  return resolveAliasCandidates(specifier).some((candidate) => paths.has(candidate));
}

function resolveAliasCandidates(specifier: string) {
  const basePath = `src/${specifier.slice(2)}`;

  if (/\.[a-z]+$/i.test(basePath)) {
    return [basePath];
  }

  return [
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    `${basePath}.jsx`,
    `${basePath}/index.ts`,
    `${basePath}/index.tsx`,
    `${basePath}/index.js`,
    `${basePath}/index.jsx`,
  ];
}

function collectBrokenRouteReferences(files: GeneratedFile[]): ValidationIssue[] {
  const issues = new Map<string, ValidationIssue>();
  const appRoutes = collectGeneratedRouteMatchers(files, 'page');
  const apiRoutes = collectGeneratedRouteMatchers(files, 'route');

  for (const file of files) {
    if (!ROUTE_REFERENCE_FILE_PATTERN.test(file.path)) {
      continue;
    }

    for (const placeholder of extractPlaceholderRouteReferences(file.content)) {
      const key = `${file.path}:placeholder:${placeholder.kind}:${placeholder.value}`;
      issues.set(key, {
        severity: 'error',
        file: file.path,
        message: `Placeholder ${placeholder.kind} reference is not functional: ${placeholder.value}`,
      });
    }

    for (const reference of extractStaticRouteReferences(file.content)) {
      const normalizedPath = normalizeReferencedPath(reference.value);

      if (!normalizedPath || shouldIgnoreRouteReference(normalizedPath)) {
        continue;
      }

      if (containsDynamicRoutePlaceholder(normalizedPath)) {
        const key = `${file.path}:dynamic:${reference.kind}:${normalizedPath}`;
        issues.set(key, {
          severity: 'error',
          file: file.path,
          message: `Direct ${reference.kind} reference uses an unresolved dynamic path: ${reference.value}`,
        });
        continue;
      }

      const candidates = normalizedPath.startsWith('/api/') ? apiRoutes : appRoutes;
      if (hasMatchingRoute(candidates, normalizedPath)) {
        continue;
      }

      const key = `${file.path}:missing:${reference.kind}:${normalizedPath}`;
      issues.set(key, {
        severity: 'error',
        file: file.path,
        message: `Referenced ${reference.kind} path does not exist in generated output: ${reference.value}`,
      });
    }
  }

  return [...issues.values()];
}

function extractPlaceholderRouteReferences(content: string) {
  const matches: Array<{ kind: string; value: string }> = [];

  for (const pattern of PLACEHOLDER_ROUTE_REFERENCE_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.regex.exec(content)) !== null) {
      const value = match[1] ?? match[2];
      if (value) {
        matches.push({
          kind: pattern.kind,
          value,
        });
      }
    }
  }

  return matches;
}

function extractStaticRouteReferences(content: string) {
  const matches: Array<{ kind: string; value: string }> = [];

  for (const pattern of STATIC_ROUTE_REFERENCE_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.regex.exec(content)) !== null) {
      const value = match[1] ?? match[2];
      if (value) {
        matches.push({
          kind: pattern.kind,
          value,
        });
      }
    }
  }

  return matches;
}

function collectGeneratedRouteMatchers(files: GeneratedFile[], kind: 'page' | 'route') {
  return files
    .map((file) => getGeneratedRoutePattern(file.path, kind))
    .filter((value): value is string => Boolean(value))
    .map((pattern) => ({
      pattern,
      regex: routePatternToRegex(pattern),
    }));
}

function getGeneratedRoutePattern(path: string, kind: 'page' | 'route') {
  const matcher =
    kind === 'page'
      ? /^src\/app(?:\/(.*))?\/page\.(?:[cm]?[jt]sx?)$/i
      : /^src\/app(?:\/(.*))?\/route\.(?:[cm]?[jt]sx?)$/i;
  const match = path.match(matcher);

  if (!match) {
    return null;
  }

  const rawSegments = (match[1] ?? '')
    .split('/')
    .filter(Boolean)
    .filter((segment) => !(segment.startsWith('(') && segment.endsWith(')')))
    .filter((segment) => !segment.startsWith('@'));

  return rawSegments.length > 0 ? `/${rawSegments.join('/')}` : '/';
}

function routePatternToRegex(pattern: string) {
  const segments = normalizeReferencedPath(pattern).split('/').filter(Boolean);

  if (segments.length === 0) {
    return /^\/$/;
  }

  const source =
    '^/' +
    segments
      .map((segment) => {
        if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) {
          return '.*';
        }

        if (/^\[\.\.\.[^\]]+\]$/.test(segment)) {
          return '.+';
        }

        if (/^\[[^\]]+\]$/.test(segment)) {
          return '[^/]+';
        }

        return escapeRegex(segment);
      })
      .join('/') +
    '/?$';

  return new RegExp(source);
}

function hasMatchingRoute(
  routes: Array<{ pattern: string; regex: RegExp }>,
  referencedPath: string
) {
  return routes.some((route) => route.regex.test(referencedPath));
}

function normalizeReferencedPath(path: string) {
  return path.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/';
}

function shouldIgnoreRouteReference(path: string) {
  return path.startsWith('/_next/') || isStaticAssetPath(path);
}

function isStaticAssetPath(path: string) {
  const lastSegment = path.split('/').pop() ?? '';
  return /\.[a-z0-9]+$/i.test(lastSegment);
}

function containsDynamicRoutePlaceholder(path: string) {
  return /(^|\/)(?:\[\[?\.\.\.[^\]/]+\]\]|\[[^\]/]+\]|:[^/]+)(?=$|\/)/.test(path);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
