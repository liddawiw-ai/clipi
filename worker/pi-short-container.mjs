import {encoderErrorCode,noteEncoder,monitorCode} from './pi-encoder-diagnostic.mjs';
export const piEncoderHost='pi-encoder.internal';

export class ClipiPiShortEncoder {
  constructor(ctx,env) {
    this.ctx = ctx;
    this.env = env;
    this.starting = null;
  }

  async start(container,token) {
    let phase='gateway';
    try {
      const exports=this.ctx.exports;
      if(!exports){await noteEncoder(this.env,phase,'missing_exports');return false;}
      // No per-invocation props are needed. Pass the service binding itself,
      // as documented by Cloudflare, rather than calling it as a factory.
      const gateway=exports.PiShortProcessorGateway;
      if(!gateway||typeof gateway.fetch!=='function'){
        await noteEncoder(this.env,phase,'missing_gateway');return false;
      }
      phase='intercept';
      await container.interceptOutboundHttp(piEncoderHost,gateway);
      phase='start';
      container.start({
        image: container.images.base,
        instance: 'standard-4',
        enableInternet: false,
        env: {CLIPI_PI_ORIGIN: 'http://'+piEncoderHost, PI_SHORTS_PROCESSOR_TOKEN: token},
      });
      phase='timeout';
      await container.setInactivityTimeout(2 * 60 * 60 * 1000);
      phase='monitor';
      const monitor=container.monitor();
      // If the container exits immediately, preserve the failure rather than
      // overwriting it with a late accepted-start diagnostic.
      const recorded=noteEncoder(this.env,'start','ok');
      this.ctx.waitUntil(monitor.catch(async error => {
        await recorded;
        await noteEncoder(this.env,'monitor',monitorCode(error));
        console.error('Clipi Pi encoder exited unsuccessfully',monitorCode(error));
      }));
      // Only one write per accepted start, never per intermediate phase.
      await recorded;
      return true;
    } catch(error) {
      await noteEncoder(this.env,phase,encoderErrorCode(error));
      throw error;
    }
  }

  async fetch(request) {
    if (request.method !== 'POST') return new Response(null, {status:405});
    const container = this.ctx.container;
    const {PI_SHORTS_PROCESSOR_TOKEN: token} = this.env;
    if(!container||!token){await noteEncoder(this.env,'input',container?'missing_token':'missing_container');return new Response(null,{status:503});}
    if (!container.running) {
      // Prevent concurrent start requests from booting a second process while
      // awaiting the outbound intercept registration.
      if (!this.starting) this.starting = this.start(container,token);
      const pending=this.starting;
      try { if(!await pending)return new Response(null,{status:503}); } finally { if(this.starting===pending)this.starting=null; }
    }
    return new Response(null, {status:202});
  }
}
