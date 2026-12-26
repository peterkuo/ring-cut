import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

// Package the original markup, never a visitor's live data or preferences.
export function offlineHTML() {
  const source = read('index.html');
  const scripts = [...source.matchAll(/<script defer src="\.\/([^"]+)"><\/script>/g)]
    .map(match => match[1])
    .filter(file => !['site.js', 'download.js', 'versions.js'].includes(file))
    .map(file => {
      const code = read(file);
      if (/<\/script/i.test(code)) throw Error('Unsafe inline script in ' + file);
      if (file.startsWith('vendor/')) {
        return '<script data-third-party="' + file + '">\n/* Third-party unmodified library: lamejs (LGPL) - lame.sourceforge.net */\n' + code + '\n</script>';
      }
      return '<script>\n' + code + '\n</script>';
    });
  const notice = read('LICENSE').trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const lameNotice = read('vendor/lame.LICENSE.txt').trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return source
    .replace(/<!-- web:head -->[\s\S]*?<!-- \/web:head -->/, () =>
      '<meta name="robots" content="noindex">\n  <style>\n' + read('style.css') + '</style>')
    .replace(/ *<!-- web:install -->[\s\S]*?<!-- \/web:install -->\n/, '    <p data-text="fixedVersion"></p>\n')
    .replace(/<a href="\.\/LICENSE" dir="ltr">([^<]+)<\/a>/, (_, label) =>
      '<details dir="ltr" lang="en"><summary>' + label + '</summary><pre>' + notice +
      '\n\n---\nThird-party unmodified library: lamejs (vendor/lame.min.js, LGPL)\nSource: github.com/zhuker/lamejs · lame.sourceforge.net\n\n' +
      lameNotice + '</pre></details>')
    .replace('</body>', () => scripts.join('\n') + '\n</body>');
}

export function buildOffline() {
  writeFileSync('offline.html', offlineHTML());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) buildOffline();
