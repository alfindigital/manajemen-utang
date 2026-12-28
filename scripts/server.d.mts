import type {Server} from 'node:http'
export function filesForApp():Map<string,Buffer>
export function staticServer(files:Map<string,Buffer>):Server
