// Scan and validate CP content, then build and deploy the Hexo site.
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const syncScript = path.join(root, 'tools', 'cp-sync.cjs')
const hexoCli = path.join(root, 'node_modules', 'hexo', 'bin', 'hexo')

function run(label, script, args, options = {}) {
  console.log(`\n== ${label} ==`)
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    ...options
  })
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
  if (result.error) {
    console.error(`${label} 無法啟動：${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) {
    console.error(`${label} 失敗，已停止後續步驟。`)
    process.exit(result.status || 1)
  }
  return result.stdout || ''
}

const scan = run('掃描 CP 原始碼', syncScript, ['scan'])
const unregistered = scan.match(/^未登錄 \((\d+)\)$/m)
if (!unregistered) {
  console.error('掃描結果缺少「未登錄」統計，無法安全發布。')
  process.exit(1)
}
if (Number(unregistered[1]) > 0) {
  console.error('\n發現未登錄原始碼。請先核對上方候選題目，將確認後的題名、網址、標籤、解題思路與複雜度加入 data/cp-problems.json；不確定的檔案請登記到 data/cp-pending.json。完成後再執行 npm run cp:publish。')
  process.exit(1)
}

run('同步文章與題目清單', syncScript, ['sync'])
run('檢查同步結果與站內連結', syncScript, ['check'])
run('Hexo clean', hexoCli, ['clean'])
run('Hexo generate', hexoCli, ['generate'])
run('Hexo deploy', hexoCli, ['deploy'], { stdio: 'inherit' })
console.log('\nCP 網站已完成建置與部署。')
