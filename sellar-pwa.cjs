'use strict';

const {createHash} = require('node:crypto');
const {readFileSync,writeFileSync} = require('node:fs');
const path = require('node:path');

const directory = path.resolve(process.argv[2] || path.join(__dirname,'..','hyrox-app'));
const indexPath = path.join(directory,'index.html');
const workerPath = path.join(directory,'service-worker.js');
const sha = (value,encoding = 'hex') => createHash('sha256').update(value).digest(encoding);
const normalize = value => value.replace(/\r\n?/g,'\n');
const files = ['index.html','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png'];
let index = normalize(readFileSync(indexPath,'utf8'));
const script = index.match(/<script>([\s\S]*?)<\/script>/);
const style = index.match(/<style>([\s\S]*?)<\/style>/);
const policyTag = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/;
if (!script || !style || !policyTag.test(index)) throw new Error('Faltan bloques de seguridad en index.html');
const policy = [
  "default-src 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "connect-src 'none'",
  "img-src 'self' data:",
  "manifest-src 'self'",
  "worker-src 'self'",
  "child-src 'self'",
  "script-src 'sha256-" + sha(script[1],'base64') + "'",
  "style-src 'sha256-" + sha(style[1],'base64') + "'"
].join('; ');
index = index.replace(policyTag,(_,start,end) => start + policy + end);

const hashes = Object.fromEntries(files.map(file => [
  file,sha(file === 'index.html' ? index : readFileSync(path.join(directory,file)))
]));
const releaseLine = /const RELEASE = '[^']*';/;
const fileBlock = /\/\* precache:start \*\/[\s\S]*?\/\* precache:end \*\//;
let worker = normalize(readFileSync(workerPath,'utf8'));
if (!releaseLine.test(worker) || !fileBlock.test(worker)) throw new Error('Faltan marcadores de versión');
worker = worker.replace(releaseLine,"const RELEASE = '__PLAN_DEP_RELEASE__';")
  .replace(fileBlock,'/* precache:start */ {} /* precache:end */');
const version = sha(JSON.stringify(hashes) + '\n' + worker).slice(0,24);
worker = worker.replace('__PLAN_DEP_RELEASE__',version)
  .replace(fileBlock,'/* precache:start */ ' + JSON.stringify(hashes,null,2) + ' /* precache:end */');
if (readFileSync(indexPath,'utf8') !== index) writeFileSync(indexPath,index,'utf8');
if (readFileSync(workerPath,'utf8') !== worker) writeFileSync(workerPath,worker,'utf8');
console.log('Distribución sellada:',version);
