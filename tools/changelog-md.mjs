// Builds CHANGELOG.md from src/changelog.js (the same entries the game shows under "What's new").
import { writeFileSync } from 'node:fs';
import { CHANGELOG } from '../src/changelog.js';
const md = s => s.replace(/<\/?b>/g, '**').replace(/<\/?i>/g, '*').replace(/&middot;/g, '·');
const out = ['# City Tycoon changelog', '', 'What changed in each version, newest first. The same notes are in the game: **What\'s new** on the start screen.', ''];
for (const e of CHANGELOG) { out.push(`## v${e.v}: ${e.title} (${e.date})`, '', ...e.items.map(x => `- ${md(x)}`), ''); }
writeFileSync(new URL('../CHANGELOG.md', import.meta.url), out.join('\n'));
console.log('CHANGELOG.md written');
