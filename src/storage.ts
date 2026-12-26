import { bookSchema, profileSchema, type Book } from './model.ts'
import type { ZodType } from 'zod'
const key='chezz:'+import.meta.env.BASE_URL+':'
export function read<T>(name:string,schema:ZodType<T>):T|undefined {
  try { return schema.parse(JSON.parse(localStorage.getItem(key+name)??'null')) }
  catch { return undefined }
}
export function save(name:string,value:unknown) {
  try {localStorage.setItem(key+name,JSON.stringify(value));return true} catch {return false}
}
export const loadProfile=()=>read('me',profileSchema)
export const loadBook=(code:string):Book=>read(code,bookSchema)??{friends:[],sent:{},accepted:{}}
