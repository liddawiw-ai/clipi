export const piEncoderHost='pi-encoder.internal';

export class ClipiPiShortEncoder {
  constructor(ctx,env) {
    this.ctx = ctx;
    this.env = env;
    this.starting = null;
  }

  async start(container,token) {
    // Register before boot; the intercept is scoped to this exact hostname
    // and must be renewed on every new process. No public Internet access.
    await container.interceptOutboundHttp(piEncoderHost,this.ctx.exports.PiShortProcessorGateway());
    container.start({
      image: container.images.base,
      instance: 'standard-4',
      enableInternet: false,
      env: {CLIPI_PI_ORIGIN: 'http://'+piEncoderHost, PI_SHORTS_PROCESSOR_TOKEN: token},
    });
    await container.setInactivityTimeout(2 * 60 * 60 * 1000);
    this.ctx.waitUntil(container.monitor().catch(error => {
      console.error('Clipi Pi encoder exited unsuccessfully', error?.exitCode);
    }));
  }

  async fetch(request) {
    if (request.method !== 'POST') return new Response(null, {status:405});
    const container = this.ctx.container;
    const {PI_SHORTS_PROCESSOR_TOKEN: token} = this.env;
    if (!container || !token) return new Response(null, {status:503});
    if (!container.running) {
      // Prevent concurrent start requests from booting a second process while
      // awaiting the outbound intercept registration.
      if (!this.starting) this.starting = this.start(container,token);
      const pending=this.starting;
      try { await pending; } finally { if(this.starting===pending)this.starting=null; }
    }
    return new Response(null, {status:202});
  }
}
