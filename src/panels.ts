import {act,tool} from './ui.ts'
import type {Frame,Track} from './sim/core.ts'
export function panel(page:string,s:Frame,t:Track|undefined,last:string){
 return tool('close','x','Close')+page
}
