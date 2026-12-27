FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg python3 python3-pil libraqm0 fonts-noto-core fonts-noto-cjk fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -c "from PIL import ImageFont, features; assert features.check('raqm'); ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf', 32, layout_engine=ImageFont.Layout.RAQM)" \
    && mkdir /scratch && chown 65532:65532 /scratch
WORKDIR /app
COPY processor.py editor_render.py ./
USER 65532:65532
ENTRYPOINT ["python3", "/app/processor.py", "--workdir", "/scratch"]
CMD ["--once"]
