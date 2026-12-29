import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scryptSync } from 'node:crypto'
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { seed } from '../seed.mjs'

export function sqlite(data){
  const passwordFile=join(data,'access.txt')
  mkdirSync(data,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(data,'housecare.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS site (id INTEGER PRIMARY KEY, rev INTEGER, content TEXT);
    CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY, salt TEXT, hash BLOB);
    CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, type TEXT, data BLOB);
    CREATE TABLE IF NOT EXISTS email_settings (
      id INTEGER PRIMARY KEY CHECK (id=1), rev INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 0, sender TEXT NOT NULL DEFAULT '',
      recipient TEXT NOT NULL DEFAULT '', credential TEXT NOT NULL DEFAULT '',
      last_at TEXT, last_result TEXT
    );
    INSERT OR IGNORE INTO email_settings(id) VALUES(1);
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, name TEXT, phone TEXT, services TEXT, message TEXT,
      status TEXT DEFAULT 'Mới', note TEXT DEFAULT '', rev INTEGER DEFAULT 1
    );
    CREATE TEMP TABLE sessions(token TEXT PRIMARY KEY,salt TEXT,expires INTEGER);
    CREATE TEMP TABLE limits(key TEXT PRIMARY KEY,hits INTEGER,expires INTEGER);`)
  const columns=new Set(db.prepare('PRAGMA table_info(requests)').all().map(col=>col.name))
  for(const column of ['appointment','address','submission']){
    if(!columns.has(column)) db.exec('ALTER TABLE requests ADD COLUMN '+column+' TEXT')
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS requests_submission ON requests(submission)')
  db.prepare('INSERT OR IGNORE INTO site VALUES(1,1,?)').run(JSON.stringify(seed))
  if(!db.prepare('SELECT id FROM admin').get()){
    const password=process.env.ADMIN_PASSWORD || randomBytes(15).toString('base64url')
    if(password.length<12 || password.length>128) throw Error('ADMIN_PASSWORD phải có 12 đến 128 ký tự.')
    if(!process.env.ADMIN_PASSWORD) writeFileSync(passwordFile,'admin\n'+password+'\n',{mode:0o600})
    const salt=randomBytes(16).toString('hex')
    db.prepare('INSERT INTO admin VALUES(1,?,?)').run(salt,scryptSync(password,salt,64))
  }
  return {
    cloud:false,
    localMailKey(){
      const file=join(data,'mail.key')
      try{writeFileSync(file,randomBytes(32),{flag:'wx',mode:0o600})}
      catch(err){if(err.code!=='EEXIST') throw err}
      return readFileSync(file)
    },
    query(text,...args){return db.prepare(text.replaceAll('housecare.','')).all(...args)},
    clearInitialPassword(){rmSync(passwordFile,{force:true})},
    close(){db.close()}
  }
}
