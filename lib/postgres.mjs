import pg from 'pg'
import { randomBytes, scryptSync } from 'node:crypto'
import { seed } from '../seed.mjs'

// The Supabase transaction pooler can assign a different connection per query.
// Always qualify tables and use unnamed, parameterized queries.
const ddl = `
  CREATE SCHEMA IF NOT EXISTS housecare;
  REVOKE ALL ON SCHEMA housecare FROM PUBLIC;
  CREATE TABLE IF NOT EXISTS housecare.site (
    id integer PRIMARY KEY, rev integer NOT NULL, content text NOT NULL
  );
  CREATE TABLE IF NOT EXISTS housecare.admin (
    id integer PRIMARY KEY, salt text NOT NULL, hash bytea NOT NULL
  );
  CREATE TABLE IF NOT EXISTS housecare.media (
    id text PRIMARY KEY, type text NOT NULL, data bytea NOT NULL
  );
  CREATE TABLE IF NOT EXISTS housecare.requests (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created text NOT NULL,
    name text NOT NULL, phone text NOT NULL, services text NOT NULL, message text NOT NULL,
    status text NOT NULL DEFAULT 'Mới', note text NOT NULL DEFAULT '', rev integer NOT NULL DEFAULT 1,
    appointment text, address text, submission text UNIQUE
  );
  CREATE TABLE IF NOT EXISTS housecare.sessions (
    token text PRIMARY KEY, salt text NOT NULL, expires bigint NOT NULL
  );
  CREATE TABLE IF NOT EXISTS housecare.limits (
    key text PRIMARY KEY, hits integer NOT NULL, expires bigint NOT NULL
  );
  REVOKE ALL ON ALL TABLES IN SCHEMA housecare FROM PUBLIC;
  ALTER TABLE housecare.site ENABLE ROW LEVEL SECURITY;
  ALTER TABLE housecare.admin ENABLE ROW LEVEL SECURITY;
  ALTER TABLE housecare.media ENABLE ROW LEVEL SECURITY;
  ALTER TABLE housecare.requests ENABLE ROW LEVEL SECURITY;
  ALTER TABLE housecare.sessions ENABLE ROW LEVEL SECURITY;
  ALTER TABLE housecare.limits ENABLE ROW LEVEL SECURITY;
`

async function initialize(pool) {
  const client=await pool.connect()
  try{
    const tables=async()=> (await client.query(`SELECT
      EXISTS (SELECT FROM pg_catalog.pg_tables WHERE schemaname='housecare' AND tablename='sessions') AS initialized,
      EXISTS (SELECT FROM pg_catalog.pg_tables WHERE schemaname='housecare' AND tablename='email_settings') AS email`)).rows[0]
    const existing=await tables()
    if(existing.initialized && existing.email) return
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(23494658)')
    const current=await tables()
    if(!current.initialized){
      const password=process.env.ADMIN_PASSWORD
      if(!password || password.length<12 || password.length>128){
        throw Object.assign(new Error('Cần cấu hình ADMIN_PASSWORD từ 12 đến 128 ký tự để khởi tạo website.'),{status:503})
      }
      await client.query(ddl)
      const salt=randomBytes(16).toString('hex')
      await client.query('INSERT INTO housecare.admin VALUES (1,$1,$2) ON CONFLICT(id) DO NOTHING',[salt,scryptSync(password,salt,64)])
      await client.query('INSERT INTO housecare.site VALUES (1,1,$1) ON CONFLICT(id) DO NOTHING',[JSON.stringify(seed)])
    }
    if(!current.email) await client.query(`
      CREATE TABLE IF NOT EXISTS housecare.email_settings (
        id integer PRIMARY KEY CHECK (id=1), rev integer NOT NULL DEFAULT 1,
        enabled integer NOT NULL DEFAULT 0, sender text NOT NULL DEFAULT '',
        recipient text NOT NULL DEFAULT '', credential text NOT NULL DEFAULT '',
        last_at text, last_result text
      );
      REVOKE ALL ON housecare.email_settings FROM PUBLIC;
      ALTER TABLE housecare.email_settings ENABLE ROW LEVEL SECURITY;
      INSERT INTO housecare.email_settings(id) VALUES(1) ON CONFLICT(id) DO NOTHING;
    `)
    await client.query('COMMIT')
  }catch(err){
    await client.query('ROLLBACK').catch(()=>{})
    throw err
  }finally{client.release()}
}

export async function postgres(connectionString){
  const url=new URL(connectionString)
  const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname)
  // Avoid silently replacing TLS verification with weaker URL settings.
  for(const param of ['ssl','sslmode','sslcert','sslkey','sslrootcert']) url.searchParams.delete(param)
  const pool=new pg.Pool({
    connectionString:url.href, max:3, connectionTimeoutMillis:8000, idleTimeoutMillis:5000,
    ssl:local?false:{rejectUnauthorized:true,...(process.env.DATABASE_CA?{ca:process.env.DATABASE_CA.replaceAll('\\n','\n')}:{})}
  })
  pool.on('error',err=>console.error('Idle PostgreSQL connection',err.code))
  try{await initialize(pool)}catch(err){await pool.end();throw err}
  return {
    cloud:true,
    async query(text,...args){
      let index=0
      const result=await pool.query(text.replaceAll('?',()=>'$'+(++index)),args)
      return result.rows
    },
    async close(){await pool.end()}
  }
}
