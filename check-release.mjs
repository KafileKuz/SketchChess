import {readdir, readFile} from 'node:fs/promises'
import {join,relative} from 'node:path'
const root = 'dist'
const denied = /aetherion|aifre|artright|helplife|craftical[ -]?panel|deliver fast|thai-link/i
const files = await readdir(root, {recursive:true,withFileTypes:true})
for(const f of files){
 if(!f.isFile())continue
 const path=join(f.parentPath,f.name)
 const name=relative(root,path).replaceAll('\\','/')
 if(denied.test(name))throw Error('Non-public filename: '+name)
 if(/\.(html|css|js|svg|json|txt)$/i.test(name)&&denied.test(await readFile(path,'utf8')))throw Error('Review public content in '+name)
}
console.log('PASS public file and copy check')
