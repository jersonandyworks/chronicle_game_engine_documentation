import hljs from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import bash from 'highlight.js/lib/languages/bash';
import cmake from 'highlight.js/lib/languages/cmake';
import ini from 'highlight.js/lib/languages/ini';
import glsl from 'highlight.js/lib/languages/glsl';
import makefile from 'highlight.js/lib/languages/makefile';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import xml from 'highlight.js/lib/languages/xml';

hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('cmake', cmake);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('glsl', glsl);
hljs.registerLanguage('makefile', makefile);
hljs.registerLanguage('make', makefile);
hljs.registerLanguage('json', json);
hljs.registerLanguage('python', python);
hljs.registerLanguage('xml', xml);

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Build-time syntax highlighting; returns safe HTML. Unknown/text languages are escaped only. */
export function highlight(text: string, lang?: string): string {
  if (!lang || lang === 'text' || lang === 'plaintext') return escape(text);
  const l = lang === 'c' || lang === 'hpp' || lang === 'h' ? 'cpp' : lang === 'sh' || lang === 'shell' ? 'bash' : lang;
  if (!hljs.getLanguage(l)) return escape(text);
  try {
    return hljs.highlight(text, { language: l, ignoreIllegals: true }).value;
  } catch {
    return escape(text);
  }
}

/**
 * Some sources (the older hand-written docs) never labelled their code blocks.
 * Guess a language so those get the same colouring as the rest.
 */
export function guessLang(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const shell = /^(\$ |\.\/|cd |make\b|sudo |git |chmod |export |echo |npm |mkdir |g\+\+ |cmake |rl |adb |bash |source |ln )/m;
  const cppish = /#include|::|\b(void|int|float|bool|class|struct|namespace|auto|const|static|return|template|using)\b[^\n]*[;{)]|->|\bphys::|\bvoid\s+\w+\s*\(/;
  if (/^\s*[{\[]\s*$/m.test(t) && /"\s*:/.test(t)) return 'json';
  if (cppish.test(t) && !/^\s*\$ /m.test(t)) return 'cpp';
  if (shell.test(t) || /^#!\/(usr\/)?bin\/(env )?(ba)?sh/.test(t)) return 'bash';
  if (/^\s*\[[\w.]+\]\s*$/m.test(t) && /=/.test(t)) return 'ini';
  return undefined;
}
