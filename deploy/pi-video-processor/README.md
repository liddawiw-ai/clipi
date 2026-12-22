# Clipi Pi video processor

The Pi web client uploads the original file in 8 MiB parts through `clipi-mainnet` to a private R2 bucket. A D1 job becomes `processing` after R2 completes the multipart upload. An FFmpeg process on a separate server takes the job. It sends the display MP4 and JPEG poster back through the Worker, which publishes the video and its metadata in one D1 transaction. The Worker deletes the original after publication and retries cleanup on its existing cron if deletion fails.

The existing video catalog and playback route serve the finished MP4. The poster uses the same route with `?poster=1`. Processing and failed jobs live outside the published catalog. Authors can retry failed jobs from My Videos while the original is retained, for up to seven days. Older videos and Cloudflare Stream entries follow their existing paths.

## Production setup for Pi

1. Choose a server for the Python process. An existing server with Python 3 and FFmpeg with libx264/AAC support can run it directly. The Dockerfile packages these dependencies. Allocate scratch space for each worker's original, output and MP4 finalization. A hosted server or Cloudflare Container can incur compute charges. R2 storage and operations have separate usage pricing.
2. Bind a private R2 bucket to `clipi-mainnet` as `PI_SHORTS_PRIVATE`. Keep its public URL and public custom domains disabled. Configure the bucket to abort incomplete multipart uploads after seven days. The Worker removes completed temporary originals after publication or expiry. Use a dedicated bucket so lifecycle changes apply only to this feature.
3. Set `PI_SHORTS_PROCESSOR_TOKEN` as a Worker secret and pass the same value to the processor through its secret environment. Use a randomly generated URL-safe token of at least 32 characters. Set `CLIPI_PI_ORIGIN` on the processor to the HTTPS origin of the Pi Worker. Keep credentials out of Git and deployment arguments.
4. Deploy the Pi Worker and web build from the Pi release branch. The mainnet config builds the Cloudflare Container image. The existing one-minute cron starts one container only if the queue has a job waiting for a lease. The image claims up to one job and exits when done. On an external host the same script can run continuously without `--once` under a supervisor with an unprivileged account and writable scratch space.

The multipart protocol supports up to 30 GiB per source and output. The Cloudflare production configuration limits files to 8 GiB each to fit the original and display files on the encoder's 20 GB scratch disk. The per-job processor lease is two hours. FFmpeg has a one-hour timeout for the video encode.

## Build and verify

Build the web app with `npm ci && node build.mjs` in `pi-web`. Use the Pi Worker deployment configuration at `wrangler.mainnet.toml`.

For a local encoder check, use `python3 deploy/pi-video-processor/processor.py --encode original.mov display.mp4 poster.jpg`. An integration environment can run the worker with isolated D1 and R2 bindings and start the processor with `--once`. Check the status after upload, a failed attempt and a retry, then confirm MP4 range playback, the poster and deletion of the original.

Keep the Android project and Google Play builds out of the release steps for this change.
