// Run from the Hexo project. Only reviewed paths in data/cp-problems.json are published.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const {createHash} = require('node:crypto')
const {execFileSync} = require('node:child_process')
const root = path.resolve(__dirname,'..')
let cp
const posts = path.join(root,'source','_posts')
const read = p => fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
const data = name => JSON.parse(read(path.join(root,'data',name+'.json')))
const db = data('cp-problems'), pending = data('cp-pending'), events = data('cp-events')
const mode = process.argv[2]
const hash = s => createHash('sha256').update(s).digest('hex')
const statePath = path.join(root,'data','cp-state.json')
const state = fs.existsSync(statePath) ? data('cp-state') : {}
const next = {}, edits = new Map(), known = new Set(), errors = []
const json = obj => JSON.stringify(obj,null,2)+'\n'
const tagStart = '<!-- cp:auto -->', tagEnd = '<!-- /cp:auto -->'
const compare = (a,b) => a.localeCompare(b,'en',{numeric:true})
function safe(base,file) {
  const p = path.resolve(base,file)
  if (!p.startsWith(base+path.sep)) throw Error('路徑超出目錄 '+file)
  return p
}
function plan(p,s) {
  if (!fs.existsSync(p) || read(p)!==s) edits.set(p,s)
}
function block(body) { return tagStart+'\n'+body.trim()+'\n'+tagEnd }
function update(file,body) {
  const text = read(file), start=text.indexOf(tagStart), end=text.indexOf(tagEnd)
  if(start<0 || end<start || text.lastIndexOf(tagStart)!==start || text.lastIndexOf(tagEnd)!==end) throw Error('請檢查自動區塊 '+file)
  return text.slice(0,start)+block(body)+text.slice(end+tagEnd.length)
}
const notePath='玄學優化與競程常用知識.md'
const sources=new Map()
function sourceRoot() {
  if(process.env.CP_ROOT?.trim()) {
    const explicit=path.resolve(process.env.CP_ROOT.trim())
    if(!fs.statSync(explicit,{throwIfNoEntry:false})?.isDirectory())
      throw Error('CP_ROOT 指定的資料夾不存在：'+explicit)
    return explicit
  }
  const home=os.homedir()
  const desktops=new Set([path.join(home,'Desktop'),path.join(home,'桌面')])
  for(const drive of [process.env.OneDrive,path.join(home,'OneDrive')].filter(Boolean)){
    for(const name of ['桌面','Desktop'])desktops.add(path.resolve(drive,name))
  }
  const candidates=new Set()
  for(const desktop of desktops){
    if(!fs.statSync(desktop,{throwIfNoEntry:false})?.isDirectory())continue
    const dirs=fs.readdirSync(desktop,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name)
    for(const dir of ['',...dirs]){
      const folder=path.join(desktop,dir,'C++','CP code')
      if(fs.existsSync(path.join(folder,'.git')))candidates.add(fs.realpathSync(folder))
    }
  }
  if(!candidates.size)throw Error('在桌面及其下一層找不到 C++\\CP code 的 Git 專案。')
  if(candidates.size>1)throw Error('找到多個 CP code 專案，請指定其中一個：\n'+[...candidates].join('\n'))
  const folder=[...candidates][0]
  // Confirm the repository against independent sources before planning any writes.
  const matched=new Set()
  for(const [r,digest] of Object.entries(state)){
    const group=r.split('/')[0]
    if(matched.has(group))continue
    try{if(hash(read(safe(folder,r)))===digest)matched.add(group)}
    catch(e){if(!e.code)throw e}
    if(matched.size>=3)break
  }
  if(Object.keys(state).length && matched.size<3)throw Error('無法核實找到的來源專案：'+folder)
  return folder
}
function preload(){
  const paths=new Set([notePath,...Object.values(db).flatMap(p=>p.sources),
    ...Object.values(events).flatMap(e=>e.tasks.map(t=>t.source))])
  for(const r of paths){
    known.add(r)
    try{sources.set(r,read(safe(cp,r)))}
    catch(e){
      if(!e.code)throw e
      errors.push((e.code==='ENOENT'?'找不到來源檔案':'無法讀取來源 '+e.code)+'：'+r)
    }
  }
}
function code(r) {
  const src = sources.get(r)
  next[r]=hash(src)
  return src.replace(/^[ \t]*freopen\(.*?;[ \t]*\n/gm,'').trim()
}
const fmt = v => v.includes('，') ? v.split('，').map(t=>t.replace(/^([^\x00-\x7F]*)(.*)$/,'$1O($2)')).join('，') : 'O('+v+')'
const fence = String.fromCharCode(96).repeat(3)
function snippet(r,src) {
  if (src.includes(fence)||src.includes('{%')) throw Error('請先檢查 Markdown 或 Hexo 控制字元 '+r)
  return fence+(r.endsWith('.py')?'python':'cpp')+'\n'+src+'\n'+fence
}
function analysis(p) {
  return p.idea+'\n\n| 時間複雜度 | 空間複雜度 |\n| --- | --- |\n| '+fmt(p.time)+' | '+fmt(p.space)+' |'
}
function gitDate(r) {
  // Stop at a copy: reusing a contest template doesn't backdate a new problem.
  const log=execFileSync('git',['log','--follow','--format=%at','--name-status','--',r],{cwd:cp,encoding:'utf8'})
  let v
  for(const line of log.split(/\r?\n/)){
    if(/^\d+$/.test(line))v=line
    if(/^C\d+\t/.test(line))break
  }
  if(!v) throw Error('找不到 Git 日期，請指定 date '+r)
  return new Date((Number(v)+28800)*1000).toISOString().slice(0,19).replace('T',' ')
}
function article(key,p) {
  const file=safe(posts,key+'.md'), exists=fs.existsSync(file), platform=key.split('/')[0]
  if(!/^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(key)||!p.sources?.length||!/^https?:\/\/\S+$/.test(p.url)||!p.idea||!p.tag||!p.time||!p.space||!p.title) throw Error('資料不完整 '+key)
  const old=exists?read(file):''
  const manual=exists?old.slice(old.indexOf(tagEnd)+tagEnd.length):''
  const normalize = str=>str.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+/g,'')
  const legacy = [...manual.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map(m=>normalize(m[1]))
  const seen=new Set(legacy)
  let body='## 解題思路\n\n'+analysis(p)
  if(p.difficulty)body='**難度**　'+p.difficulty+'\n\n'+body
  if(p.notice)body+='\n\n> '+p.notice
  const solutions=[]
  for(const r of p.sources) {
    if(pending[r])throw Error('題目仍待確認 '+r)
    let src=code(r)
    const n=normalize(src)
    if(seen.has(n)||legacy.some(t=>t.length>80 && n.includes(t))||legacy.some(t=>n.length>80 && t.includes(n)))continue
    if(!n||/intmain\(\)\{(?:return0;)?\}$/.test(n))throw Error('疑似空白 '+r)
    seen.add(n)
    solutions.push(snippet(r,src))
  }
  if(solutions.length) body+='\n\n## '+(legacy.length?'同步解法':'程式碼')+'\n\n'+solutions.join('\n\n')
  if(legacy.length) body+='\n\n## '+(solutions.length?'原文程式碼':'程式碼')
  const link='[查看原題]('+p.url+')'
  let text
  if(exists) {
    text=update(file,body).replace(/^title: .*$/m,'title: '+JSON.stringify(p.title)).replace(/^\[查看原題\]\(.*\)$/m,link)
    if(p.date)text=text.replace(/^date: .*$/m,'date: '+p.date)
    if(!text.includes(link)) throw Error('原題連結已手動變更 '+key)
  } else {
    const date=p.date||p.sources.map(gitDate).sort()[0]
    text=['---','title: '+JSON.stringify(p.title),'mathjax: true','date: '+date,'tags: '+JSON.stringify(['Competitive Programming',platform,p.tag]),'categories: '+JSON.stringify(['解題紀錄',platform==='LuoGu'?'洛谷':platform]),'---','',link,'','<!-- more -->','',block(body),''].join('\n')
  }
  if(!/^description:/m.test(text))text=text.replace(/^mathjax: true$/m,'mathjax: true\ndescription: '+JSON.stringify(p.idea))
  if(!text.includes(fence))throw Error('缺少程式碼 '+key)
  plan(file,text)
}
function event(key,e) {
  const file=safe(posts,'Contest/'+key+'.md')
  const sections=[]
  for(const t of e.tasks) {
    const src=code(t.source)
    if(e.manual){
      if(!read(file).includes(src))errors.push('合輯需要手動核對 '+t.source)
    }else sections.push('### '+t.name+'\n\n'+analysis(t)+'\n\n'+snippet(t.source,src))
  }
  if(!e.manual)plan(file,update(file,sections.join('\n\n')))
}
function index() {
  const file=path.join(posts,'CP-repo.md'), list=Object.keys(db).sort(compare)
  const platforms=[...new Set(['UVa','LeetCode','CSES','Codeforces','AtCoder','LuoGu','NowCoder','HDU',...list.map(k=>k.split('/')[0])])]
  const out=['共收錄 **'+list.length+' 道獨立題解**，另有 **'+Object.keys(events).length+' 篇競賽合輯**。同題多解只計一次。','','| 題庫 | 題數 |','| --- | ---: |']
  const link=k=>'['+db[k].title.replace(/^(\w+) (?:- )?/,'').replace(' - ',' ').replace(/[[\]]/g,'\\$&')+'](/posts/'+k+'/)'
  const names={UVa:'UVA',LuoGu:'洛谷 LuoGu',NowCoder:'牛客 NowCoder'}
  const by=j=>list.filter(k=>k.startsWith(j+'/'))
  for(const j of platforms)out.push('| ['+j+'](#judge-'+j+') | '+by(j).length+' |')
  out.push('','[競賽合輯](#contests) · [演算法與學習筆記](#notes)')
  for(const j of platforms){
    const ks=by(j)
    out.push('','---','','<a id="judge-'+j+'"></a>','','# '+(names[j]||j),'')
    if(j==='UVa')out.push('## CPE 一星題','')
    const sections=new Map()
    for(const k of ks){
      const group=db[k].group|| (j==='UVa'?'Others':'')
      if(!sections.has(group))sections.set(group,[])
      sections.get(group).push(k)
    }
    const groups=j==='UVa'?['必考','選考',...[...sections.keys()].filter(x=>!['必考','選考'].includes(x))]:[...sections.keys()].sort(compare)
    for(const g of groups){
      const ids=sections.get(g)||[]
      if(g)out.push((['必考','選考'].includes(g)?'### ':'## ')+g+'（'+ids.length+'）','')
      for(const k of ids)out.push('- '+link(k))
      if(j==='UVa')for(const t of data('cp-cpe')[g]||[])if(!db['UVa/UVa'+t.split(' ')[0]])out.push('- TBD: '+t)
      out.push('')
    }
    if(j==='LeetCode')out.push('## Top-Interview-150 題單','','[前往專屬題單](/posts/LeetCode-Top-Interview-150/)','')
  }
  out.push('<a id="contests"></a>','','# 競賽合輯','')
  for(const [k,e] of Object.entries(events))out.push('- ['+e.title+'](/posts/Contest/'+k+'/)（'+e.tasks.length+' 題）')
  out.push('','<a id="notes"></a>','','# 演算法與學習筆記','','- [Disjoint Set](/posts/DisjointSet/)','- [Trie](/posts/trie/)','- [競程實作筆記與測資產生器](/posts/Algorithm/CP-Toolkit/)','- [Deep Learning 實驗紀錄](/posts/DeepLearning/Labs/)')
  plan(file,update(file,out.join('\n')))
}
function scan() {
  for(const [r,why] of Object.entries(pending)){known.add(r);if(mode==='scan') console.log('待確認',r,why)}
  for(const r of fs.readdirSync(cp,{recursive:true}).map(x=>x.replaceAll('\\','/')).filter(x=>/\.(cpp|py|md)$/i.test(x)&&!x.startsWith('.git/'))){
    if(!known.has(r)){
      console.log('未登錄',r)
      if(mode==='scan'){
        const src=read(safe(cp,r)), file=path.parse(r).name
        const id=file.match(/^(?:P\d+\s+)?(?:UVA)?(\d+)\b/i)?.[1]
        let platform=r.split('/')[0], slug=file.split(' ')[0], url=src.match(/https?:\/\/[^\s]+/)?.[0]||''
        if((platform==='UVA'||/UVA\d+/.test(file)||/^\d+$/.test(file)&&!r.includes('/'))&&id){
          platform='UVa';slug='UVa'+id;url='https://onlinejudge.org/external/'+Math.floor(+id/100)+'/'+id+'.pdf'
        }else if(platform==='LuoGu')url='https://www.luogu.com.cn/problem/'+slug
        else if(platform==='LeetCode'&&id&&!url)url='https://leetcode.com/problems/'+file.slice(id.length).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'/'
        else if(r.startsWith('Contests/AtCoder Beginner Contest/')){
          const n=r.split('/')[2];platform='AtCoder';slug='ABC'+n+file;url='https://atcoder.jp/contests/abc'+n+'/tasks/abc'+n+'_'+file.toLowerCase()
        }
        const k=platform+'/'+slug
        if(db[k])console.log('可能同題，請核對後加入 sources',k)
        else if(/\.(py|cpp)$/i.test(r))console.log('候選資料，請核對題名與網址',json({[k]:{title:platform+' '+file,url,group:platform==='CSES'?r.split('/')[1]:'',tag:'',idea:'',time:'',space:'',sources:[r]}}))
        if(/int\s+main\s*\(\s*\)\s*\{\s*(?:return 0;)?\s*\}/.test(src))console.log('疑似空白程式',r)
      }
    }
  }
  for(const r of Object.keys(next))if(state[r]!==next[r])console.log('來源異動',r)
  const same=new Map()
  for(const [r,digest] of Object.entries(next)){
    if(same.has(digest)&&mode==='scan')console.log('相同內容',same.get(digest),'=',r)
    else same.set(digest,r)
  }
  for(const r of Object.keys(state))if(!Object.hasOwn(next,r)&&!known.has(r))errors.push('原對照已移除，請確認 '+r)
}
if(!['scan','index','sync','check'].includes(mode))throw Error('scan | sync | index | check')
if(mode!=='index'){
  try {
    cp=sourceRoot()
    console.log('競程來源：'+cp)
    preload()
    for(const [k,p] of Object.entries(db))if(p.sources.every(r=>sources.has(r)))article(k,p)
    for(const [k,e] of Object.entries(events))if(e.tasks.every(t=>sources.has(t.source)))event(k,e)
    const file=path.join(posts,'Algorithm','CP-Toolkit.md')
    if(sources.has(notePath))plan(file,update(file,code(notePath)))
    scan()
    if(!errors.length)plan(statePath,json(next))
  }catch(e){
    console.error(e.message)
    if(!cp)console.error("請在 PowerShell 設定來源後重試，例如 $env:CP_ROOT = 'D:\\CP code'")
    process.exitCode=1
    return
  }
}
index()
if(mode==='check'){
  if(edits.size)errors.push('有尚未同步的內容')
  const keys=new Set()
  for(const k of Object.keys(db)){
    if(keys.has(k.toLowerCase()))errors.push('網址重複 '+k)
    keys.add(k.toLowerCase())
  }
  for(const f of fs.readdirSync(posts,{recursive:true}).filter(f=>f.endsWith('.md'))){
    const t=read(path.join(posts,f)).replace(/^```[^\n]*\n[\s\S]*?^```/gm,'')
    for(const m of t.matchAll(/\]\(\/posts\/([^?#)]+)/g)){
      const k=decodeURIComponent(m[1]).replace(/\/$/,'')
      if(!fs.existsSync(safe(posts,k+'.md')))errors.push('站內連結 '+f+' → '+k)
    }
  }
}
if(errors.length){console.error(errors.join('\n'));console.error('檢查未通過，未寫入任何檔案。請核對來源路徑與 data 內的對照表。');process.exitCode=1}
else if(['index','sync'].includes(mode)){
  for(const [f,v] of edits){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,v)}
}
console.log(Object.keys(db).length+' 道獨立題解，'+Object.keys(events).length+' 篇合輯，'+Object.keys(pending).length+' 份待確認，'+edits.size+' 個檔案差異')

