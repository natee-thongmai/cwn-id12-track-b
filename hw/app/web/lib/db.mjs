import pg from 'pg';
import {readFile} from 'node:fs/promises';
export const createPool=options=>new pg.Pool(options);
export async function migrate(pool,path=new URL('../db/schema.sql',import.meta.url)){await pool.query(await readFile(path,'utf8'));}
