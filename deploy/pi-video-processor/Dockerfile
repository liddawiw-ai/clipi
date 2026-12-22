FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg python3 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir /scratch && chown 65532:65532 /scratch
WORKDIR /app
COPY processor.py .
USER 65532:65532
ENTRYPOINT ["python3", "/app/processor.py", "--workdir", "/scratch"]
CMD ["--once"]
