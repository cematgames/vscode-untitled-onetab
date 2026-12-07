// Language ID -> file extension
const LANGUAGE_EXTENSIONS: Record<string, string> = {
  plaintext: 'txt',
  javascript: 'js',
  javascriptreact: 'jsx',
  typescript: 'ts',
  typescriptreact: 'tsx',
  python: 'py',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  csharp: 'cs',
  go: 'go',
  rust: 'rs',
  php: 'php',
  ruby: 'rb',
  swift: 'swift',
  kotlin: 'kt',
  dart: 'dart',
  html: 'html',
  css: 'css',
  scss: 'scss',
  less: 'less',
  json: 'json',
  jsonc: 'jsonc',
  yaml: 'yaml',
  toml: 'toml',
  xml: 'xml',
  markdown: 'md',
  shellscript: 'sh',
  powershell: 'ps1',
  sql: 'sql',
  dockerfile: 'dockerfile',
  makefile: 'mk',
  bat: 'bat',
  lua: 'lua',
  perl: 'pl',
  r: 'r',
  vue: 'vue',
  svelte: 'svelte',
  graphql: 'graphql',
  diff: 'diff'
};

export function getFileExtension(languageId: string): string {
  return LANGUAGE_EXTENSIONS[languageId]
    ?? (languageId && /^[a-zA-Z0-9_-]+$/.test(languageId)
      ? languageId
      : 'txt');
}
