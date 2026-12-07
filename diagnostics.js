import {mkdirSync,statSync,renameSync,openSync,closeSync,writeSync,constants} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'

// Only the fixed diagnostic vocabulary reaches this append-only rotating log.
// One small synchronous append per event keeps invocation order and prevents
// concurrent fetches from racing the rotation in this host process.
export function makeRecorder(dir = join(homedir(),'.dsh','request-repair')) {
  const path = join(dir,'events.jsonl')
  return event => {
    try {
      mkdirSync(dir,{recursive:true,mode:0o700})
      if ((statSync(path,{throwIfNoEntry:false})?.size ?? 0)>1024*1024) renameSync(path,path+'.1')
      const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_APPEND|constants.O_NOFOLLOW,0o600)
      try {writeSync(fd,JSON.stringify({time:new Date().toISOString(),pid:process.pid,...event})+'\n')} finally {closeSync(fd)}
    } catch { /* Diagnostics must never change the request outcome. */ }
  }
}
