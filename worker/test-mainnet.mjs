import {registerHooks} from 'node:module';
const shim='data:text/javascript,export class WorkerEntrypoint { constructor(ctx,env){this.ctx=ctx;this.env=env;} }';
const hooks=registerHooks({resolve(specifier,context,nextResolve){
  return specifier==='cloudflare:workers'?{url:shim,shortCircuit:true}:nextResolve(specifier,context);
}});
const mainnet=await import('./mainnet.mjs');
hooks.deregister();
export default mainnet.default;
export const PiShortProcessorGateway=mainnet.PiShortProcessorGateway;
