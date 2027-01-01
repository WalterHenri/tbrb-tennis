#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const SYNTAX_DIRS = ['server', 'public/js', 'tests', 'scripts'];
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.wav', '.ogg', '.mp4', '.webm',
  '.tar', '.gz', '.zip', '.7z', '.xz',
  '.pdf', '.exe', '.dll', '.so', '.dylib', '.bin',
]);

function walkFiles(dir, { skipDirs = new Set(), extFilter = null } = {}) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (skipDirs.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, { skipDirs, extFilter }));
    } else if (entry.isFile()) {
      if (!extFilter || extFilter(entry.name, fullPath)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

function rel(filePath) {
  return path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
}

function checkJsSyntax(errors) {
  let checked = 0;
  for (const dirRel of SYNTAX_DIRS) {
    const dirAbs = path.join(ROOT_DIR, dirRel);
    const files = walkFiles(dirAbs, {
      extFilter: (name) => name.endsWith('.js'),
    });
    for (const file of files) {
      checked++;
      try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
      } catch (err) {
        const stderr = err.stderr ? err.stderr.toString('utf8').trim() : err.message;
        errors.push(`Syntax error in ${rel(file)}:\n${stderr}`);
      }
    }
  }
  return checked;
}

function diffSets(expectedName, expectedSet, actualName, actualSet) {
  const issues = [];
  for (const id of expectedSet) {
    if (!actualSet.has(id)) {
      issues.push(`"${id}" exists in ${expectedName} but is missing from ${actualName}`);
    }
  }
  for (const id of actualSet) {
    if (!expectedSet.has(id)) {
      issues.push(`"${id}" exists in ${actualName} but is missing from ${expectedName}`);
    }
  }
  return issues;
}

function checkCrossLayerSyncAndAssets(errors) {
  const dataPath = path.join(PUBLIC_DIR, 'js', 'game', 'data.js');
  const roomsPath = path.join(ROOT_DIR, 'server', 'rooms.js');

  const MT_Data = require(dataPath);
  const { CHARACTERS, VALID_COURTS } = require(roomsPath);

  if (!MT_Data || !MT_Data.CHARACTERS || !MT_Data.COURTS) {
    errors.push('public/js/game/data.js does not export MT_Data.CHARACTERS / MT_Data.COURTS');
    return { chars: 0, courts: 0, assets: 0 };
  }

  const dataCharEntries = Object.entries(MT_Data.CHARACTERS);
  const dataCharIds = new Set();
  for (const [key, charObj] of dataCharEntries) {
    if (!charObj || charObj.id !== key) {
      errors.push(`MT_Data.CHARACTERS["${key}"] has mismatched id: ${charObj && charObj.id}`);
    }
    dataCharIds.add(key);
  }

  const serverCharIds = new Set();
  for (const charObj of Array.isArray(CHARACTERS) ? CHARACTERS : []) {
    if (charObj && charObj.id) serverCharIds.add(charObj.id);
  }

  for (const msg of diffSets('MT_Data.CHARACTERS', dataCharIds, 'server/rooms.js CHARACTERS', serverCharIds)) {
    errors.push(`Character sync mismatch: ${msg}`);
  }

  const dataCourtEntries = Object.entries(MT_Data.COURTS);
  const dataCourtIds = new Set();
  for (const [key, courtObj] of dataCourtEntries) {
    if (!courtObj || courtObj.id !== key) {
      errors.push(`MT_Data.COURTS["${key}"] has mismatched id: ${courtObj && courtObj.id}`);
    }
    dataCourtIds.add(key);
  }

  const serverCourtIds = VALID_COURTS instanceof Set ? VALID_COURTS : new Set(VALID_COURTS || []);
  for (const msg of diffSets('MT_Data.COURTS', dataCourtIds, 'server/rooms.js VALID_COURTS', serverCourtIds)) {
    errors.push(`Court sync mismatch: ${msg}`);
  }

  // Verify every referenced asset exists under public/
  const requiredAssets = [];
  const spriteKeys = ['front', 'back', 'swing', 'run1', 'run2', 'dive', 'portrait'];

  for (const [charId, charObj] of dataCharEntries) {
    const sprites = charObj && charObj.sprites;
    if (!sprites || typeof sprites !== 'object') {
      errors.push(`Character "${charId}" is missing sprites object in data.js`);
      continue;
    }
    for (const key of spriteKeys) {
      const assetRel = sprites[key];
      if (!assetRel || typeof assetRel !== 'string') {
        errors.push(`Character "${charId}" is missing sprites.${key} in data.js`);
      } else {
        requiredAssets.push({ label: `CHARACTERS.${charId}.sprites.${key}`, path: assetRel });
      }
    }
  }

  for (const [courtId, courtObj] of dataCourtEntries) {
    if (!courtObj || !courtObj.backdrop || typeof courtObj.backdrop !== 'string') {
      errors.push(`Court "${courtId}" is missing backdrop in data.js`);
    } else {
      requiredAssets.push({ label: `COURTS.${courtId}.backdrop`, path: courtObj.backdrop });
    }
  }

  requiredAssets.push({ label: 'logo', path: './assets/sprites/logo.png' });

  for (const item of requiredAssets) {
    const resolved = path.resolve(PUBLIC_DIR, item.path);
    const relativeToPublic = path.relative(PUBLIC_DIR, resolved);
    if (relativeToPublic.startsWith('..') || path.isAbsolute(relativeToPublic)) {
      errors.push(`Asset path escapes public/ (${item.label}): ${item.path}`);
      continue;
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      errors.push(`Missing asset on disk (${item.label}): public/${relativeToPublic.replace(/\\/g, '/')}`);
    }
  }

  return {
    chars: dataCharIds.size,
    courts: dataCourtIds.size,
    assets: requiredAssets.length,
  };
}

function extractFunctionBody(source, fnMatchIndex) {
  const openParen = source.indexOf('(', fnMatchIndex);
  if (openParen === -1) return null;

  let parenDepth = 0;
  let i = openParen;
  let quote = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') {
      parenDepth--;
      if (parenDepth === 0) {
        i++;
        break;
      }
    }
  }

  const openBrace = source.indexOf('{', i);
  if (openBrace === -1) return null;

  let braceDepth = 0;
  let codeWithoutComments = '';
  quote = null;
  inLineComment = false;
  inBlockComment = false;

  for (let j = openBrace; j < source.length; j++) {
    const ch = source[j];
    const next = source[j + 1];
    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        codeWithoutComments += '\n';
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        j++;
      }
      continue;
    }
    if (quote) {
      codeWithoutComments += ch;
      if (ch === '\\') {
        if (j + 1 < source.length) codeWithoutComments += source[j + 1];
        j++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      j++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      j++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      codeWithoutComments += ch;
      continue;
    }
    codeWithoutComments += ch;
    if (ch === '{') braceDepth++;
    else if (ch === '}') {
      braceDepth--;
      if (braceDepth === 0) {
        return codeWithoutComments;
      }
    }
  }

  return null;
}

function checkRendererZeroAlloc(errors) {
  const rendererPath = path.join(PUBLIC_DIR, 'js', 'game', 'renderer.js');
  if (!fs.existsSync(rendererPath)) {
    errors.push('Missing public/js/game/renderer.js');
    return;
  }
  const source = fs.readFileSync(rendererPath, 'utf8');
  const match = /\bfunction\s+render\s*\(/.exec(source);
  if (!match) {
    errors.push('Could not locate "function render(" in public/js/game/renderer.js');
    return;
  }
  const body = extractFunctionBody(source, match.index);
  if (!body) {
    errors.push('Could not parse body of "function render(" in public/js/game/renderer.js');
    return;
  }
  const allocMatch = /\bnew\s+THREE\.[A-Za-z0-9_]+/.exec(body);
  if (allocMatch) {
    errors.push(
      `Zero-alloc guard failed in public/js/game/renderer.js: found "${allocMatch[0]}" inside function render(). Pre-allocate in init().`
    );
  }
}

function scanSecrets(errors) {
  const privateKeyRe = new RegExp('-----BEGIN ' + '[A-Z0-9 ]*' + 'PRIVATE KEY-----');
  const passwordPatterns = [
    /(?:DEPLOY_PASS|SSH_PASS(?:WORD)?)\s*[:=]\s*['"](?!\$\{\{)[^'"]+['"]/,
    /sshpass\s+-p\s+['"]?[^\s'"]+/,
    /--password(?:=|\s+)(?!<pw>|<password>|\$\{)[A-Za-z0-9_!@#$%^&*+=.-]{3,}/,
  ];

  const allFiles = walkFiles(ROOT_DIR, {
    skipDirs: new Set(['node_modules', '.git']),
    extFilter: (name) => !BINARY_EXTENSIONS.has(path.extname(name).toLowerCase()),
  });

  let scanned = 0;
  for (const file of allFiles) {
    const buf = fs.readFileSync(file);
    if (buf.includes(0)) continue; // skip binary files without known extensions
    scanned++;
    const text = buf.toString('utf8');
    const lines = text.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      if (privateKeyRe.test(line)) {
        errors.push(`Hardcoded private key detected in ${rel(file)}:${idx + 1}`);
      }
      for (const re of passwordPatterns) {
        if (re.test(line)) {
          errors.push(`Hardcoded SSH/deploy password detected in ${rel(file)}:${idx + 1}`);
          break;
        }
      }
    }
  }
  return scanned;
}

function main() {
  const errors = [];
  const jsCount = checkJsSyntax(errors);
  const syncStats = checkCrossLayerSyncAndAssets(errors);
  checkRendererZeroAlloc(errors);
  const scannedFiles = scanSecrets(errors);

  if (errors.length > 0) {
    console.error('Architecture & integrity check FAILED:\n');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Architecture check PASSED: ${jsCount} JS files syntax-checked, ` +
      `${syncStats.chars} characters & ${syncStats.courts} courts synced, ` +
      `${syncStats.assets} assets verified, render() zero-alloc OK, ` +
      `${scannedFiles} text files secret-scanned.`
  );
}

main();
