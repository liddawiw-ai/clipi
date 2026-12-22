export class ClipiPiShortEncoder {
  constructor(ctx,env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    if (request.method !== 'POST') return new Response(null, {status:405});
    const container = this.ctx.container;
    const {PI_SHORTS_PROCESSOR_TOKEN: token, PI_SHORTS_ORIGIN: origin} = this.env;
    if (!container || !token || !origin) return new Response(null, {status:503});
    if (!container.running) {
      // The image claims at most one job and exits when it finishes.
      container.start({
        image: container.images.base,
        instance: 'standard-4',
        enableInternet: true,
        env: {CLIPI_PI_ORIGIN: origin, PI_SHORTS_PROCESSOR_TOKEN: token},
      });
      await container.setInactivityTimeout(2 * 60 * 60 * 1000);
      this.ctx.waitUntil(container.monitor().catch(error => {
        console.error('Clipi Pi encoder exited unsuccessfully', error?.exitCode);
      }));
    }
    return new Response(null, {status:202});
  }
}
