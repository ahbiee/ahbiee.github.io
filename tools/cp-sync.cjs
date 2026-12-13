// Run from the Hexo project. Only reviewed paths in data/cp-problems.json are published.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const {createHash} = require('node:crypto')
const {execFileSync} = require('node:child_process')
const {spawnSync} = require('node:child_process')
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
const compileCache=new Map()
const compiler=process.env.CP_CXX||'g++'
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
  const files=fs.readdirSync(cp,{recursive:true}).map(x=>x.replaceAll('\\','/'))
    .filter(x=>/\.(cpp|py)$/i.test(x)&&!x.startsWith('.git/'))
  const pendingSet=new Set(Object.keys(pending))
  for(const r of files)if(!sources.has(r)){
    try{sources.set(r,read(safe(cp,r)))}
    catch(e){errors.push('無法讀取原始碼 '+r+'：'+e.message)}
  }
  const unregistered=files.filter(r=>!known.has(r)&&!pendingSet.has(r))
  const needsReview=files.filter(r=>pendingSet.has(r))
  const checkSyntax=r=>{
    if(compileCache.has(r))return compileCache.get(r)
    const src=sources.get(r)
    if(src===undefined)return {ok:false,detail:'來源檔案無法讀取'}
    let result
    if(r.endsWith('.cpp')){
      const x=spawnSync(compiler,['-std=gnu++17','-fsyntax-only','-x','c++','-'],{input:src,encoding:'utf8',timeout:15000,maxBuffer:512*1024})
      result=x.error?{ok:false,detail:x.error.message}:{ok:x.status===0,detail:(x.stderr||'編譯成功').trim().split(/\r?\n/).slice(0,4).join('\n')}
    }else{
      const py=process.env.CP_PYTHON||'python'
      const x=spawnSync(py,['-c','import sys; compile(sys.stdin.read(), sys.argv[1], "exec")',r],{input:src,encoding:'utf8',timeout:10000,maxBuffer:128*1024})
      result=x.error?{ok:false,detail:x.error.message}:{ok:x.status===0,detail:(x.stderr||'語法檢查通過').trim().split(/\r?\n/).slice(0,3).join('\n')}
    }
    compileCache.set(r,result);return result
  }
  const candidate=r=>{
    const file=path.parse(r).name, id=file.match(/^(?:P\d+\s+)?(?:UVA)?(\d+)\b/i)?.[1]
    let platform=r.split('/')[0],slug=file.split(' ')[0],url=sources.get(r)?.match(/https?:\/\/[^\s]+/)?.[0]||''
    if(platform==='CSES'){
      const title=file.trim()
      const knownCses={'Traffic Lights':'1163','Book Shop':'1158','Coin Combinations I':'1635','Coin Combinations II':'1636','Dice Combinations':'1633','Grid Paths I':'1638','Minimizing Coins':'1634','Removing Digits':'1637','Apple Division':'1623','Bit Strings':'1617','Coin Piles':'1754','Creating Strings':'1622','Gray Code':'2205','Increasing Array':'1094','Missing Number':'1083','Number Spiral':'1071','Palindrome Reorder':'1755','Permutations':'1070','Repetitions':'1069','Trailing Zeros':'1618','Two Sets':'1092','Weird Algorithm':'1068','Apartments':'1084','Collecting Numbers':'2216','Concert Tickets':'1091','Distinct Numbers':'1621','Factory Machines':'1620','Ferris Wheel':'1090','Maximum Subarray Sum':'1643','Missing Coin Sum':'2183','Movie Festival':'1629','Playlist':'1141','Stick Lengths':'1074','Sum of Two Values':'1640','Towers':'1073'}
      const task=knownCses[title]
      slug=task||title.replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'')
      return {key:'CSES/'+slug,title:'CSES '+(task?task+' - ':'')+title,url:task?'https://cses.fi/problemset/task/'+task+'/':'',group:r.split('/')[1],source:r}
    }
    if((platform==='UVA'||/UVA\d+/.test(file)||/^\d+$/.test(file)&&!r.includes('/'))&&id){
      platform='UVa';slug='UVa'+id;url='https://onlinejudge.org/external/'+Math.floor(+id/100)+'/'+id+'.pdf'
    }else if(platform==='LuoGu')url='https://www.luogu.com.cn/problem/'+slug
    else if(platform==='LeetCode'&&id&&!url)url='https://leetcode.com/problems/'+file.slice(id.length).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'/'
    else if(r.startsWith('Contests/AtCoder Beginner Contest/')){
      const n=r.split('/')[2];platform='AtCoder';slug='ABC'+n+file;url='https://atcoder.jp/contests/abc'+n+'/tasks/abc'+n+'_'+file.toLowerCase()
    }
    return {key:platform+'/'+slug,title:platform+' '+file,url,group:platform==='CSES'?r.split('/')[1]:'',source:r}
  }
  if(mode==='scan'){
    console.log('掃描 '+files.length+' 份 C++／Python 原始碼')
    for(const [label,list] of [['未登錄',unregistered],['待確認',needsReview]]){
      console.log('\n'+label+' ('+list.length+')')
      for(const r of list){
        const check=checkSyntax(r),src=sources.get(r)||''
        const blank=/int\s+main\s*\(\s*\)\s*\{\s*(?:return 0;)?\s*\}/.test(src)
        const meta=candidate(r)
        const match=Object.keys(db).find(k=>k.toLowerCase()===meta.key.toLowerCase())
        const status=blank?'空白程式':check.ok?'語法通過':'語法錯誤'
        console.log('• '+r+' — '+status+(match?'，可能已收錄 '+match:'')+(label==='未登錄'?'，候選 '+meta.key+'，題名與網址需核對':'，原因 '+pending[r]))
        if(label==='未登錄')console.log('  候選記錄 '+json({[meta.key]:{title:meta.title,url:meta.url,group:meta.group,tag:'',idea:'',time:'',space:'',sources:[r]}}))
        if(!check.ok&&!blank)console.log('  '+check.detail.replace(/\n/g,'\n  '))
      }
    }
    console.log('\n語法檢查只確認可解析，不能證明通過題目測資。題名、原題連結、解法與 AC 狀態仍需核對。')
  }
  for(const r of Object.keys(next))if(state[r]!==next[r])console.log('來源異動',r)
  const same=new Map()
  for(const [r,digest] of Object.entries(next)){
    if(same.has(digest)&&mode==='scan')console.log('相同內容',same.get(digest),'=',r)
    else same.set(digest,r)
  }
  for(const r of Object.keys(state))if(!Object.hasOwn(next,r)&&!known.has(r)&&!pendingSet.has(r))errors.push('原對照已移除，請確認 '+r)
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

