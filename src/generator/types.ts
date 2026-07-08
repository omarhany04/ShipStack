export interface GeneratedFile {
  path: string;
  /** Text, or a data URL for images. */
  content: string;
  source: 'template' | 'ai' | 'hybrid';
  description?: string;
}

export interface GenerationResult {
  success: boolean;
  files: GeneratedFile[];
  stats: GenerationStats;
  warnings: string[];
  errors: string[];
}

export interface GenerationStats {
  totalFiles: number;
  templateGenerated: number;
  aiGenerated: number;
  hybridGenerated: number;
  totalSizeBytes: number;
  totalLatencyMs: number;
}
