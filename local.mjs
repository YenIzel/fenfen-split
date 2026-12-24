import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function database(file=':memory:'){
  const db=new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
  db.exec(readFileSync(new URL('drizzle/0000_fenfen.sql',import.meta.url),'utf8'));
  return {
    prepare(q){
      const s=db.prepare(q);
      return {bind(...p){
        return {
          run:()=>({meta:s.run(...p)}),first:()=>s.get(...p),
          all:()=>({results:s.all(...p)}),
          exec:()=>s.columns().length?{results:s.all(...p)}:{meta:s.run(...p)}
        };
      }};
    },
    batch(statements){
      db.exec('BEGIN IMMEDIATE');
      try{
        const results=statements.map(s=>s.exec());
        db.exec('COMMIT');return results;
      }catch(e){db.exec('ROLLBACK');throw e}
    },
    close:()=>db.close()
  };
}
