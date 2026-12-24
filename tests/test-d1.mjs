// Test fixtures use Node's in-memory SQLite only. Never address a production URL.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const sqlite=new DatabaseSync(':memory:')
sqlite.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('../online/migration.sql',import.meta.url),'utf8'))
const db={
  prepare(sql,params=[]){
    const st=sqlite.prepare(sql)
    return {bind:(...args)=>this.prepare(sql,args),first:()=>st.get(...params),
      run:()=>({meta:st.run(...params)}),all:()=>({results:st.all(...params)}),
      execute:()=>/^\s*SELECT/.test(sql)?{results:st.all(...params)}:{meta:st.run(...params)}}
  },
  batch(statements){
    sqlite.exec('BEGIN')
    try{const results=statements.map(s=>s.execute());sqlite.exec('COMMIT');return results}
    catch(e){sqlite.exec('ROLLBACK');throw e}
  }
}
export {sqlite,db}
